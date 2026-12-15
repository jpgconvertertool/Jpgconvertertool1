// Real Word (.docx) to JPG rendering, in-browser.
//
// Found 2026-12-15: /word-to-jpg claimed DOCX conversion but the tool
// only loaded files as images, so a .docx simply errored. This module
// opens the .docx package locally (JSZip, already a dependency),
// reads paragraphs/headings/emphasis from word/document.xml, wraps
// the text onto A4 pages and draws each page to a JPG via Canvas.
//
// Honest scope: text, headings, bold/italic and paragraph breaks are
// preserved on clean pages. Complex layout (columns, floating boxes,
// exact table styling, embedded charts, custom fonts) is simplified,
// not pixel-identical to Microsoft Word. The page copy says so.

export interface DocxParagraph {
  text: string;
  heading: number; // 0 = body, 1..3 = heading level
  bold: boolean;
  italic: boolean;
}

const decodeXml = (s: string): string =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, '&');

// Pure parser (unit-tested): document.xml -> paragraphs in reading order.
export function parseDocxParagraphs(xml: string): DocxParagraph[] {
  const paragraphs: DocxParagraph[] = [];
  const pMatches = xml.match(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g) || [];
  for (const p of pMatches) {
    const style = p.match(/<w:pStyle w:val="([^"]+)"/)?.[1] || '';
    const headingMatch = style.match(/Heading\s?([1-3])/i);
    const runs = p.match(/<w:r(?:\s[^>]*)?>[\s\S]*?<\/w:r>/g) || [];
    let text = '';
    let bold = false;
    let italic = false;
    for (const run of runs) {
      if (/<w:b(?:\s[^>]*)?\/>/.test(run)) bold = true;
      if (/<w:i(?:\s[^>]*)?\/>/.test(run)) italic = true;
      const parts = run.match(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g) || [];
      for (const part of parts) {
        text += decodeXml(part.replace(/<[^>]+>/g, ''));
      }
      if (/<w:tab\s*\/>/.test(run)) text += '  ';
      if (/<w:br\s*\/>/.test(run)) text += '\n';
    }
    const clean = text.replace(/[ \t]+/g, ' ').trim();
    if (clean) {
      paragraphs.push({
        text: clean,
        heading: headingMatch ? Number(headingMatch[1]) : 0,
        bold: bold || !!headingMatch,
        italic,
      });
    }
  }
  return paragraphs;
}

const PAGE_W = 1240; // A4 at ~150 DPI
const PAGE_H = 1754;
const MARGIN = 110;
const BODY_SIZE = 34;
const LINE_H = 52;

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const lines: string[] = [];
  for (const segment of text.split('\n')) {
    const words = segment.split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    let line = words[0];
    for (const word of words.slice(1)) {
      const trial = `${line} ${word}`;
      if (ctx.measureText(trial).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = trial;
      }
    }
    lines.push(line);
  }
  return lines;
}

// Render a .docx File to one JPG Blob per page.
export async function renderDocxToJpgBlobs(file: Blob): Promise<Blob[]> {
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(file);
  const doc = zip.file('word/document.xml');
  if (!doc) {
    throw new Error('This does not look like a .docx file (no document.xml inside).');
  }
  const xml = await doc.async('string');
  const paragraphs = parseDocxParagraphs(xml);
  if (!paragraphs.length) {
    throw new Error('No readable text was found in this document.');
  }

  const pages: Blob[] = [];
  let canvas = document.createElement('canvas');
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  let ctx = canvas.getContext('2d')!;
  const newPage = () => {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    ctx.fillStyle = '#111827';
    ctx.textBaseline = 'top';
  };
  newPage();
  let y = MARGIN;
  const maxWidth = PAGE_W - MARGIN * 2;

  const flush = async () => {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.92),
    );
    if (blob) pages.push(blob);
    canvas = document.createElement('canvas');
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    ctx = canvas.getContext('2d')!;
    newPage();
    y = MARGIN;
  };

  for (const para of paragraphs) {
    const size = para.heading === 1 ? 52 : para.heading === 2 ? 44 : para.heading === 3 ? 38 : BODY_SIZE;
    const lineH = para.heading ? Math.round(size * 1.35) : LINE_H;
    ctx.font = `${para.italic ? 'italic ' : ''}${para.bold ? '700 ' : '400 '}${size}px Georgia, "Times New Roman", serif`;
    const lines = wrapText(ctx, para.text, maxWidth);
    for (const line of lines) {
      if (y + lineH > PAGE_H - MARGIN) await flush();
      ctx.font = `${para.italic ? 'italic ' : ''}${para.bold ? '700 ' : '400 '}${size}px Georgia, "Times New Roman", serif`;
      ctx.fillStyle = '#111827';
      ctx.fillText(line, MARGIN, y);
      y += lineH;
    }
    y += para.heading ? 18 : 22; // paragraph spacing
    if (y > PAGE_H - MARGIN) await flush();
  }
  await flush();
  return pages;
}
