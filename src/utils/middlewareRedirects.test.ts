import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalPath } from '../../functions/_middleware.js';

test('language homepages canonicalize to the trailing-slash form', () => {
  assert.equal(canonicalPath('/ru'), '/ru/');
  assert.equal(canonicalPath('/ru/'), '/ru/');
  assert.equal(canonicalPath('/zh-tw'), '/zh-tw/');
  assert.equal(canonicalPath('/ar'), '/ar/');
});

test('English standalone pages canonicalize to the trailing-slash form', () => {
  assert.equal(canonicalPath('/webp-to-jpg'), '/webp-to-jpg/');
  assert.equal(canonicalPath('/gif-to-jpg'), '/gif-to-jpg/');
  assert.equal(canonicalPath('/jpg-to-pdf'), '/jpg-to-pdf/');
  assert.equal(canonicalPath('/privacy'), '/privacy/');
  assert.equal(canonicalPath('/webp-to-jpg/index.html'), '/webp-to-jpg/');
});

test('app tool routes canonicalize to the no-slash form', () => {
  assert.equal(canonicalPath('/png-to-jpg/'), '/png-to-jpg');
  assert.equal(canonicalPath('/png-to-jpg'), '/png-to-jpg');
  assert.equal(canonicalPath('/fr/webp-to-jpg/'), '/fr/webp-to-jpg');
  assert.equal(canonicalPath('/fr/privacy/'), '/fr/privacy');
  assert.equal(canonicalPath('/ru/png-to-jpg/'), '/ru/png-to-jpg');
});

test('English OCR merge redirects only the English image-to-text', () => {
  assert.equal(canonicalPath('/image-to-text'), '/jpg-to-text');
  assert.equal(canonicalPath('/image-to-text/'), '/jpg-to-text');
  assert.equal(canonicalPath('/en/image-to-text'), '/jpg-to-text');
  assert.equal(canonicalPath('/fr/image-to-text'), '/fr/image-to-text');
  assert.equal(canonicalPath('/fr/image-to-text/'), '/fr/image-to-text');
  assert.equal(canonicalPath('/jpg-to-text/'), '/jpg-to-text');
});

test('en prefix and legacy home aliases canonicalize to the homepage', () => {
  assert.equal(canonicalPath('/en'), '/');
  assert.equal(canonicalPath('/en/'), '/');
  assert.equal(canonicalPath('/en/png-to-jpg'), '/png-to-jpg');
  assert.equal(canonicalPath('/en/webp-to-jpg'), '/webp-to-jpg/');
  assert.equal(canonicalPath('/universal'), '/');
  assert.equal(canonicalPath('/fr/universal'), '/fr/');
  assert.equal(canonicalPath('/seo'), '/');
});

test('case and duplicate slashes normalize, assets and files untouched', () => {
  assert.equal(canonicalPath('/PNG-TO-JPG/'), '/png-to-jpg');
  assert.equal(canonicalPath('//ru//png-to-jpg//'), '/ru/png-to-jpg');
  assert.equal(canonicalPath('/sitemap.xml'), '/sitemap.xml');
  assert.equal(canonicalPath('/ads.txt'), '/ads.txt');
  assert.equal(canonicalPath('/assets/index-AbC123.js'), '/assets/index-AbC123.js');
  assert.equal(canonicalPath('/'), '/');
});

test('unknown paths stay unknown so the real 404 still serves', () => {
  assert.equal(canonicalPath('/this-page-does-not-exist-xyz'), null);
  assert.equal(canonicalPath('/svg-to-png/'), null);
  assert.equal(canonicalPath('/fr/not-a-tool'), null);
  assert.equal(canonicalPath('/ru/png-to-jpg/extra'), null);
  assert.equal(canonicalPath('/zh-cn/jpg-to-word'), null);
});

test('retired no-decoder routes 404 instead of serving a fake tool', () => {
  for (const retired of ['psd-to-jpg', 'raw-to-jpg', 'excel-to-jpg', 'html-to-jpg', 'jpf-to-jpg']) {
    assert.equal(canonicalPath(`/${retired}`), null, retired);
    assert.equal(canonicalPath(`/fr/${retired}`), null, `fr/${retired}`);
  }
  // The real-decoder routes stay live.
  for (const live of ['heic-to-jpg', 'pdf-to-jpg', 'tiff-to-jpg', 'tiff-to-pdf', 'video-to-jpg', 'merge-jpg', 'compress-webp', 'passport-photo-to-jpg']) {
    assert.equal(canonicalPath(`/${live}`), `/${live}`, live);
  }
  // English webp-to-png is the standalone page (slash form).
  assert.equal(canonicalPath('/webp-to-png'), '/webp-to-png/');
});
