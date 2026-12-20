import { PILLARS, prerenderPillar } from './pillarPrerender.js';

// Cloudflare Pages middleware:
// 0. Block every automated crawler (search engines, AI/LLM bots and
//    other bots) with 403. /robots.txt stays reachable so compliant
//    crawlers can read the Disallow: / rule that applies to them.
// 1. 301 www.jpgconvertertool.com to the apex, on every request.
// 2. 301 every non-canonical URL variant (trailing slash, duplicate
//    slashes, letter case, /en prefix, legacy home aliases and the
//    merged English /image-to-text) to the one canonical form the
//    code, sitemap and hreflang already declare, in a single hop.
// 3. Return a real, branded 404 for genuinely unknown paths instead of
//    letting the SPA fallback answer 200 with the homepage shell.
//
// Why middleware instead of public/404.html? On Cloudflare Pages a
// 404.html can replace the SPA fallback, which would put every valid
// clean-path app route (for example /png-to-jpg and /ru/png-to-jpg)
// at risk. This allowlist passes every known route through untouched
// with context.next() and only intercepts paths that match nothing.
//
// Allowlist sources (keep in sync when routes are added):
// - LANGUAGES: KNOWN_LANGUAGES in src/App.tsx.
// - APP_ROUTES: keys of FORMAT_SEO_MAP in src/data/formatSeoDetails.ts,
//   plus the legacy 'seo'/'formats' views App.tsx special-cases.
// - POLICY_ROUTES: PolicyPageType in src/components/PolicyPages.tsx.
// - STANDALONE_ROUTES: directories under public/<slug>/index.html.
// - STATIC_PATHS: files under public/, plus the built /index.html.
// - /assets/*: Vite's content-hashed build assets (and the existing
//   public/assets/ files), whose exact filenames change per build.

const LANGUAGES = new Set([
  'en', 'fr', 'de', 'es', 'it', 'nl', 'pt', 'ru', 'da', 'sv', 'nb',
  'tr', 'vi', 'th', 'ko', 'zh-tw', 'uk', 'id', 'ja', 'ar',
]);

const APP_ROUTES = new Set([
  'universal',
  'tiff-to-pdf', 'png-to-jpg', 'jpg-to-word', 'word-to-jpg',
  'heic-to-jpg', 'jpeg-to-jpg', 'compress-jpg', 'pdf-to-jpg',
  'video-to-jpg', 'webp-to-jpg', 'psd-to-jpg', 'webp-to-png',
  'jpg-to-text', 'image-to-text', 'bmp-to-jpg', 'gif-to-jpg', 'jpg-to-pdf',
  'jfif-to-jpg', 'tiff-to-jpg', 'passport-photo-to-jpg',
  'batch-jpg-converter', 'whatsapp-image-to-jpg', 'raw-to-jpg',
  'svg-to-jpg', 'avif-to-jpg', 'jpf-to-jpg', 'oip-to-jpg',
  'excel-to-jpg', 'heic-to-pdf', 'png-to-pdf', 'merge-jpg',
  'html-to-jpg', 'compress-webp',
  // Legacy views explicitly handled in src/App.tsx.
  'seo', 'formats',
]);

const POLICY_ROUTES = new Set([
  'about', 'privacy', 'terms', 'contact', 'cookies',
]);

const STANDALONE_ROUTES = new Set([
  'about', 'avif-to-png', 'contact', 'cookies', 'heic-to-png',
  'jpg-to-png', 'jpg-to-webp', 'methodology', 'pdf-to-png',
  'png-converter', 'png-to-webp', 'privacy', 'terms',
  'gif-to-jpg', 'jpg-to-pdf',
  'webp-converter', 'webp-to-gif', 'webp-to-ico', 'webp-to-jpg',
  'webp-to-pdf', 'webp-to-png',
]);

// Any single-segment route the app or a standalone page can serve.
// Language-prefixed variants (/ru/png-to-jpg, /fr/about, ...) use the
// same set, matching how App.tsx parses clean paths.
const PAGE_ROUTES = new Set([
  ...APP_ROUTES,
  ...POLICY_ROUTES,
  ...STANDALONE_ROUTES,
]);

const STATIC_PATHS = new Set([
  '/ads.txt',
  '/apple-touch-icon.png',
  '/favicon-512.png',
  '/favicon.ico',
  '/favicon.svg',
  '/index',
  '/index.html',
  '/llms.txt',
  '/robots.txt',
  '/sitemap.xml',
  // Yandex verification file; the extensionless form is what the
  // .html URL redirects to today, so allow both.
  '/yandex_ca29f8a79dacf28e',
  '/yandex_ca29f8a79dacf28e.html',
]);

function isKnownPath(pathname) {
  return canonicalPath(pathname) !== null;
}

// The one canonical form for each known path, or null when the path is
// not a known route at all (the caller then serves the real 404).
// Convention, matching App.tsx canonicals, sitemap.xml and hreflang:
// - Language homepages take a trailing slash: /ru/
// - English standalone pages take a trailing slash: /webp-to-jpg/
// - App tool routes take no trailing slash: /png-to-jpg, /fr/webp-to-jpg
//   (the same slug can be an English standalone page and a localized
//   app route, so the rule keys on the language prefix, not the slug)
// - English has no /en prefix; the homepage is /
// - /universal, /seo and /formats are legacy aliases of the homepage
// - English /image-to-text merged into /jpg-to-text on 2026-12-15;
//   localized image-to-text pages keep their own language intent
export function canonicalPath(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const path = decoded.toLowerCase();
  if (path === '/') return '/';
  if (STATIC_PATHS.has(path)) return path;
  // Hashed build assets and existing public/assets files are
  // case-sensitive file names; never rewrite them.
  if (decoded.startsWith('/assets/') && decoded.length > '/assets/'.length) {
    return decoded;
  }

  const segments = path.split('/').filter(Boolean);

  const englishPage = (slug) => {
    if (slug === 'universal' || slug === 'seo' || slug === 'formats') return '/';
    if (slug === 'image-to-text') return '/jpg-to-text';
    if (STANDALONE_ROUTES.has(slug)) return `/${slug}/`;
    if (PAGE_ROUTES.has(slug)) return `/${slug}`;
    return null;
  };

  if (segments.length === 1) {
    const [only] = segments;
    if (only === 'en') return '/';
    if (LANGUAGES.has(only)) return `/${only}/`;
    return englishPage(only);
  }
  if (segments.length === 2) {
    const [first, second] = segments;
    if (LANGUAGES.has(first) && PAGE_ROUTES.has(second)) {
      if (first === 'en') return englishPage(second);
      if (second === 'universal' || second === 'seo' || second === 'formats') {
        return `/${first}/`;
      }
      return `/${first}/${second}`;
    }
    // Direct standalone document: /webp-to-jpg/index.html
    if (STANDALONE_ROUTES.has(first) && second === 'index.html') {
      return `/${first}/`;
    }
  }
  return null;
}


// robots.txt is voluntary and some AI scrapers ignore it, so known
// bot user agents are also refused here. The generic bot/crawl/
// spider/scraper terms catch Googlebot, Bingbot, YandexBot,
// GPTBot, ClaudeBot, CCBot, PerplexityBot and most other named
// crawlers; the explicit list covers agents whose user agent does
// not contain one of those words (AI fetchers, link-preview bots
// and common scraping libraries / headless browsers). An empty
// user agent is treated as automated: real browsers always send one.
const BLOCKED_BOT_UA =
  /bot|crawl|spider|scraper|scraping|google-extended|chatgpt-user|claude-user|anthropic-ai|perplexity-user|meta-external|facebookexternalhit|whatsapp\/|skypeuripreview|vkshare|headless|phantomjs|selenium|puppeteer|playwright|scrapy|python-requests|python-urllib|curl\/|wget\/|go-http-client|okhttp|axios\/|node-fetch|libwww|httpclient|cohere-ai/i;

export function isBlockedBotUserAgent(userAgent) {
  if (!userAgent) return true;
  return BLOCKED_BOT_UA.test(userAgent);
}

const NOT_FOUND_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#dc2626">
<title>Page Not Found | JPGConverterTool</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #0f172a; background: #fff; line-height: 1.6; }
  .wrap { max-width: 720px; margin: 0 auto; padding: 48px 20px; }
  .brand { display: inline-flex; align-items: center; gap: 8px; font-size: 18px; font-weight: 800; color: #0f172a; text-decoration: none; min-height: 44px; }
  .brand-mark { display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 8px; background: #dc2626; color: #fff; font-size: 16px; font-weight: 700; }
  .brand span span { color: #dc2626; }
  h1 { font-size: 34px; line-height: 1.2; margin: 28px 0 8px; }
  p { color: #334155; margin: 0 0 20px; }
  .tools { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
  .tools a { display: flex; align-items: center; min-height: 44px; padding: 10px 14px; border: 1px solid #e2e8f0; border-radius: 10px; color: #dc2626; font-weight: 600; text-decoration: none; }
  .tools a:hover { border-color: #dc2626; }
  @media (prefers-color-scheme: dark) {
    body { background: #0a0a0c; color: #e5e5e5; }
    .brand { color: #fafafa; }
    p { color: #d4d4d4; }
    .tools a { border-color: #262626; color: #f87171; background: #111113; }
  }
</style>
</head>
<body>
  <main class="wrap">
    <a class="brand" href="/"><span class="brand-mark" aria-hidden="true">J</span><span>JPGConverter<span>Tool</span></span></a>
    <h1>Page not found</h1>
    <p>That page does not exist, or it may have moved. Try one of the main converters instead — they all run free in your browser, with no uploads and no sign-up.</p>
    <ul class="tools">
      <li><a href="/">JPG Converter (home)</a></li>
      <li><a href="/png-to-jpg">PNG to JPG</a></li>
      <li><a href="/heic-to-jpg">HEIC to JPG</a></li>
      <li><a href="/webp-to-jpg/">WebP to JPG</a></li>
      <li><a href="/compress-jpg">Compress JPG</a></li>
      <li><a href="/png-converter/">PNG Converter</a></li>
      <li><a href="/webp-converter/">WebP Converter</a></li>
    </ul>
  </main>
</body>
</html>
`;

export async function onRequest(context) {
  const url = new URL(context.request.url);
  // Block all bots from every path except /robots.txt itself, which
  // compliant crawlers must be able to read to see Disallow: /.
  if (
    url.pathname.toLowerCase() !== '/robots.txt' &&
    isBlockedBotUserAgent(context.request.headers.get('user-agent'))
  ) {
    return new Response(
      'Automated crawling is not permitted on this site. See /robots.txt\n',
      {
        status: 403,
        headers: {
          'Content-Type': 'text/plain; charset=UTF-8',
          'Cache-Control': 'no-store',
          'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet, noimageindex',
          'Strict-Transport-Security': 'max-age=31536000',
          'X-Content-Type-Options': 'nosniff',
          'X-Frame-Options': 'SAMEORIGIN',
          'Referrer-Policy': 'strict-origin-when-cross-origin',
        },
      },
    );
  }
  const canonical = canonicalPath(url.pathname);
  if (canonical !== null) {
    // One hop for www plus slash/case/alias normalization together,
    // preserving the query string.
    if (url.hostname === 'www.jpgconvertertool.com' || canonical !== url.pathname) {
      url.hostname = 'jpgconvertertool.com';
      url.pathname = canonical;
      return Response.redirect(url.toString(), 301);
    }
    // English pillar pages get edge-prerendered title/meta/canonical/
    // hreflang/schema and unique static substance (see
    // pillarPrerender.js); everything else passes through untouched.
    if (PILLARS[url.pathname]) {
      const response = await context.next();
      const type = response.headers.get('content-type') || '';
      if (!type.includes('text/html')) return response;
      const html = await response.text();
      const rendered = prerenderPillar(html, url.pathname);
      if (!rendered) return new Response(html, response);
      const headers = new Headers(response.headers);
      headers.delete('content-length');
      return new Response(rendered, { status: response.status, headers });
    }
    return context.next();
  }
  if (url.hostname === 'www.jpgconvertertool.com') {
    url.hostname = 'jpgconvertertool.com';
    return Response.redirect(url.toString(), 301);
  }
  // Function-generated responses do not get public/_headers applied,
  // so set the same security headers explicitly here.
  return new Response(NOT_FOUND_HTML, {
    status: 404,
    headers: {
      'Content-Type': 'text/html; charset=UTF-8',
      'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet, noimageindex',
      'Cache-Control': 'public, max-age=0, must-revalidate',
      'Strict-Transport-Security': 'max-age=31536000',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'SAMEORIGIN',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy':
        'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
    },
  });
}
