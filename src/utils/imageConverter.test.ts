import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAspectRatioFit,
  calculateScaleDimensions,
  centerCropRect,
  clampVideoFrameTime,
  formatBytes,
  getOutputFilename,
  getOutputJpgFilename,
  isLossyOutputFormat,
  isSupportedImageFormat,
  mergeSideBySideLayout,
  outputFormatForRoute,
  outputMimeType,
  resolveOutputDimensions,
  estimateInitialQualityForTargetKB,
  detectRealFileTypeFromBytes
} from './imageConverter.ts';

test('calculateAspectRatioFit preserves aspect ratio within bounds', () => {
  const result = calculateAspectRatioFit(1920, 1080, 800, 600);
  assert.equal(result.width, 800);
  assert.equal(result.height, 450);
});

test('calculateAspectRatioFit does not upscale smaller images', () => {
  const result = calculateAspectRatioFit(400, 300, 1000, 1000);
  assert.equal(result.width, 400);
  assert.equal(result.height, 300);
});

test('calculateScaleDimensions scales down accurately', () => {
  const result = calculateScaleDimensions(1000, 500, 0.5);
  assert.equal(result.width, 500);
  assert.equal(result.height, 250);
});

test('formatBytes formats bytes, KB, and MB accurately', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(1024), '1 KB');
  assert.equal(formatBytes(1024 * 1024 * 2.5), '2.5 MB');
});

test('getOutputJpgFilename strips original extension and appends .jpg', () => {
  assert.equal(getOutputJpgFilename('photo.png'), 'photo.jpg');
  assert.equal(getOutputJpgFilename('document.pdf'), 'document.jpg');
  assert.equal(getOutputJpgFilename('test.image.webp'), 'testimage.jpg');
  assert.equal(getOutputJpgFilename('sample.heic', '_compressed'), 'sample_compressed.jpg');
});

test('isSupportedImageFormat recognizes supported image and document extensions', () => {
  assert.equal(isSupportedImageFormat('test.png'), true);
  assert.equal(isSupportedImageFormat('test.heic'), true);
  assert.equal(isSupportedImageFormat('document.pdf'), true);
  assert.equal(isSupportedImageFormat('scan.tiff'), true);
  assert.equal(isSupportedImageFormat('document.docx'), true);
  // No reliable in-browser decoder: never claimed as supported.
  assert.equal(isSupportedImageFormat('camera.cr2'), false);
  assert.equal(isSupportedImageFormat('design.psd'), false);
  assert.equal(isSupportedImageFormat('archive.jpf'), false);
  assert.equal(isSupportedImageFormat('clip.mp4'), true);
  assert.equal(isSupportedImageFormat('archive.zip'), false);
});

test('estimateInitialQualityForTargetKB produces reasonable compression factors', () => {
  // If target KB is much smaller than current, quality drops
  const highQuality = estimateInitialQualityForTargetKB(100 * 1024, 200); // 100KB file into 200KB target
  assert.equal(highQuality, 0.92);

  const compressedQuality = estimateInitialQualityForTargetKB(1000 * 1024, 50); // 1MB file into 50KB target
  assert.equal(compressedQuality, 0.38);
});

test('detectRealFileTypeFromBytes accurately identifies real file types and distinguishes AVIF from HEIC', () => {
  // JPEG magic bytes: FF D8 FF
  const jpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  assert.equal(detectRealFileTypeFromBytes(jpegBytes).format, 'jpg');

  // PNG magic bytes
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(detectRealFileTypeFromBytes(pngBytes).format, 'png');

  // WebP magic bytes: RIFF .... WEBP
  const webpBytes = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
  assert.equal(detectRealFileTypeFromBytes(webpBytes).format, 'webp');

  // AVIF ISO BMFF: ....ftypavif
  const avifBytes = new Uint8Array([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66]);
  assert.equal(detectRealFileTypeFromBytes(avifBytes).format, 'avif');
  assert.equal(detectRealFileTypeFromBytes(avifBytes).mime, 'image/avif');

  // HEIC ISO BMFF: ....ftypheic
  const heicBytes = new Uint8Array([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63]);
  assert.equal(detectRealFileTypeFromBytes(heicBytes).format, 'heic');
  assert.equal(detectRealFileTypeFromBytes(heicBytes).mime, 'image/heic');
});

test('outputFormatForRoute returns the format actually encoded per route', () => {
  assert.equal(outputFormatForRoute('webp-to-png'), 'png');
  assert.equal(outputFormatForRoute('compress-webp'), 'webp');
  assert.equal(outputFormatForRoute('heic-to-pdf'), 'pdf');
  assert.equal(outputFormatForRoute('tiff-to-pdf'), 'pdf');
  assert.equal(outputFormatForRoute('png-to-jpg'), 'jpg');
  assert.equal(outputFormatForRoute('universal'), 'jpg');
  assert.equal(outputFormatForRoute('video-to-jpg'), 'jpg');
  assert.equal(outputMimeType('png'), 'image/png');
  assert.equal(outputMimeType('webp'), 'image/webp');
  assert.equal(outputMimeType('jpg'), 'image/jpeg');
  assert.equal(isLossyOutputFormat('png'), false);
  assert.equal(isLossyOutputFormat('webp'), true);
});

test('getOutputFilename extension matches the encoded format', () => {
  assert.equal(getOutputFilename('photo.webp', 'png'), 'photo.png');
  assert.equal(getOutputFilename('photo.webp', 'webp'), 'photo.webp');
  assert.equal(getOutputFilename('scan.tiff', 'pdf'), 'scan.pdf');
});

test('resolveOutputDimensions honors exact passport size 600x600', () => {
  // Non-square input must still produce exactly 600x600 (center-cropped).
  assert.deepEqual(resolveOutputDimensions(1200, 800, 600, 600), { width: 600, height: 600, exact: true });
  assert.deepEqual(resolveOutputDimensions(400, 900, 600, 600), { width: 600, height: 600, exact: true });
  // Smaller-than-target input is upscaled to the exact preset.
  assert.deepEqual(resolveOutputDimensions(300, 300, 600, 600), { width: 600, height: 600, exact: true });
  // One dimension: proportional. None: source size.
  assert.deepEqual(resolveOutputDimensions(1200, 800, 600, ''), { width: 600, height: 400, exact: false });
  assert.deepEqual(resolveOutputDimensions(1200, 800, '', 400), { width: 600, height: 400, exact: false });
  assert.deepEqual(resolveOutputDimensions(1200, 800, '', ''), { width: 1200, height: 800, exact: false });
});

test('centerCropRect crops the long side symmetrically', () => {
  assert.deepEqual(centerCropRect(1200, 800, 600, 600), { sx: 200, sy: 0, sw: 800, sh: 800 });
  assert.deepEqual(centerCropRect(400, 900, 600, 600), { sx: 0, sy: 250, sw: 400, sh: 400 });
  assert.deepEqual(centerCropRect(800, 800, 600, 600), { sx: 0, sy: 0, sw: 800, sh: 800 });
});

test('mergeSideBySideLayout stitches at a common height in order', () => {
  const layout = mergeSideBySideLayout([
    { width: 100, height: 50 },
    { width: 200, height: 100 },
    { width: 50, height: 100 },
  ]);
  assert.equal(layout.height, 100);
  assert.equal(layout.width, 200 + 200 + 50);
  assert.deepEqual(layout.placements.map((p) => p.x), [0, 200, 400]);
  assert.deepEqual(layout.placements.map((p) => p.width), [200, 200, 50]);
});

test('mergeSideBySideLayout scales down beyond canvas limits', () => {
  const layout = mergeSideBySideLayout(
    [{ width: 10000, height: 5000 }, { width: 10000, height: 5000 }],
    16000,
    8000
  );
  assert.ok(layout.width <= 16000);
  assert.ok(layout.height <= 8000);
  assert.equal(layout.placements.length, 2);
});

test('clampVideoFrameTime stays inside the real duration', () => {
  assert.equal(clampVideoFrameTime(2, 10), 2);
  assert.equal(clampVideoFrameTime(0, 10), 0);
  assert.ok(clampVideoFrameTime(10, 10) < 10);
  assert.ok(clampVideoFrameTime(999, 10) < 10);
  assert.equal(clampVideoFrameTime(-1, 10), 0);
  assert.equal(clampVideoFrameTime(5, 0), 0);
  assert.equal(clampVideoFrameTime(Number.NaN, 10), 0);
});
