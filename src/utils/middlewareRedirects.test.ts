import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalPath, isBlockedBotUserAgent } from '../../functions/_middleware.js';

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

test('search engine and AI crawlers are blocked', () => {
  const bots = [
    'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
    'Mozilla/5.0 (compatible; YandexBot/3.0)',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)',
    'Mozilla/5.0 (compatible; ClaudeBot/1.0; noreply@muse.dev)',
    'CCBot/2.0 (https://commoncrawl.org/faq/)',
    'Mozilla/5.0 (compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)',
    'Mozilla/5.0 (compatible; ChatGPT-User/1.0; +https://openai.com/bot)',
    'meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)',
    'facebookexternalhit/1.1',
    'python-requests/2.32.3',
    'curl/8.5.0',
    '',
    null,
  ];
  for (const ua of bots) assert.equal(isBlockedBotUserAgent(ua), true, ua ?? 'null');
});

test('human browsers are not blocked', () => {
  const humans = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
    'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0',
  ];
  for (const ua of humans) assert.equal(isBlockedBotUserAgent(ua), false, ua);
});
