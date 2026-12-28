import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PILLARS, prerenderPillar } from '../../functions/pillarPrerender.js';

const shell = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');

// Every English app tool route that serves the SPA shell (no standalone
// page in public/) and is not retired. Retired in Batch 2 and therefore
// deliberately absent: psd-to-jpg, raw-to-jpg, excel-to-jpg,
// html-to-jpg, jpf-to-jpg. Standalone slugs (webp-to-jpg, jpg-to-pdf,
// gif-to-jpg, webp-to-png, jpg-to-png ...) serve their own page.
const EXPECTED_ROUTES = [
  '/jpg-to-text', '/jpg-to-word', '/word-to-jpg', '/png-to-jpg',
  '/heic-to-jpg', '/pdf-to-jpg', '/compress-jpg', '/jpeg-to-jpg',
  '/passport-photo-to-jpg', '/video-to-jpg', '/merge-jpg',
  '/compress-webp', '/heic-to-pdf', '/png-to-pdf', '/tiff-to-jpg',
  '/tiff-to-pdf', '/bmp-to-jpg', '/jfif-to-jpg', '/svg-to-jpg',
  '/avif-to-jpg', '/oip-to-jpg', '/whatsapp-image-to-jpg',
  '/batch-jpg-converter',
];

test('prerender covers exactly the shell-serving app tool routes', () => {
  assert.deepEqual(Object.keys(PILLARS).sort(), [...EXPECTED_ROUTES].sort());
});

test('each pillar gets own title, canonical, hreflang and substance', () => {
  for (const path of Object.keys(PILLARS)) {
    const html = prerenderPillar(shell, path);
    assert.ok(html, path);
    const escTitle = (PILLARS as any)[path].title.replace(/&/g, '&amp;');
    assert.ok(html.includes(`<title>${escTitle}</title>`), path);
    assert.ok(html.includes(`<link rel="canonical" href="https://jpgconvertertool.com${path}" />`), path);
    assert.ok(html.includes(`hreflang="ru" href="https://jpgconvertertool.com/ru${path}"`), path);
    assert.ok(html.includes(`hreflang="x-default" href="https://jpgconvertertool.com${path}"`), path);
    assert.ok(html.includes(`<meta property="og:url" content="https://jpgconvertertool.com${path}" />`), path);
    assert.ok(html.includes('id="static-pillar-content"'), path);
    assert.ok(!html.includes('id="static-home-content"'), path);
    assert.ok(html.includes('FAQPage'), path);
    const words = html.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
    assert.ok(words > 700, `${path} words=${words}`);
  }
});

test('non-pillar paths pass through as null', () => {
  // Retired routes (Batch 2), standalone slugs, homepage and localized
  // variants (English copy must not prerender under a language prefix).
  for (const path of [
    '/psd-to-jpg', '/raw-to-jpg', '/excel-to-jpg', '/html-to-jpg',
    '/jpf-to-jpg', '/webp-to-jpg', '/jpg-to-pdf', '/', '/fr/heic-to-jpg',
  ]) {
    assert.equal(prerenderPillar(shell, path), null, path);
  }
});

test('pillar copy is unique, not template-swapped', () => {
  const entries = Object.values(PILLARS) as any[];
  for (const key of ['title', 'description', 'h1', 'body']) {
    const values = entries.map((p) => p[key]);
    assert.equal(new Set(values).size, values.length, key);
  }
  for (const p of entries) {
    assert.ok(p.body.split(/\s+/).length > 180, p.slug);
    assert.ok(p.faqs.length >= 3, p.slug);
    // Related-tool links keep every prerendered page in the link graph.
    assert.ok((p.body.match(/href="\//g) || []).length >= 2, p.slug);
  }
});

test('homepage shell carries expanded static substance with real links', () => {
  const section = shell.match(/<section id="static-home-content"[\s\S]*?<\/section>/);
  assert.ok(section, 'static-home-content section present');
  const words = section[0].replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
  assert.ok(words > 650, `homepage static words=${words}`);
  // Previously orphaned routes are now linked from static HTML.
  for (const slug of ['jfif-to-jpg', 'batch-jpg-converter', 'whatsapp-image-to-jpg', 'oip-to-jpg']) {
    assert.ok(section[0].includes(`https://jpgconvertertool.com/${slug}"`), slug);
  }
  // App mount and schema/hreflang stay intact.
  assert.ok(shell.includes('<div id="root"></div>'));
  assert.ok(shell.includes('"@type": "WebApplication"'));
  assert.ok(shell.includes('hreflang="ar" href="https://jpgconvertertool.com/ar/"'));
});
