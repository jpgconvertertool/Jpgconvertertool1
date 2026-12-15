// Edge prerender for the six English pillar pages (2026-12-15).
// The React app serves one shell for every app route, so raw HTML for
// /jpg-to-text, /jpg-to-word, /word-to-jpg and /png-to-jpg carried the
// homepage title, homepage canonical and homepage copy. Google then
// ranked wrong-language pages for English queries and discounted the
// English pages as duplicates. This module rewrites the shell at the
// edge for those routes: own title/meta/canonical/OG, hreflang to the
// localized versions of the same tool, WebPage + Breadcrumb + FAQ
// schema matching the visible copy, and a unique substantive section
// per tool (real behaviour, real limits, FAQs from Search Console
// queries). The homepage already has static substance in index.html
// and /jpg-to-pdf/ is a standalone page, so both pass through.
//
// Anti-AI-slop rule: no paragraph is a template with the format name
// swapped. Every claim below describes what the code actually does,
// including limitations. Keep it that way when editing.

const LANGS = [
  'en', 'fr', 'de', 'es', 'it', 'nl', 'pt', 'ru', 'da', 'sv',
  'nb', 'tr', 'vi', 'th', 'ko', 'zh-tw', 'uk', 'id', 'ja', 'ar',
];

const esc = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const PILLARS = {
  '/jpg-to-text': {
    slug: 'jpg-to-text',
    title: 'JPG to Text Converter - Extract Text from JPG Online Free',
    description:
      'Extract printed text from a JPG image with in-browser OCR. Copy the text or download it as Word, without uploading your document anywhere. Free to use.',
    h1: 'Extract Text from JPG Images',
    body: `
      <p>This tool reads the printed text out of a JPG photo or scan and gives it back as copyable text. It runs the Tesseract OCR engine inside your browser, in the language you have selected on the site, so a French document is read with French language data and an Arabic one with Arabic. Your image is never uploaded: the only downloads are the OCR engine and its language data, which your browser caches after the first use. That first run can take a few seconds while the engine loads; after that, recognition is quick.</p>
      <h2>Image to Text Converter</h2>
      <p>The same engine handles any image you drop in — JPG, JPEG, PNG, WebP or a screenshot — which is why image to text and jpg to text live on this one page instead of two competing ones. Small images are upscaled before recognition because OCR accuracy drops sharply on tiny text. When no readable text is found, the tool says so plainly rather than inventing a result.</p>
      <h2>JPEG to Text</h2>
      <p>JPEG is the same format as JPG with a longer name, so jpeg to text works identically. For best results use a sharp, straight-on image at 300 DPI or better, with dark text on a light background. Handwriting, heavy shadows, rotated pages and decorative fonts will reduce accuracy — OCR reads print, it does not understand handwriting.</p>
      <h2>What you can do with the extracted text</h2>
      <p>Copy the text to your clipboard, or export it as an editable Word document with the Export DOCX button. If you mainly need the Word file, the dedicated <a href="/jpg-to-word">JPG to Word converter</a> uses the same engine. To go the other way — turning a document into images — use <a href="/word-to-jpg">Word to JPG</a>, and to bundle scans into one file use <a href="/jpg-to-pdf/">JPG to PDF</a>.</p>`,
    faqs: [
      ['Is my document uploaded to a server?', 'No. Recognition runs in your browser with Tesseract.js. Only the OCR engine and language data are downloaded; your image stays on your device.'],
      ['Which languages does the OCR support?', 'All 20 site languages, including Russian, Arabic, Japanese, Korean and Traditional Chinese. Select the language that matches your document before converting.'],
      ['Why did it extract nothing?', 'The image probably has no clear printed text, or the text is too small, blurry or low-contrast. Try a sharper, higher-resolution, straight-on photo or scan.'],
      ['Can it read handwriting?', 'No. It is built for printed text. Handwriting and decorative fonts produce unreliable results.'],
    ],
  },
  '/jpg-to-word': {
    slug: 'jpg-to-word',
    title: 'JPG to Word Converter - Extract Text to Editable DOCX',
    description:
      'Convert JPG images and scanned paperwork into editable Word documents with in-browser OCR. Free, fast, and 100% private directly in your browser.',
    h1: 'Convert JPG to Editable Word Document',
    body: `
      <p>Drop in a JPG photo or scan of a printed page and this tool extracts the text with in-browser OCR, then packages it as a real, editable .docx file you can open in Microsoft Word, Google Docs or LibreOffice. The document is generated on your device — the scan is never uploaded, which matters when the page is a contract, certificate, invoice or ID document.</p>
      <h2>How the conversion works</h2>
      <p>Recognition uses the Tesseract engine in your selected site language, on the original image rather than a compressed copy, upscaled when the image is small. The extracted text is shown on the page first so you can check it, copy it, or download the Word file. Each image becomes its own document; convert a batch and download them together as a ZIP.</p>
      <h2>Honest limitations</h2>
      <p>This is text extraction, not layout reconstruction. Headings, tables, columns, logos and signatures are not recreated in their original positions — you get the words in reading order, ready to edit and reformat. Accuracy depends on the scan: sharp, straight, high-contrast print reads well; handwriting, stamps over text, and photos taken at an angle do not. Always proofread names, numbers and dates before relying on the output.</p>
      <h2>Related document tools</h2>
      <p>Need only the text? <a href="/jpg-to-text">JPG to Text</a> copies it straight to your clipboard. Have a Word file and need images instead? <a href="/word-to-jpg">Word to JPG</a> renders each page as a JPG. Combining several scans into one file is <a href="/jpg-to-pdf/">JPG to PDF</a>.</p>`,
    faqs: [
      ['Is the output a real Word file?', 'Yes. You download a genuine .docx (Office Open XML) containing the extracted text, editable in Word, Google Docs and LibreOffice.'],
      ['Does it keep the original layout and tables?', 'No. It extracts the text in reading order. Layout, tables and images are not reconstructed, so plan a quick reformat pass.'],
      ['Are my scans uploaded?', 'No. OCR and document generation both run in your browser. Only the OCR engine and language data download on first use.'],
      ['What image quality works best?', 'A straight-on scan or photo at 300 DPI or better, dark print on light paper. Blurry or angled photos reduce accuracy.'],
    ],
  },
  '/word-to-jpg': {
    slug: 'word-to-jpg',
    title: 'Word to JPG Converter - Convert DOCX to JPG Pages Free',
    description:
      'Convert a Word .docx document to JPG images, one image per page, entirely in your browser. No uploads, no sign-up, free to use.',
    h1: 'Convert Word DOCX to JPG Pages',
    body: `
      <p>Add a .docx file and this tool renders its text onto A4 pages and saves each page as a JPG image, ready to share on WhatsApp, attach to a form, or post where a Word file is not accepted. Everything happens in your browser: the document is opened locally and never uploaded, so contracts, resumes and letters stay on your device.</p>
      <h2>How rendering works</h2>
      <p>The tool reads the document's paragraphs, headings and basic emphasis (bold and italic) from the .docx package, wraps the text to the page, and draws it at print-like resolution. Long documents produce multiple page images, which you can download individually or together. You can also drop in page screenshots or scans if you already have them as images.</p>
      <h2>Honest limitations</h2>
      <p>This is a text renderer, not Microsoft Word. Complex layouts — multi-column designs, floating text boxes, embedded charts, exact table styling and custom fonts — are simplified to clean, readable pages rather than pixel-identical copies. If exact appearance matters, export to PDF from Word first and convert that. For ordinary letters, resumes, notices and assignments, the output is faithful and legible.</p>
      <h2>Related document tools</h2>
      <p>Going the other way, <a href="/jpg-to-word">JPG to Word</a> extracts editable text from a scanned page, and <a href="/jpg-to-text">JPG to Text</a> copies that text to your clipboard. To combine page images into a single file, use <a href="/jpg-to-pdf/">JPG to PDF</a>.</p>`,
    faqs: [
      ['Which Word files are supported?', '.docx files (Word 2007 and later). Older .doc files should be saved as .docx first. Page images and screenshots also work.'],
      ['Is my document uploaded?', 'No. The .docx is opened and rendered entirely in your browser.'],
      ['Will the JPG look exactly like my Word document?', 'Text, headings and basic emphasis are preserved on clean A4 pages. Complex layout, tables and custom fonts are simplified, not pixel-identical.'],
      ['What about multi-page documents?', 'Each page becomes its own JPG image, downloadable individually or together as a ZIP.'],
    ],
  },
  '/png-to-jpg': {
    slug: 'png-to-jpg',
    title: 'PNG to JPG Converter - Convert PNG to JPG Online Free',
    description:
      'Convert PNG to JPG online for free. Transparent areas are flattened onto a clean background, batch conversion included. No uploads, no sign-up.',
    h1: 'Convert PNG to JPG Online Free',
    body: `
      <p>PNG files are lossless but large, and many portals, forms and older systems still insist on JPG. This converter re-encodes your PNG as a high-quality JPG in your browser — no upload, no account, no watermark — and handles a whole batch at once with ZIP download.</p>
      <h2>What happens to transparency</h2>
      <p>JPG has no alpha channel, so transparent pixels must become a solid colour. They are flattened onto white by default, which suits documents, product shots and form uploads. If your PNG is a logo or graphic designed for a dark background, check the result before submitting: white flattening can leave a visible halo around anti-aliased edges. In that case the <a href="/png-converter/">PNG Converter hub</a> explains when to keep PNG instead.</p>
      <h2>Quality and file size</h2>
      <p>You control JPEG quality, and you can set an exact target size in KB for exam, visa and government portals that reject files over a limit. Text-heavy screenshots compress less cleanly as JPG — small fonts can pick up artifacts — so for screenshots that must stay crisp, PNG or WebP is usually better. For photographs, JPG at quality 85–92 is visually identical at a fraction of the size.</p>
      <h2>Related converters</h2>
      <p>Need transparency back? <a href="/jpg-to-png/">JPG to PNG</a> converts the other way. iPhone photos are covered by <a href="/heic-to-jpg">HEIC to JPG</a>, modern web images by <a href="/webp-to-jpg/">WebP to JPG</a>, and shrinking an existing JPG by <a href="/compress-jpg">Compress JPG</a>.</p>`,
    faqs: [
      ['Are my PNG files uploaded?', 'No. Decoding and re-encoding happen on your device with the Canvas API. The tool works offline after the page loads.'],
      ['What happens to transparent backgrounds?', 'They are flattened onto white, because JPG cannot store transparency. Check logos designed for dark backgrounds before submitting.'],
      ['Can I convert many PNGs at once?', 'Yes. Add a batch, convert them together, and download everything as a ZIP.'],
      ['Can I hit an exact file size in KB?', 'Yes. Set a target KB limit and the encoder adjusts quality to fit, which suits exam and visa portal uploads.'],
    ],
  },
};

function hreflangLinks(slug) {
  const links = LANGS.map((lang) => {
    const href =
      lang === 'en'
        ? `https://jpgconvertertool.com/${slug}`
        : `https://jpgconvertertool.com/${lang}/${slug}`;
    const code = lang === 'zh-tw' ? 'zh-TW' : lang;
    return `<link rel="alternate" hreflang="${code}" href="${href}" />`;
  });
  links.push(
    `<link rel="alternate" hreflang="x-default" href="https://jpgconvertertool.com/${slug}" />`,
  );
  return links.join('\n    ');
}

function schema(pillar) {
  const url = `https://jpgconvertertool.com/${pillar.slug}`;
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${url}#webpage`,
        url,
        name: pillar.title,
        description: pillar.description,
        inLanguage: 'en',
        isPartOf: { '@id': 'https://jpgconvertertool.com/#website' },
        publisher: { '@id': 'https://jpgconvertertool.com/#organization' },
        author: { '@type': 'Person', name: 'Abhimanyu Kumar', url: 'https://jpgconvertertool.com/about/' },
        dateModified: '2026-12-15',
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://jpgconvertertool.com/' },
          { '@type': 'ListItem', position: 2, name: pillar.h1, item: url },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: pillar.faqs.map(([q, a]) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a },
        })),
      },
    ],
  });
}

function section(pillar) {
  const faqs = pillar.faqs
    .map(([q, a]) => `      <h3>${esc(q)}</h3>\n      <p>${esc(a)}</p>`)
    .join('\n');
  return `<section id="static-pillar-content" style="max-width:900px;margin:0 auto;padding:32px 20px;font-family:system-ui,sans-serif;line-height:1.65">
      <h2>${esc(pillar.h1)}</h2>${pillar.body}
      <h2>Frequently asked questions</h2>
${faqs}
      <p><small>Built and maintained by <a href="/about/">Abhimanyu Kumar</a> (founder, since 2018). How conversions work and how to verify the no-upload claim: <a href="/methodology/">methodology</a>. Last tested 15 December 2026. Support: <a href="mailto:support.jpgconverter@gmail.com">support.jpgconverter@gmail.com</a>.</small></p>
    </section>`;
}

// Rewrite the app shell for a pillar path. Returns null for non-pillar
// paths so the caller can pass the response through untouched.
export function prerenderPillar(html, pathname) {
  const pillar = PILLARS[pathname];
  if (!pillar) return null;
  const url = `https://jpgconvertertool.com/${pillar.slug}`;
  let out = html;
  out = out.replace(/<title>[^<]*<\/title>/, `<title>${esc(pillar.title)}</title>`);
  out = out.replace(
    /<meta name="description" content="[^"]*" \/>/,
    `<meta name="description" content="${esc(pillar.description)}" />`,
  );
  out = out.replace(
    /<meta property="og:title" content="[^"]*" \/>/,
    `<meta property="og:title" content="${esc(pillar.title)}" />`,
  );
  out = out.replace(
    /<meta property="og:description" content="[^"]*" \/>/,
    `<meta property="og:description" content="${esc(pillar.description)}" />`,
  );
  out = out.replace(
    /<meta property="og:url" content="[^"]*" \/>/,
    `<meta property="og:url" content="${url}" />`,
  );
  out = out.replace(
    /<meta name="twitter:title" content="[^"]*" \/>/,
    `<meta name="twitter:title" content="${esc(pillar.title)}" />`,
  );
  out = out.replace(
    /<meta name="twitter:description" content="[^"]*" \/>/,
    `<meta name="twitter:description" content="${esc(pillar.description)}" />`,
  );
  out = out.replace(
    /<link rel="canonical" href="[^"]*" \/>/,
    `<link rel="canonical" href="${url}" />`,
  );
  // Homepage hreflang alternates point at language homepages; replace
  // the whole set with alternates for this tool in each language.
  out = out.replace(
    /(?:\s*<link rel="alternate" hreflang="[^"]*" href="[^"]*" \/>)+/,
    `\n    ${hreflangLinks(pillar.slug)}`,
  );
  out = out.replace(
    '</head>',
    `    <script type="application/ld+json">${schema(pillar)}</script>\n  </head>`,
  );
  // Swap the homepage static section for this tool's own substance.
  out = out.replace(
    /<section id="static-home-content"[\s\S]*?<\/section>/,
    section(pillar),
  );
  return out;
}
