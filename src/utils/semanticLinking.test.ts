import test from 'node:test';
import assert from 'node:assert/strict';
import { KEYWORD_CLUSTERS } from '../data/seoArchitectureData.ts';
import { ALL_TOOL_PAGES } from '../components/SemanticInternalLinks.tsx';
import { FORMAT_SEO_MAP } from '../data/formatSeoDetails.ts';

// Routes retired 2026-12-28 (Batch 2 tool truth): no reliable
// in-browser decoder exists for PSD, camera RAW, Excel, HTML or
// JPEG 2000/JPF, so they must not reappear in any directory or map.
const RETIRED_ROUTES = ['psd-to-jpg', 'raw-to-jpg', 'excel-to-jpg', 'html-to-jpg', 'jpf-to-jpg'];

test('ALL_TOOL_PAGES covers the live tool pages with zero orphan pages', () => {
  assert.equal(ALL_TOOL_PAGES.length, 26);
  assert.equal(KEYWORD_CLUSTERS.length, 25);

  // Every listed tool is a real route (no links to retired 404s),
  // and no retired route is listed anywhere.
  for (const tool of ALL_TOOL_PAGES) {
    assert.ok(tool.id in FORMAT_SEO_MAP, `Tool ${tool.id} has no route metadata`);
    assert.ok(!RETIRED_ROUTES.includes(tool.id), `Retired route ${tool.id} still listed`);
  }
  for (const cluster of KEYWORD_CLUSTERS) {
    for (const retired of RETIRED_ROUTES) {
      assert.ok(!cluster.proposedUrl.endsWith(`/${retired}`), `Cluster still targets retired ${retired}`);
    }
  }

  // Every tool has non-empty title, anchor text, description, and intent
  for (const tool of ALL_TOOL_PAGES) {
    assert.ok(tool.id, 'Tool must have an ID');
    assert.ok(tool.title, 'Tool must have a title');
    assert.ok(tool.anchorText, 'Tool must have descriptive anchor text');
    assert.ok(tool.description, 'Tool must have a description');
    assert.ok(['images', 'documents', 'optimization'].includes(tool.category));
  }
});

test('Every format page has semantic internal links preventing orphan pages', () => {
  const ids = ALL_TOOL_PAGES.map((t) => t.id);
  // Ensure every cluster ID or slug is represented
  assert.ok(ids.includes('universal'));
  assert.ok(ids.includes('png-to-jpg'));
  assert.ok(ids.includes('heic-to-jpg'));
  assert.ok(ids.includes('heic-to-pdf'));
  assert.ok(ids.includes('png-to-pdf'));
  assert.ok(ids.includes('merge-jpg'));
  assert.ok(ids.includes('video-to-jpg'));
  assert.ok(ids.includes('compress-webp'));
  assert.ok(ids.includes('pdf-to-jpg'));
  assert.ok(ids.includes('tiff-to-pdf'));
  assert.ok(ids.includes('tiff-to-jpg'));
  assert.ok(ids.includes('word-to-jpg'));
  assert.ok(ids.includes('jpg-to-word'));
  assert.ok(ids.includes('jpg-to-text'));
  assert.ok(ids.includes('image-to-text'));
  assert.ok(ids.includes('batch-jpg-converter'));
  assert.ok(ids.includes('passport-photo-to-jpg'));
  assert.ok(ids.includes('compress-jpg'));
});
