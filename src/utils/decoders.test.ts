import test from 'node:test';
import assert from 'node:assert/strict';
import { inputKindForFile } from './decoders.ts';

test('inputKindForFile routes HEIC/PDF/TIFF to their real decoders', () => {
  assert.equal(inputKindForFile('IMG_0001.HEIC', ''), 'heic');
  assert.equal(inputKindForFile('photo.heif', 'image/heif'), 'heic');
  assert.equal(inputKindForFile('scan.pdf', 'application/pdf'), 'pdf');
  assert.equal(inputKindForFile('scan.tiff', ''), 'tiff');
  assert.equal(inputKindForFile('scan.tif', 'image/tiff'), 'tiff');
  // Magic-byte detection rescues mislabeled extensions.
  assert.equal(inputKindForFile('photo.jpg', 'image/jpeg', 'heic'), 'heic');
  assert.equal(inputKindForFile('doc.jpg', 'image/jpeg', 'pdf'), 'pdf');
  assert.equal(inputKindForFile('scan.png', 'image/png', 'tiff'), 'tiff');
});

test('inputKindForFile routes video to frame extraction', () => {
  assert.equal(inputKindForFile('clip.mp4', 'video/mp4'), 'video');
  assert.equal(inputKindForFile('clip.webm', ''), 'video');
  assert.equal(inputKindForFile('clip.mov', 'video/quicktime'), 'video');
});

test('inputKindForFile keeps native images and DOCX on their paths', () => {
  assert.equal(inputKindForFile('photo.png', 'image/png'), 'image');
  assert.equal(inputKindForFile('photo.webp', 'image/webp'), 'image');
  assert.equal(inputKindForFile('photo.avif', ''), 'image');
  assert.equal(
    inputKindForFile(
      'letter.docx',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ),
    'docx'
  );
});

test('inputKindForFile does not claim undecodable formats', () => {
  // PSD/RAW/Excel/HTML/JPF routes were retired; these files must not
  // be silently treated as decodable images.
  assert.equal(inputKindForFile('design.psd', ''), 'unknown');
  assert.equal(inputKindForFile('photo.cr2', ''), 'unknown');
  assert.equal(inputKindForFile('sheet.xlsx', ''), 'unknown');
  assert.equal(inputKindForFile('page.html', 'text/html'), 'unknown');
  assert.equal(inputKindForFile('archive.jpf', ''), 'unknown');
});
