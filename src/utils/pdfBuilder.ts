/**
 * Minimal in-browser PDF writer: embeds JPEG pages (DCTDecode) into a
 * valid multi-page PDF with a correct cross-reference table.
 * No dependencies; the same approach the standalone WebP-to-PDF page uses,
 * generalised to any number of pages and three page sizes.
 */

export interface PdfPageImage {
  jpegBytes: Uint8Array;
  width: number;
  height: number;
}

export type PdfPageSize = 'a4' | 'letter' | 'fit';

const PAGE_SIZES: Record<Exclude<PdfPageSize, 'fit'>, { w: number; h: number }> = {
  // Points (1/72 inch), portrait.
  a4: { w: 595, h: 842 },
  letter: { w: 612, h: 792 },
};

/** True for app routes whose output should be a PDF document, not a JPG. */
export function isPdfOutputFormat(formatId: string): boolean {
  return formatId.endsWith('-to-pdf');
}

function pageGeometry(
  page: PdfPageImage,
  pageSize: PdfPageSize
): { pw: number; ph: number; dw: number; dh: number; x: number; y: number } {
  if (pageSize === 'fit') {
    // Page matches the image aspect ratio at 72dpi, capped to A4-ish bounds.
    const maxSide = 1190; // A3 long side in points; keeps huge photos sane.
    const scale = Math.min(1, maxSide / Math.max(page.width, page.height));
    const pw = Math.max(72, Math.round(page.width * scale));
    const ph = Math.max(72, Math.round(page.height * scale));
    return { pw, ph, dw: pw, dh: ph, x: 0, y: 0 };
  }
  const base = PAGE_SIZES[pageSize];
  const landscape = page.width > page.height;
  const pw = landscape ? base.h : base.w;
  const ph = landscape ? base.w : base.h;
  const margin = 36;
  const scale = Math.min((pw - 2 * margin) / page.width, (ph - 2 * margin) / page.height);
  const dw = Math.round(page.width * scale);
  const dh = Math.round(page.height * scale);
  return { pw, ph, dw, dh, x: Math.round((pw - dw) / 2), y: Math.round((ph - dh) / 2) };
}

/**
 * Build a PDF Blob from one or more JPEG-encoded page images.
 * Throws on an empty page list so callers never download a broken file.
 */
export function buildPdfBlob(pages: PdfPageImage[], pageSize: PdfPageSize = 'a4'): Blob {
  if (pages.length === 0) throw new Error('Cannot build a PDF with no pages');

  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let len = 0;
  const push = (data: string | Uint8Array) => {
    const b = typeof data === 'string' ? enc.encode(data) : data;
    parts.push(b);
    len += b.length;
  };
  const obj = (n: number, body: string | (() => void)) => {
    offsets[n] = len;
    push(`${n} 0 obj\n`);
    if (typeof body === 'function') body();
    else push(body);
    push('\nendobj\n');
  };

  // Object layout: 1 = Catalog, 2 = Pages, then per page i (0-based):
  // page object 3 + i*3, image object 4 + i*3, content object 5 + i*3.
  const pageObj = (i: number) => 3 + i * 3;
  const imageObj = (i: number) => 4 + i * 3;
  const contentObj = (i: number) => 5 + i * 3;
  const totalObjects = 2 + pages.length * 3;

  push('%PDF-1.4\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  const kids = pages.map((_, i) => `${pageObj(i)} 0 R`).join(' ');
  obj(2, `<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);

  pages.forEach((page, i) => {
    const g = pageGeometry(page, pageSize);
    obj(
      pageObj(i),
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${g.pw} ${g.ph}] ` +
        `/Resources << /XObject << /Im${i} ${imageObj(i)} 0 R >> >> /Contents ${contentObj(i)} 0 R >>`
    );
    obj(imageObj(i), () => {
      push(
        `<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} ` +
          `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpegBytes.length} >>\nstream\n`
      );
      push(page.jpegBytes);
      push('\nendstream');
    });
    const content = `q ${g.dw} 0 0 ${g.dh} ${g.x} ${g.y} cm /Im${i} Do Q`;
    obj(contentObj(i), `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  });

  const xref = len;
  push(`xref\n0 ${totalObjects + 1}\n0000000000 65535 f \n`);
  for (let i = 1; i <= totalObjects; i++) {
    push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  push(`trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);

  return new Blob(parts as BlobPart[], { type: 'application/pdf' });
}
