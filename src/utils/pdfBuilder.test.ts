import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPdfBlob, isPdfOutputFormat } from './pdfBuilder.ts';

// A tiny valid JPEG (1x1 white pixel) to embed as page image data.
const TINY_JPEG = new Uint8Array(
  Buffer.from(
    '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAUAQEAAAAAAAAAAAAAAAAAAAAA/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AvwH/2Q==',
    'base64'
  )
);

async function pdfText(blob: Blob): Promise<string> {
  return Buffer.from(await blob.arrayBuffer()).toString('latin1');
}

test('isPdfOutputFormat recognises *-to-pdf routes only', () => {
  assert.equal(isPdfOutputFormat('jpg-to-pdf'), true);
  assert.equal(isPdfOutputFormat('tiff-to-pdf'), true);
  assert.equal(isPdfOutputFormat('webp-to-pdf'), true);
  assert.equal(isPdfOutputFormat('pdf-to-jpg'), false);
  assert.equal(isPdfOutputFormat('gif-to-jpg'), false);
  assert.equal(isPdfOutputFormat('universal'), false);
});

test('buildPdfBlob produces a valid single-page PDF', async () => {
  const blob = buildPdfBlob([{ jpegBytes: TINY_JPEG, width: 800, height: 600 }]);
  assert.equal(blob.type, 'application/pdf');
  const text = await pdfText(blob);
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.ok(text.trimEnd().endsWith('%%EOF'));
  assert.ok(text.includes('/Type /Catalog'));
  assert.ok(text.includes('/Count 1'));
  assert.ok(text.includes('/Filter /DCTDecode'));
  // Landscape image gets a landscape A4 page.
  assert.ok(text.includes('/MediaBox [0 0 842 595]'));
});

test('buildPdfBlob combines multiple images into one multi-page PDF', async () => {
  const blob = buildPdfBlob([
    { jpegBytes: TINY_JPEG, width: 800, height: 600 },
    { jpegBytes: TINY_JPEG, width: 600, height: 800 },
    { jpegBytes: TINY_JPEG, width: 1000, height: 1000 },
  ]);
  const text = await pdfText(blob);
  assert.ok(text.includes('/Count 3'));
  assert.equal((text.match(/\/Type \/Page[^s]/g) || []).length, 3);
  assert.equal((text.match(/\/Subtype \/Image/g) || []).length, 3);
  // Portrait page 2 is portrait A4.
  assert.ok(text.includes('/MediaBox [0 0 595 842]'));
});

test('xref offsets point at the actual objects', async () => {
  const blob = buildPdfBlob([
    { jpegBytes: TINY_JPEG, width: 800, height: 600 },
    { jpegBytes: TINY_JPEG, width: 640, height: 480 },
  ]);
  const buf = Buffer.from(await blob.arrayBuffer());
  const text = buf.toString('latin1');
  const startxref = Number(text.match(/startxref\n(\d+)/)![1]);
  assert.ok(text.slice(startxref).startsWith('xref'));
  const lines = text.slice(startxref).split('\n');
  // lines[0]='xref', lines[1]='0 N', lines[2]=free entry, then one per object.
  const count = Number(lines[1].split(' ')[1]);
  for (let i = 1; i < count; i++) {
    const offset = Number(lines[2 + i].slice(0, 10));
    assert.ok(
      text.slice(offset).startsWith(`${i} 0 obj`),
      `object ${i} offset ${offset} does not point at its header`
    );
  }
});

test('letter and fit page sizes', async () => {
  const letter = await pdfText(
    buildPdfBlob([{ jpegBytes: TINY_JPEG, width: 600, height: 800 }], 'letter')
  );
  assert.ok(letter.includes('/MediaBox [0 0 612 792]'));
  const fit = await pdfText(
    buildPdfBlob([{ jpegBytes: TINY_JPEG, width: 800, height: 600 }], 'fit')
  );
  assert.ok(fit.includes('/MediaBox [0 0 800 600]'));
});

test('buildPdfBlob rejects an empty page list', () => {
  assert.throws(() => buildPdfBlob([]), /no pages/);
});
