import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PILLARS, prerenderPillar } from '../../functions/pillarPrerender.js';

const shell = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');

test('each pillar gets own title, canonical, hreflang and substance', () => {
  for (const path of Object.keys(PILLARS)) {
    const html = prerenderPillar(shell, path);
    assert.ok(html, path);
    assert.ok(html.includes(`<link rel="canonical" href="https://jpgconvertertool.com${path}" />`), path);
    assert.ok(html.includes(`hreflang="ru" href="https://jpgconvertertool.com/ru${path}"`), path);
    assert.ok(html.includes('id="static-pillar-content"'), path);
    assert.ok(!html.includes('id="static-home-content"'), path);
    assert.ok(html.includes('"@type":"FAQPage"') || html.includes('"@type": "FAQPage"') || html.includes('FAQPage'), path);
    const words = html.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
    assert.ok(words > 700, `${path} words=${words}`);
  }
});

test('non-pillar paths pass through as null', () => {
  assert.equal(prerenderPillar(shell, '/heic-to-jpg'), null);
  assert.equal(prerenderPillar(shell, '/'), null);
});

test('pillar copy is unique, not template-swapped', () => {
  const bodies = Object.values(PILLARS).map((p: any) => p.body);
  assert.equal(new Set(bodies).size, bodies.length);
  for (const body of bodies) assert.ok(body.split(/\s+/).length > 180);
});
