import test from 'node:test';
import assert from 'node:assert/strict';
import { MATRIX_ROUTES, getMatrixRoute } from '../data/matrixRoutesData.ts';
import { FORMAT_SEO_MAP } from '../data/formatSeoDetails.ts';

test('MATRIX_ROUTES contains all key routes from Pages.csv and Queries.csv', () => {
  const expectedRoutes = [
    'jpg-to-word',
    'png-to-jpg',
    'jpg-to-text',
    'video-to-jpg',
    'tiff-to-pdf',
    'compress-webp',
    'heic-to-pdf',
    'merge-jpg',
    'webp-to-png',
    'bmp-to-jpg',
    'jfif-to-jpg',
    'image-to-text',
    'pdf-to-jpg',
    'avif-to-jpg',
    'jpeg-to-jpg',
  ];

  for (const route of expectedRoutes) {
    const found = MATRIX_ROUTES.find((r) => r.id === route);
    assert.ok(found, `Expected route ${route} to be present in MATRIX_ROUTES`);
    assert.ok(found.microLabel.length > 10);
  }
});

test('getMatrixRoute returns correct route and falls back cleanly for unknown route', () => {
  const wordRoute = getMatrixRoute('jpg-to-word');
  assert.equal(wordRoute.id, 'jpg-to-word');
  assert.equal(wordRoute.isOcrRoute, true);

  const fallback = getMatrixRoute('non-existent-route');
  assert.equal(fallback.id, 'universal');
});

test('gif-to-jpg route exists with GIF-only accept types', () => {
  const gifRoute = getMatrixRoute('gif-to-jpg');
  assert.equal(gifRoute.id, 'gif-to-jpg');
  assert.ok(gifRoute.acceptTypes.includes('image/gif'));
  assert.ok(gifRoute.microLabel.length > 10);
});

test('MATRIX_ROUTES matches the live route set exactly (no retired routes)', () => {
  const matrixIds = MATRIX_ROUTES.map((r) => r.id).sort();
  const formatIds = Object.keys(FORMAT_SEO_MAP).sort();
  assert.deepEqual(matrixIds, formatIds);
  for (const retired of ['psd-to-jpg', 'raw-to-jpg', 'excel-to-jpg', 'html-to-jpg', 'jpf-to-jpg']) {
    assert.ok(!matrixIds.includes(retired), `Retired route ${retired} still in matrix`);
  }
});

test('video-to-jpg route accepts video files only', () => {
  const videoRoute = getMatrixRoute('video-to-jpg');
  assert.equal(videoRoute.id, 'video-to-jpg');
  assert.ok(videoRoute.acceptTypes.includes('video/mp4'));
  assert.ok(videoRoute.acceptTypes.includes('.webm'));
});

test('universal accept types do not claim undecodable formats', () => {
  const universal = getMatrixRoute('universal');
  for (const bad of ['.psd', '.cr2', '.nef', '.raw', '.doc,']) {
    assert.ok(!universal.acceptTypes.includes(bad), `universal still claims ${bad}`);
  }
  assert.ok(universal.acceptTypes.includes('.heic'));
  assert.ok(universal.acceptTypes.includes('.tiff'));
  assert.ok(universal.acceptTypes.includes('video/*'));
});
