// Edge prerender for the English app tool pages (pillars 2026-12-15,
// expanded to every remaining shell-serving app route 2026-12-28).
// The React app serves one shell for every app route, so raw HTML for
// these routes carried the homepage title, homepage canonical and
// homepage copy. Google then ranked wrong-language pages for English
// queries and discounted the English pages as duplicates. This module
// rewrites the shell at the edge for those routes: own
// title/meta/canonical/OG, hreflang to the localized versions of the
// same tool, WebPage + Breadcrumb + FAQ schema matching the visible
// copy, and a unique substantive section per tool (real behaviour,
// real limits, FAQs from Search Console queries). The homepage has
// static substance in index.html; slugs with a standalone page in
// public/ (webp-to-jpg/, jpg-to-pdf/, gif-to-jpg/, webp-to-png/ ...)
// serve that page in English and pass through; retired routes
// (psd/raw/excel/html/jpf-to-jpg) are deliberately not prerendered.
// Localized variants (/fr/heic-to-jpg ...) still serve the shell:
// prerendering them with English copy would be wrong-language
// substance, so they wait for translated copy.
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
  '/heic-to-jpg': {
    slug: 'heic-to-jpg',
    title: 'HEIC to JPG Converter - Convert iPhone Photos to JPG Free',
    description:
      'Convert iPhone HEIC and HEIF photos to JPG in your browser, in batches, with no uploads. Works on Windows and Android where HEIC will not open.',
    h1: 'Convert iPhone HEIC Photos to JPG',
    body: `
      <p>iPhones save photos as HEIC by default, which Windows PCs, many Android phones, exam portals and older office software refuse to open. This converter decodes the HEIC file with an in-browser decoder (heic2any) and re-encodes it as a standard JPG on your device. The photo itself is never uploaded — useful when the picture is an ID card, a family photo or a document scan you would rather not send to a stranger's server.</p>
      <h2>Batch conversion and file size</h2>
      <p>Add a whole camera-roll export at once, convert the batch together and download a ZIP. You choose the JPEG quality, and you can set an exact target size in KB when a portal rejects files over a limit. Expect the JPG to be larger than the HEIC at the same visual quality: HEIC compresses roughly twice as efficiently, so a 1.5 MB HEIC becoming a 3 MB JPG is normal, not a fault.</p>
      <h2>Honest limitations</h2>
      <p>Live Photos convert as their still image only; the short motion clip is not carried into a JPG, because JPG cannot hold it. Depth data and portrait-mode editing information are also left behind, and colours are converted to sRGB, the standard for web, email and forms. The first conversion downloads the decoder, so it takes a few seconds longer than the rest.</p>
      <h2>Related converters</h2>
      <p>Need the photo inside a document instead? <a href="/heic-to-pdf">HEIC to PDF</a> packages iPhone photos into one PDF, and <a href="/heic-to-png/">HEIC to PNG</a> keeps a lossless copy. For an exact passport size, follow up with the <a href="/passport-photo-to-jpg">passport photo resizer</a>.</p>`,
    faqs: [
      ['Are my iPhone photos uploaded?', 'No. The HEIC decoder runs in your browser and the JPG is generated on your device. Only the decoder code downloads, on first use.'],
      ['Why is the JPG bigger than the HEIC?', 'HEIC is a newer, more efficient format. At similar visual quality a JPG is typically about twice the file size. Lower the quality setting or set a KB target if size matters.'],
      ['What happens to Live Photos?', 'You get the still photo as a JPG. The motion part cannot be stored in a JPG and is not included.'],
      ['Can I convert many HEIC files at once?', 'Yes. Add a batch, convert together, and download everything as a ZIP.'],
    ],
  },
  '/pdf-to-jpg': {
    slug: 'pdf-to-jpg',
    title: 'PDF to JPG Converter - Convert PDF Pages to JPG Free',
    description:
      'Turn each page of a PDF into a JPG image in your browser with PDF.js. No uploads, no sign-up — for forms and portals that only accept images.',
    h1: 'Convert PDF Pages to JPG Images',
    body: `
      <p>Many application portals, messaging apps and image-only upload fields reject PDFs outright. This tool opens your PDF locally with the PDF.js renderer and saves its pages as JPG images, so a scanned certificate, a bank statement page or a signed form becomes a picture you can attach anywhere. The document never leaves your device, which matters for exactly the kind of paperwork people convert most.</p>
      <h2>How pages are rendered</h2>
      <p>Each page is drawn onto a canvas at print-like resolution and encoded as JPG, keeping the page's proportions. Multi-page documents produce one image per page, downloadable individually or as a ZIP. Because the page is rendered rather than photographed, text stays sharp at the rendered size — but a JPG is still a picture of text, not selectable text. If you need the words themselves, run the result through <a href="/jpg-to-text">JPG to Text</a> OCR.</p>
      <h2>Honest limitations</h2>
      <p>Password-protected PDFs must be unlocked first; the tool cannot open an encrypted file. Very long documents take time and memory, since every page is rendered in your tab, and extremely large page sizes are capped to keep the browser stable. Hyperlinks, form fields and annotations are flattened into the image or dropped — what you see on the page is what you get.</p>
      <h2>Related converters</h2>
      <p>Going the other way, <a href="/jpg-to-pdf/">JPG to PDF</a> bundles images into one document, and <a href="/png-to-pdf">PNG to PDF</a> does the same for screenshots. For a lossless page image, use <a href="/pdf-to-png/">PDF to PNG</a> instead.</p>`,
    faqs: [
      ['Is my PDF uploaded to a server?', 'No. PDF.js renders the pages inside your browser. Only the renderer code downloads on first use; the document stays on your device.'],
      ['What about multi-page PDFs?', 'Each page becomes its own JPG image. Download pages individually or together as a ZIP.'],
      ['Can it open a password-protected PDF?', 'No. Remove the password first, then convert. The tool does not attempt to bypass PDF encryption.'],
      ['Will the text in the JPG be selectable?', 'No, it is an image of the page. Use JPG to Text OCR afterwards if you need copyable text.'],
    ],
  },
  '/compress-jpg': {
    slug: 'compress-jpg',
    title: 'Compress JPG Images Online - Reduce File Size Fast & Free',
    description:
      'Shrink JPG file size in your browser: pick a quality level or an exact KB target for exam, visa and portal uploads. No uploads, batch ZIP included.',
    h1: 'Compress JPG to a Smaller File Size',
    body: `
      <p>A phone photo can be 5 MB while the form you are filling accepts 100 KB. This compressor re-encodes your JPG at a lower quality, or works down to an exact target size in KB that you set, entirely on your device. Nothing is uploaded, so ID photos, signatures and certificates can be shrunk without handing them to a third-party server.</p>
      <h2>Quality slider or exact KB target</h2>
      <p>Use the quality slider when you just want a generally smaller file: quality 80–85 is usually indistinguishable from the original on screen. Use the KB target when a portal states a hard limit — the encoder tries progressively lower quality until the file fits under your number, which is the setting exam and visa applicants actually need. Batch mode applies the same target to every image and returns a ZIP.</p>
      <h2>Honest limitations</h2>
      <p>Compression is lossy and one-way: detail removed to reach 50 KB cannot be recovered from the result, so keep your original. Very small targets on large, detailed photos will look soft, and small text is the first thing to blur. If the file is already small, re-encoding can occasionally make it bigger; the tool reports the resulting size so you can compare before downloading.</p>
      <h2>Related tools</h2>
      <p>Shrinking a WebP instead? <a href="/compress-webp">Compress WebP</a> keeps the WebP format. Converting formats first can help too: <a href="/png-to-jpg">PNG to JPG</a> usually cuts screenshot sizes sharply, and the <a href="/passport-photo-to-jpg">passport photo resizer</a> combines exact dimensions with a KB limit.</p>`,
    faqs: [
      ['Can I compress to an exact size like 50 KB?', 'Yes. Set a KB target and the encoder adjusts quality until the JPG fits under it. That is built for exam, visa and government portal limits.'],
      ['Are my photos uploaded?', 'No. Compression runs in your browser with the Canvas API, and works offline after the page loads.'],
      ['How much quality will I lose?', 'At quality 80–85 most photos look unchanged on screen. Aggressive KB targets on big photos will soften detail, especially small text.'],
      ['Can I compress a batch at once?', 'Yes. Add multiple JPGs, apply one quality or KB target, and download a ZIP.'],
    ],
  },
  '/jpeg-to-jpg': {
    slug: 'jpeg-to-jpg',
    title: 'JPEG to JPG Converter Under 50KB & 100KB - File Size Compressor',
    description:
      'Convert JPEG to JPG and shrink it under 50 KB or 100 KB for portal uploads, in your browser. No uploads, no sign-up, batch conversion included.',
    h1: 'JPEG to JPG Under 50KB or 100KB',
    body: `
      <p>JPEG and JPG are the same image format — the three-letter extension is a leftover from old Windows filename limits — so this page exists for the two problems people actually have: a form that accepts ".jpg" but rejects ".jpeg", and a file that must come in under 50 KB or 100 KB. It re-encodes your image as a .jpg at a size you control, on your device, with a 50 KB target preset because that is the limit Indian exam and government portals ask for most.</p>
      <h2>How the size target works</h2>
      <p>Leave the preset, or set your own KB limit, and the encoder lowers JPEG quality step by step until the file fits. Dimensions stay as they are unless you also resize, so a photo can keep its pixel size while its file size drops. Batch mode applies the same limit to a set of photos and signatures and returns them as a ZIP, ready for a form that wants each file separately.</p>
      <h2>Honest limitations</h2>
      <p>Renaming a file from .jpeg to .jpg yourself also works when size is not an issue — no conversion is needed for the extension alone. When compression is needed it is lossy: hitting 50 KB from a large, detailed photo will soften it, and the removed detail cannot be recovered, so keep the original. If a portal also demands exact pixel dimensions, resize first, then compress.</p>
      <h2>Related tools</h2>
      <p>For general shrinking without the portal preset, <a href="/compress-jpg">Compress JPG</a> offers the same encoder with a quality slider. Exact passport dimensions are handled by the <a href="/passport-photo-to-jpg">passport photo resizer</a>, and the odd JFIF extension by <a href="/jfif-to-jpg">JFIF to JPG</a>.</p>`,
    faqs: [
      ['Is JPEG different from JPG?', 'No. They are the same format; only the filename extension differs. This tool re-encodes the file as .jpg and can shrink it to a KB target at the same time.'],
      ['How do I get a photo under 50 KB?', 'Add the image, keep the 50 KB preset (or set 100 KB), convert, and download. Quality is adjusted automatically until the file fits.'],
      ['Are my photos uploaded?', 'No. Everything runs in your browser; the file never leaves your device.'],
      ['Will shrinking to 50 KB ruin the photo?', 'It will soften fine detail, especially on large photos. For ID and signature uploads at portal display sizes it is normally acceptable; keep your original file.'],
    ],
  },
  '/passport-photo-to-jpg': {
    slug: 'passport-photo-to-jpg',
    title: 'Passport Photo Resizer - Exact 600x600 JPG for Visa & Exam Forms',
    description:
      'Resize a photo to exact passport and visa dimensions (600x600 px) and a KB limit, in your browser. No uploads — your ID photo stays on your device.',
    h1: 'Passport & Visa Photo Resizer (600x600 px)',
    body: `
      <p>Passport, visa and exam forms are unforgiving: exact pixel dimensions, a maximum file size in KB, JPG only. This resizer takes your photo, center-crops it to the square frame and outputs an exact 600×600 px JPG, with an optional KB target so the same file also passes the size check. Because it runs in your browser, your ID photo is never uploaded to anyone's server.</p>
      <h2>How the crop works</h2>
      <p>A non-square photo cannot become 600×600 by scaling alone without distortion, so the tool crops the center square of the image and scales that to exactly 600×600. Faces near the center of the frame survive well; a face at the very edge of a wide group photo may be cut, so start from a portrait-style photo with your head and shoulders centered and some margin around them. Set the KB limit your form states and the encoder fits the file under it.</p>
      <h2>Honest limitations</h2>
      <p>This tool fixes dimensions and file size; it does not judge whether your photo meets official rules. Background colour, head size within the frame, expression, glasses and shadows are still your responsibility, and different countries and exams specify different sizes — check your form's stated dimensions and KB limit before submitting. A blurry or dark source photo stays blurry at 600×600.</p>
      <h2>Related tools</h2>
      <p>iPhone photos start as HEIC, so convert first with <a href="/heic-to-jpg">HEIC to JPG</a>. If only the file size is wrong, <a href="/jpeg-to-jpg">JPEG to JPG under 50KB</a> or <a href="/compress-jpg">Compress JPG</a> will shrink it without changing dimensions.</p>`,
    faqs: [
      ['Is the output exactly 600x600 pixels?', 'Yes. The photo is center-cropped to a square and scaled to exactly 600x600 px, rather than preserving the original aspect ratio.'],
      ['Can it also meet a KB size limit?', 'Yes. Set the KB target your form requires and the JPG is encoded to fit under it.'],
      ['Is my ID photo uploaded?', 'No. Cropping and encoding happen in your browser. The photo stays on your device.'],
      ['Does it guarantee my photo will be accepted?', 'No. It guarantees dimensions and file size only. Background, head position and other official photo rules still depend on your source photo and the issuing authority.'],
    ],
  },
  '/video-to-jpg': {
    slug: 'video-to-jpg',
    title: 'Video to JPG Converter - Extract Frames from Video Free',
    description:
      'Capture still frames from a video as JPG images in your browser. No uploads — the video stays on your device while you pick the moment.',
    h1: 'Extract JPG Frames from a Video',
    body: `
      <p>Sometimes the photo you need exists only inside a video: a product demo moment, a sports frame, a screenshot for a thumbnail. This tool loads your video in the browser, lets you seek to the moment you want, and captures that frame to a canvas as a JPG. The video is never uploaded, which keeps personal clips private and avoids waiting on a large file transfer.</p>
      <h2>How frame capture works</h2>
      <p>Your browser decodes the video locally, so the formats that work are the ones your browser can play — MP4 (H.264) and WebM cover most recordings, including phone and screen-capture files. Seek to the frame, capture it at the video's own resolution, and repeat for as many stills as you need; downloads come individually or together. A paused, sharp frame gives a sharp JPG, so scrub slowly around fast motion.</p>
      <h2>Honest limitations</h2>
      <p>A frame can never be sharper than the video itself: a 720p clip yields a 720p still, and motion blur or compression artifacts in the source appear in the capture. Codecs your browser cannot decode — some camera formats and HEVC files on older setups — will not load at all; converting the clip to MP4 first is the workaround. This captures stills; it does not extract audio or edit the video.</p>
      <h2>Related tools</h2>
      <p>Animated images are handled by <a href="/gif-to-jpg/">GIF to JPG</a>, which takes a still from a GIF. Once you have frames, <a href="/merge-jpg">Merge JPG</a> can stack them into one image, and <a href="/compress-jpg">Compress JPG</a> shrinks them for upload limits.</p>`,
    faqs: [
      ['Is my video uploaded?', 'No. The video is decoded and captured in your browser tab. It never leaves your device.'],
      ['Which video formats work?', 'Formats your browser can play, typically MP4 (H.264) and WebM. If a clip will not load, convert it to MP4 first.'],
      ['What resolution is the captured frame?', 'The video\'s own resolution. A 1080p video gives a 1080p still; the tool does not upscale beyond the source.'],
      ['Can I capture several frames?', 'Yes. Seek to each moment, capture it, and download the stills individually or together.'],
    ],
  },
  '/merge-jpg': {
    slug: 'merge-jpg',
    title: 'Merge JPG - Combine Multiple JPG Photos into One Image Free',
    description:
      'Stack multiple JPG photos into a single image in your browser — for ID front-and-back, receipts and before-after shots. No uploads, free.',
    h1: 'Merge Multiple JPGs into One Image',
    body: `
      <p>Forms often allow one image upload where you have two: the front and back of an ID card, both sides of a certificate, a before-and-after pair. This tool draws your JPGs onto one canvas in the order you add them and saves the result as a single JPG, entirely in your browser, so identity documents are merged without being uploaded anywhere.</p>
      <h2>How merging works</h2>
      <p>Add the images in the order they should appear; they are stacked into one continuous picture at a common width, so a tall receipt scan and a short photo line up cleanly instead of leaving ragged edges. The merged file can then be given a KB target if the portal also limits file size. Two or three images is the typical use, but longer stacks — a sequence of screenshots, for example — work the same way.</p>
      <h2>Honest limitations</h2>
      <p>Merging is a plain stack, not a collage editor: there are no borders, captions, rotation fixes or free-form layouts, and images are scaled to the shared width, which can soften a much larger original. Very tall stacks produce very tall images that some portals reject on dimensions alone — for multi-page documents, a PDF is usually the better container.</p>
      <h2>Related tools</h2>
      <p>To bundle images as pages instead of one tall picture, use <a href="/jpg-to-pdf/">JPG to PDF</a>. To shrink the merged result under a portal limit, use <a href="/compress-jpg">Compress JPG</a>, and to convert a batch without merging, the <a href="/batch-jpg-converter">batch converter</a>.</p>`,
    faqs: [
      ['Are my images uploaded to merge them?', 'No. The merged canvas is built in your browser; the images stay on your device.'],
      ['In what order are photos merged?', 'In the order you add them, stacked into one continuous image at a common width.'],
      ['Can I merge ID front and back into one file?', 'Yes, that is the most common use. Add both sides, merge, and set a KB target if the form has a size limit.'],
      ['Merge JPG or JPG to PDF — which should I use?', 'Use merge when the form wants a single image. Use JPG to PDF when it accepts a document and each image should be its own page.'],
    ],
  },
  '/compress-webp': {
    slug: 'compress-webp',
    title: 'Compress WebP Images Online - Reduce WebP File Size Free',
    description:
      'Shrink WebP images in your browser and keep them WebP: quality control, exact KB targets and batch ZIP download. No uploads, no sign-up.',
    h1: 'Compress WebP Without Changing Format',
    body: `
      <p>WebP already compresses well, which is why websites use it — but a full-resolution WebP hero image can still weigh down a page, and an upload field may cap file size regardless of format. This tool re-encodes your WebP at a lower quality, or down to an exact KB target, and gives back a genuine WebP file. Everything runs on your device; nothing is uploaded.</p>
      <h2>Quality, KB targets and batches</h2>
      <p>For web use, quality around 80–90 usually keeps photos visually clean while trimming a meaningful share of the bytes. When a limit is stated in KB, set it as a target and the encoder steps quality down until the file fits. Batch mode applies one setting to a whole folder of site images and returns a ZIP, which is the realistic workflow for optimizing a gallery or product catalogue.</p>
      <h2>Honest limitations</h2>
      <p>Re-encoding is lossy: detail removed cannot be recovered, and an already well-optimized WebP may barely shrink — or even grow if you raise quality above the original encoding. Animated WebP is treated as a still image, so do not use this on animations you want to keep moving. Transparency is preserved, since WebP supports an alpha channel.</p>
      <h2>Related tools</h2>
      <p>If the destination does not accept WebP at all, <a href="/webp-to-jpg/">WebP to JPG</a> or <a href="/webp-to-png/">WebP to PNG</a> converts format instead. The <a href="/webp-converter/">WebP Converter hub</a> maps the other WebP directions, and <a href="/compress-jpg">Compress JPG</a> does the same job for JPEG files.</p>`,
    faqs: [
      ['Does the output stay WebP?', 'Yes. The file is re-encoded as WebP with a .webp extension, not converted to JPG.'],
      ['Are my images uploaded?', 'No. Encoding happens in your browser, and batch results download as a ZIP from your device.'],
      ['Can I compress to an exact KB size?', 'Yes. Set a KB target and quality is adjusted until the WebP fits under it.'],
      ['What happens to animated WebP?', 'It is treated as a still image. Keep animations away from this tool if the motion matters.'],
    ],
  },
  '/heic-to-pdf': {
    slug: 'heic-to-pdf',
    title: 'HEIC to PDF Converter - Convert iPhone Photos to PDF Free',
    description:
      'Package iPhone HEIC photos into a PDF document in your browser, one photo per page. No uploads — receipts and ID photos stay on your device.',
    h1: 'Convert iPhone HEIC Photos to PDF',
    body: `
      <p>Expense systems, landlords and application portals often ask for a PDF, while your iPhone camera produces HEIC. This converter decodes your HEIC photos in the browser and packages them into a single PDF, one photo per page, in the order you add them — a set of receipts or both sides of a document becomes one attachable file. The photos are never uploaded.</p>
      <h2>How it works</h2>
      <p>An in-browser HEIC decoder (heic2any) turns each photo into an image your browser can draw, and the pages are assembled into a standard PDF on your device. Add photos in reading order; the PDF keeps that sequence. The first conversion downloads the decoder, so it starts a few seconds slower than later ones.</p>
      <h2>Honest limitations</h2>
      <p>Each photo becomes a full page image inside the PDF, so the file size grows with photo resolution — a ten-photo PDF of full-size iPhone images can be large, and email limits may require fewer photos per file. Live Photo motion and portrait depth data are not carried over. The PDF contains pictures of your photos, not searchable text; for a photographed document you need to search, convert to JPG and run OCR instead.</p>
      <h2>Related converters</h2>
      <p>For image files rather than a document, <a href="/heic-to-jpg">HEIC to JPG</a> converts each photo separately, and <a href="/heic-to-png/">HEIC to PNG</a> keeps a lossless copy. Already have JPGs? <a href="/jpg-to-pdf/">JPG to PDF</a> bundles them the same way.</p>`,
    faqs: [
      ['Are my iPhone photos uploaded?', 'No. Decoding and PDF assembly run in your browser. Only the decoder code downloads on first use.'],
      ['Can several HEIC photos go into one PDF?', 'Yes. Add them in order and each becomes a page of a single PDF document.'],
      ['Why is the PDF file large?', 'Each page holds a full-resolution photo. Fewer photos per PDF, or converting to JPG with a KB target first, keeps size down.'],
      ['Is the text in my photographed document searchable?', 'No. Pages are images. Use HEIC to JPG followed by JPG to Text OCR if you need the words.'],
    ],
  },
  '/png-to-pdf': {
    slug: 'png-to-pdf',
    title: 'PNG to PDF Converter - Combine PNG Images into PDF Free',
    description:
      'Combine PNG screenshots and scans into one PDF in your browser, in order, one image per page. No uploads, no sign-up, free to use.',
    h1: 'Convert PNG Images to a PDF Document',
    body: `
      <p>Screenshots, scanned pages and exported graphics usually arrive as PNGs, while the person you are sending them to wants one PDF. This tool places your PNG images into a single PDF document, one per page in the order you add them, entirely in your browser — handy for assignment pages, payment screenshots and support evidence you would rather not upload.</p>
      <h2>Transparency and page layout</h2>
      <p>PDF pages have no transparency, so transparent areas of a PNG are flattened onto white, matching how documents are expected to look when printed or attached. Each image keeps its proportions on its page rather than being stretched. A single PNG converts just as well as a set; the batch case is where the tool earns its keep.</p>
      <h2>Honest limitations</h2>
      <p>Pages are images, so text inside them is not selectable or searchable in the PDF. File size reflects the source images: many full-resolution screenshots make a heavy PDF, and converting photos to JPG first usually produces a smaller document. This tool assembles pages; it does not edit, annotate or reorder beyond the order you add files in.</p>
      <h2>Related converters</h2>
      <p>For photographs, <a href="/jpg-to-pdf/">JPG to PDF</a> gives smaller files, and <a href="/png-to-jpg">PNG to JPG</a> converts format first. iPhone photos are covered by <a href="/heic-to-pdf">HEIC to PDF</a>, and the <a href="/png-converter/">PNG Converter hub</a> lists every PNG direction.</p>`,
    faqs: [
      ['Are my PNG files uploaded?', 'No. The PDF is assembled in your browser and downloaded from your device.'],
      ['Can I combine several PNGs into one PDF?', 'Yes. Add them in order; each becomes a page of the single PDF.'],
      ['What happens to transparent backgrounds?', 'They are flattened onto white, because PDF pages do not support transparency.'],
      ['Will text in the PDF be selectable?', 'No, pages are images. Run OCR with JPG to Text if you need the words as text.'],
    ],
  },
  '/tiff-to-jpg': {
    slug: 'tiff-to-jpg',
    title: 'TIFF to JPG Converter - Convert Scanned TIF Files to JPG',
    description:
      'Convert TIFF and TIF scans to JPG in your browser so they open everywhere and attach to forms. No uploads — scanned documents stay private.',
    h1: 'Convert Scanned TIFF Images to JPG',
    body: `
      <p>Scanners and fax-style workflows still produce TIFF files: excellent archival quality, poor compatibility. Browsers, phones and most upload forms cannot display them. This converter decodes your TIFF in the browser and re-encodes it as a JPG that opens anywhere, without uploading what is often a scanned contract, certificate or medical record.</p>
      <h2>Size and quality</h2>
      <p>TIFF scans are frequently tens of megabytes because they store pixels losslessly. A JPG at quality 85–92 keeps a document perfectly readable at a small fraction of that size, and you can set an exact KB target when a portal imposes one. Batch conversion handles a folder of scans and returns a ZIP.</p>
      <h2>Honest limitations</h2>
      <p>TIFF is a container with many variants — compression schemes, bit depths and multi-page documents — and unusual variants may fail to decode in a browser; if a file is rejected, re-saving it from your scanner software as a standard TIFF or PNG is the workaround. Check multi-page scans after conversion to confirm every page you need is present. JPG is lossy, so keep the TIFF as your archival original.</p>
      <h2>Related converters</h2>
      <p>To keep scans together as a document, <a href="/tiff-to-pdf">TIFF to PDF</a> packages them as PDF pages. If the destination wants images, this page is the right one; afterwards <a href="/jpg-to-text">JPG to Text</a> can OCR the result.</p>`,
    faqs: [
      ['Are my scanned documents uploaded?', 'No. TIFF decoding and JPG encoding run in your browser.'],
      ['Why is the JPG so much smaller than the TIFF?', 'TIFF stores pixels losslessly; JPG discards detail the eye barely notices. A readable document scan typically shrinks dramatically.'],
      ['My TIFF will not convert. Why?', 'TIFF has many internal variants and some cannot be decoded in a browser. Re-save the file as a standard TIFF or PNG from your scanner software and try again.'],
      ['Should I delete the TIFF after converting?', 'Keep it as the archival original. JPG is a sharing copy, not a replacement master.'],
    ],
  },
  '/tiff-to-pdf': {
    slug: 'tiff-to-pdf',
    title: 'TIFF to PDF Converter - Convert Scanned TIFF to PDF Free',
    description:
      'Turn TIFF and TIF scans into a PDF document in your browser, pages in order, with no uploads. For offices and portals that expect PDF.',
    h1: 'Convert Scanned TIFF to PDF Document',
    body: `
      <p>Offices scan to TIFF for archiving, then discover that clients, courts and portals expect PDF. This converter decodes your TIFF scans in the browser and assembles them into a PDF document, in the order you add the files, without uploading documents that are frequently contracts, records or ID scans.</p>
      <h2>How pages are assembled</h2>
      <p>Each scan becomes a page image inside a standard PDF, keeping its proportions. Add files in reading order to control the page sequence. Because pages are stored as compressed images rather than raw TIFF pixels, the PDF is usually far smaller than the source scans and easy to email.</p>
      <h2>Honest limitations</h2>
      <p>The PDF pages are images, so their text is not selectable or searchable; OCR is a separate step. TIFF's many internal variants mean an unusual file may fail to decode in the browser — re-saving as a standard TIFF or PNG from scanner software fixes most cases. Check the finished PDF's page count against your scans, especially with multi-page TIFF files, before sending it anywhere official.</p>
      <h2>Related converters</h2>
      <p>For individual shareable images instead of a document, use <a href="/tiff-to-jpg">TIFF to JPG</a>. Other image-to-document routes are <a href="/jpg-to-pdf/">JPG to PDF</a> and <a href="/png-to-pdf">PNG to PDF</a>; to extract pages back out, <a href="/pdf-to-jpg">PDF to JPG</a>.</p>`,
    faqs: [
      ['Are my scans uploaded?', 'No. Decoding and PDF assembly happen in your browser tab.'],
      ['In what order do pages appear?', 'In the order you add the files. Check the page count of the finished PDF against your scans before submitting it.'],
      ['Is the PDF text searchable?', 'No. Pages are images of the scans. OCR is needed for selectable text.'],
      ['My TIFF fails to convert. What can I do?', 'Re-save it as a standard TIFF or PNG from your scanner software; unusual TIFF variants may not decode in a browser.'],
    ],
  },
  '/bmp-to-jpg': {
    slug: 'bmp-to-jpg',
    title: 'BMP to JPG Converter - Convert Bitmap to JPG Online Free',
    description:
      'Convert BMP bitmap images to JPG in your browser and shrink huge uncompressed files for email and forms. No uploads, batch ZIP included.',
    h1: 'Convert BMP Bitmap Files to JPG',
    body: `
      <p>BMP is the old Windows bitmap format: uncompressed, universally readable by Windows, and enormous — a single screenshot can run to several megabytes because every pixel is stored raw. This converter re-encodes BMP files as JPG in your browser, typically cutting the size by well over 90 percent for photographs, with no upload and no software to install.</p>
      <h2>When BMP still shows up</h2>
      <p>Legacy scanners, industrial and medical equipment, old Windows software and some screenshot tools still write BMP by default. The file opens fine on a PC but bounces off email limits, web forms and phones. Converting a batch at once and downloading a ZIP is the fastest way to clear a folder of them; set a KB target if a specific limit applies.</p>
      <h2>Honest limitations</h2>
      <p>JPG is lossy, so pixel-exact content — line diagrams, pixel art, screenshots with small text — can pick up artifacts that BMP preserved perfectly. For those, PNG is the better destination. For photographs and scans, JPG quality 85–92 is visually faithful. Keep the BMP if it is your only master copy of something important.</p>
      <h2>Related converters</h2>
      <p>Other legacy and scanner formats: <a href="/tiff-to-jpg">TIFF to JPG</a> for scans and <a href="/jfif-to-jpg">JFIF to JPG</a> for the odd extension. To shrink the result further, <a href="/compress-jpg">Compress JPG</a>; for a lossless modern format, the <a href="/png-converter/">PNG Converter hub</a>.</p>`,
    faqs: [
      ['Why are BMP files so large?', 'BMP stores pixels uncompressed. JPG compresses photographs efficiently, so the same image is usually a small fraction of the BMP size.'],
      ['Are my files uploaded?', 'No. Conversion runs in your browser and works offline after the page loads.'],
      ['Can I convert a folder of BMPs at once?', 'Yes. Add a batch, convert together, and download a ZIP.'],
      ['Is JPG always the right destination?', 'For photos and scans, yes. For pixel-exact diagrams or small text, PNG preserves sharpness better.'],
    ],
  },
  '/jfif-to-jpg': {
    slug: 'jfif-to-jpg',
    title: 'JFIF to JPG Converter - Fix & Convert JFIF to Standard JPG',
    description:
      'Convert JFIF images to standard JPG in your browser so forms and apps accept them. No uploads, free, with optional KB size target.',
    h1: 'Fix & Convert JFIF to Standard JPG',
    body: `
      <p>JFIF is what you get when an image saved from a browser or an older Windows app carries the .jfif extension instead of .jpg. Inside, it is JPEG data — but upload forms that check extensions reject it, and some apps refuse to open it. This converter re-encodes the image as a standard .jpg in your browser, so the file is accepted everywhere JPG is.</p>
      <h2>More than a rename</h2>
      <p>Renaming .jfif to .jpg by hand often works, because the data is already JPEG. Converting properly also lets you fix the other reasons forms reject files: set an exact KB target to get under a size limit, or resize to required dimensions, in the same step. Batch mode handles a downloads folder full of JFIF saves at once, returning a ZIP of JPGs.</p>
      <h2>Honest limitations</h2>
      <p>Re-encoding a JPEG as JPEG is a second round of lossy compression; at high quality the difference is invisible, but repeated conversions of the same file will gradually soften it. If size and dimensions are already acceptable, a manual rename avoids that entirely. This tool cannot recover detail the original JFIF already lost.</p>
      <h2>Related tools</h2>
      <p>The same extension problem with .jpeg is handled by <a href="/jpeg-to-jpg">JPEG to JPG under 50KB</a>. Bing thumbnail files are <a href="/oip-to-jpg">OIP to JPG</a>, and general shrinking is <a href="/compress-jpg">Compress JPG</a>.</p>`,
    faqs: [
      ['What is a JFIF file?', 'JPEG image data with a .jfif extension, commonly produced when saving images from browsers or older Windows apps. Many forms reject the extension even though the image is fine.'],
      ['Can I just rename it to .jpg?', 'Often yes. Convert instead when you also need a smaller KB size or different dimensions for the form.'],
      ['Are my images uploaded?', 'No. Conversion happens in your browser; files stay on your device.'],
      ['Will quality drop?', 'At high quality settings, imperceptibly. Avoid converting the same file repeatedly, as each JPEG re-encode loses a little detail.'],
    ],
  },
  '/svg-to-jpg': {
    slug: 'svg-to-jpg',
    title: 'SVG to JPG Converter - Convert Vector Graphics to JPG Free',
    description:
      'Rasterize SVG logos and illustrations to JPG in your browser at a size you choose, flattened on white. No uploads, no sign-up.',
    h1: 'Convert SVG Vector Graphics to JPG',
    body: `
      <p>SVG is a vector format — infinitely scalable, ideal for logos and icons — but plenty of places still demand a JPG: document inserts, marketplace listings, profile pictures, older office software. This converter draws your SVG onto a canvas in the browser and saves it as a JPG at a usable resolution, without uploading your artwork anywhere.</p>
      <h2>Size and background</h2>
      <p>Because a vector has no fixed pixel size, the output dimensions matter: render larger than you think you need, since a JPG can be scaled down cleanly but not up. SVG artwork often sits on transparency, and JPG cannot store transparency, so transparent areas are flattened onto white. A logo designed for a dark background will look wrong on white — check the result, and prefer PNG when the background must stay transparent.</p>
      <h2>Honest limitations</h2>
      <p>Complex SVGs with external fonts, linked images or scripted effects may render differently in a browser canvas than in a design tool; embedded fonts and self-contained files convert most faithfully. Animation in an SVG is not captured — you get a still frame. And once rasterized, the JPG cannot be scaled back up like the vector could, so keep the SVG master.</p>
      <h2>Related converters</h2>
      <p>For transparency-preserving output, the <a href="/png-converter/">PNG Converter hub</a> covers PNG directions. Photographic formats are handled by <a href="/png-to-jpg">PNG to JPG</a> and <a href="/webp-to-jpg/">WebP to JPG</a>; shrink the result with <a href="/compress-jpg">Compress JPG</a> if a limit applies.</p>`,
    faqs: [
      ['Are my SVG files uploaded?', 'No. The vector is drawn and encoded in your browser.'],
      ['What happens to transparent backgrounds?', 'They are flattened onto white, because JPG has no transparency. Use PNG output if transparency must be kept.'],
      ['Why does my SVG look different as JPG?', 'External fonts, linked images and scripted effects may not render in a browser canvas. Self-contained SVGs with embedded fonts convert most faithfully.'],
      ['What size should I render at?', 'Larger than your final use. A JPG scales down cleanly but not up, unlike the vector original.'],
    ],
  },
  '/avif-to-jpg': {
    slug: 'avif-to-jpg',
    title: 'AVIF to JPG Converter - Convert AVIF Images to JPG Free',
    description:
      'Convert AVIF images to standard JPG in your browser for apps and forms that cannot open AVIF. No uploads, batch conversion with ZIP download.',
    h1: 'Convert AVIF Images to Standard JPG',
    body: `
      <p>AVIF is a modern format that squeezes photos smaller than JPG or WebP, and websites increasingly serve it — but desktop apps, older phones and upload forms frequently cannot open it. This converter decodes AVIF in your browser and re-encodes it as a JPG that works everywhere, with no upload and no account.</p>
      <h2>What to expect</h2>
      <p>The JPG will usually be larger than the AVIF at similar visual quality; that is the trade for compatibility, not a conversion error. Colours are converted to sRGB, the standard for documents, email and forms. Batch mode converts a set of saved web images together and returns a ZIP, and a KB target can be applied when a form imposes a size limit.</p>
      <h2>Honest limitations</h2>
      <p>Decoding depends on your browser's AVIF support — current Chrome, Edge, Firefox and Safari handle it, older browsers may not, in which case the file will fail rather than convert badly. Animated AVIF becomes a still image. HDR and wide-gamut information in an AVIF is flattened to standard sRGB in the JPG.</p>
      <h2>Related converters</h2>
      <p>For a lossless destination, <a href="/avif-to-png/">AVIF to PNG</a> keeps every pixel. The other modern web format is covered by <a href="/webp-to-jpg/">WebP to JPG</a>, and iPhone photos by <a href="/heic-to-jpg">HEIC to JPG</a>.</p>`,
    faqs: [
      ['Are my AVIF images uploaded?', 'No. Decoding and encoding run in your browser.'],
      ['Why is the JPG bigger than the AVIF?', 'AVIF compresses more efficiently than JPEG. Compatibility is what you gain; some file size is what it costs.'],
      ['My AVIF will not convert. Why?', 'Your browser may lack AVIF decoding. Try a current version of Chrome, Edge, Firefox or Safari.'],
      ['Can I convert several AVIF files at once?', 'Yes. Add a batch and download the JPGs as a ZIP.'],
    ],
  },
  '/oip-to-jpg': {
    slug: 'oip-to-jpg',
    title: 'OIP to JPG Converter - Convert Bing OIP Images to JPG Free',
    description:
      'Convert OIP thumbnail files saved from Bing image search into standard JPG images in your browser. No uploads, free, batch ZIP included.',
    h1: 'Convert Bing OIP Thumbnails to JPG',
    body: `
      <p>Save an image from Bing image search and you may end up with a file named something like OIP.abc123 — no proper extension, and apps that refuse to open it. Inside, these thumbnails are ordinary JPEG data. This converter re-encodes them as standard .jpg files in your browser so they open, attach and upload like any other photo.</p>
      <h2>What you actually get</h2>
      <p>An OIP file is a search-engine thumbnail, not the original image: typically a few hundred pixels across, already compressed. Converting gives you a usable JPG at that same size — fine for reference, mood boards and documents, but it cannot restore resolution that was never in the file. If you need the full-size image, follow the search result to its source page and save it there, respecting the owner's rights.</p>
      <h2>Honest limitations</h2>
      <p>Quality is capped by the thumbnail: enlarging it will look soft, and re-encoding adds a small second round of JPEG loss, kept minimal at high quality settings. Batch mode is the practical way to fix a downloads folder of OIP files in one pass, returning a ZIP of properly named JPGs.</p>
      <h2>Related tools</h2>
      <p>The same extension fix for browser saves is <a href="/jfif-to-jpg">JFIF to JPG</a>, and for .jpeg files <a href="/jpeg-to-jpg">JPEG to JPG</a>. To shrink converted images under a form limit, use <a href="/compress-jpg">Compress JPG</a>.</p>`,
    faqs: [
      ['What is an OIP file?', 'A thumbnail saved from Bing image search, containing JPEG data without a standard .jpg extension. Many apps refuse to open it until it is converted.'],
      ['Will the JPG be high resolution?', 'No. It matches the thumbnail size, usually a few hundred pixels. For full resolution, get the image from its source page.'],
      ['Are my files uploaded?', 'No. Conversion runs in your browser.'],
      ['Can I convert many OIP files at once?', 'Yes. Add the batch and download a ZIP of JPGs.'],
    ],
  },
  '/whatsapp-image-to-jpg': {
    slug: 'whatsapp-image-to-jpg',
    title: 'WhatsApp Image to JPG - Convert WhatsApp Photos & Stickers',
    description:
      'Convert WhatsApp photos, stickers and saved media to standard JPG in your browser, ready for forms and documents. No uploads, free.',
    h1: 'Convert WhatsApp Photos & Stickers to JPG',
    body: `
      <p>Media saved out of WhatsApp arrives in mixed shapes: photos already compressed by WhatsApp, stickers as WebP with transparency, and files whose extensions confuse upload forms. This tool re-encodes them as standard JPG in your browser — the format forms, documents and printers expect — without uploading your chats' images anywhere.</p>
      <h2>Photos, stickers and size limits</h2>
      <p>A WhatsApp photo converts one-to-one, keeping its dimensions; add a KB target if the destination form caps file size. Stickers are transparent WebP, and since JPG has no transparency they are flattened onto white, which suits documents but changes how a sticker looks on a dark background — keep the original sticker file if that matters. Batch mode converts a whole saved-media folder and returns a ZIP.</p>
      <h2>Honest limitations</h2>
      <p>WhatsApp already compressed the photo when it was sent, and conversion cannot restore detail that compression removed; converting at high quality simply avoids losing more. This tool works on image files you have saved — it does not access your WhatsApp account, chats or backups, and it cannot recover media you no longer have.</p>
      <h2>Related converters</h2>
      <p>WebP images from elsewhere are covered by <a href="/webp-to-jpg/">WebP to JPG</a>, and transparent images generally by <a href="/png-to-jpg">PNG to JPG</a>. To fit a converted photo under a portal limit, use <a href="/compress-jpg">Compress JPG</a>.</p>`,
    faqs: [
      ['Are my WhatsApp images uploaded?', 'No. Files you add are converted in your browser. The tool has no access to your WhatsApp account or chats.'],
      ['What happens to sticker transparency?', 'Stickers are transparent WebP; JPG cannot store transparency, so they are flattened onto white.'],
      ['Can conversion restore photo quality WhatsApp removed?', 'No. Detail lost in WhatsApp compression is gone. High-quality conversion avoids losing more.'],
      ['Can I convert a folder of saved media at once?', 'Yes. Add the batch and download the JPGs as a ZIP, with a KB target if a form requires one.'],
    ],
  },
  '/batch-jpg-converter': {
    slug: 'batch-jpg-converter',
    title: 'Batch JPG Converter - Convert Multiple Images to JPG & ZIP',
    description:
      'Convert many images to JPG at once in your browser — PNG, HEIC, WebP and more — with one quality or KB setting and a single ZIP download. No uploads.',
    h1: 'Batch Convert Multiple Images to JPG',
    body: `
      <p>Converting images one at a time is fine for a single form photo and miserable for a folder of fifty. This batch converter takes a whole set of images — PNG screenshots, HEIC phone photos, WebP downloads — converts them all to JPG with the same settings in your browser, and hands back one ZIP. Nothing is uploaded, so a batch of ID scans or client photos stays on your machine.</p>
      <h2>One setting for the whole set</h2>
      <p>Choose a JPEG quality for general use, or set an exact KB target when every file must fit under the same portal limit — the encoder then works each image down to size individually. Mixed formats in one batch are fine; each file is decoded according to its own type. Results list the size of every output so you can spot the one file that needs different treatment.</p>
      <h2>Honest limitations</h2>
      <p>Batch conversion runs in your browser tab, so very large sets of full-resolution photos take time and memory; splitting an enormous job into two batches is kinder to a modest laptop or phone. One shared setting is also a compromise — a set mixing photos and text screenshots may want different quality for each, which the individual converters handle better.</p>
      <h2>Related tools</h2>
      <p>Single-format pages go deeper: <a href="/heic-to-jpg">HEIC to JPG</a> for iPhone exports, <a href="/png-to-jpg">PNG to JPG</a> for screenshots, <a href="/compress-jpg">Compress JPG</a> for shrinking existing JPGs. To combine images into one file instead of a ZIP, see <a href="/merge-jpg">Merge JPG</a> or <a href="/jpg-to-pdf/">JPG to PDF</a>.</p>`,
    faqs: [
      ['Are my images uploaded for batch conversion?', 'No. Every file is decoded and encoded in your browser; the ZIP is assembled on your device.'],
      ['Can I mix formats in one batch?', 'Yes. PNG, HEIC, WebP and other supported images can be converted together with one setting.'],
      ['Can every file fit under the same KB limit?', 'Yes. Set a KB target and each image is encoded down to fit under it.'],
      ['How many images can I convert at once?', 'There is no fixed count limit, but processing uses your device memory. Very large sets of full-resolution photos are best split into smaller batches.'],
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
        dateModified: '2026-12-28',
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
      <p><small>Built and maintained by <a href="/about/">Abhimanyu Kumar</a> (founder, since 2018). How conversions work and how to verify the no-upload claim: <a href="/methodology/">methodology</a>. Last updated 28 December 2026. Support: <a href="mailto:support.jpgconverter@gmail.com">support.jpgconverter@gmail.com</a>.</small></p>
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
