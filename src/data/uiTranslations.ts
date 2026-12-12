import { useEffect, useState } from 'react';
import { UI_EN } from './ui/en.ts';
import { PATTERNS } from './ui/patterns.ts';

/**
 * UI chrome translations. English ships in the main bundle; every other
 * language is a lazily-loaded chunk (src/data/ui/<lang>.ts) so the initial
 * bundle does not grow by 19 languages. Heading/label patterns are small
 * and synchronous (src/data/ui/patterns.ts) so document title/meta and the
 * H1 can localize immediately.
 */
export type UiFn = (key: string, vars?: Record<string, string | number>) => string;

const cache: Record<string, Record<string, string>> = { en: UI_EN };
const loaders: Record<string, () => Promise<{ default: Record<string, string> }>> = {
  fr: () => import('./ui/fr.ts'),
  de: () => import('./ui/de.ts'),
  es: () => import('./ui/es.ts'),
  it: () => import('./ui/it.ts'),
  nl: () => import('./ui/nl.ts'),
  pt: () => import('./ui/pt.ts'),
  ru: () => import('./ui/ru.ts'),
  da: () => import('./ui/da.ts'),
  sv: () => import('./ui/sv.ts'),
  nb: () => import('./ui/nb.ts'),
  tr: () => import('./ui/tr.ts'),
  vi: () => import('./ui/vi.ts'),
  th: () => import('./ui/th.ts'),
  ko: () => import('./ui/ko.ts'),
  'zh-tw': () => import('./ui/zh-tw.ts'),
  uk: () => import('./ui/uk.ts'),
  id: () => import('./ui/id.ts'),
  ja: () => import('./ui/ja.ts'),
  ar: () => import('./ui/ar.ts'),
};

function fill(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

export function makeUi(dict: Record<string, string>): UiFn {
  return (key, vars) => fill(dict[key] ?? UI_EN[key] ?? key, vars);
}

/** Synchronous UI fn using patterns + English fallback (title/meta, H1). */
export function patternUi(lang: string): UiFn {
  const dict = PATTERNS[lang] || {};
  return (key, vars) => fill(dict[key] ?? UI_EN[key] ?? key, vars);
}

export function useUi(lang: string): UiFn {
  const [dict, setDict] = useState<Record<string, string>>(() => cache[lang] || UI_EN);
  useEffect(() => {
    if (cache[lang]) {
      setDict(cache[lang]);
      return;
    }
    let alive = true;
    const load = loaders[lang];
    if (!load) {
      setDict(UI_EN);
      return;
    }
    load()
      .then((mod) => {
        cache[lang] = mod.default;
        if (alive) setDict(mod.default);
      })
      .catch(() => {
        if (alive) setDict(UI_EN);
      });
    return () => {
      alive = false;
    };
  }, [lang]);
  return makeUi(dict);
}

/** Source/target format names per tool id (format names stay untranslated). */
const TOOL_FORMATS: Record<string, [string, string]> = {
  'png-to-jpg': ['PNG', 'JPG'],
  'webp-to-jpg': ['WebP', 'JPG'],
  'webp-to-png': ['WebP', 'PNG'],
  'heic-to-jpg': ['HEIC', 'JPG'],
  'heic-to-pdf': ['HEIC', 'PDF'],
  'avif-to-jpg': ['AVIF', 'JPG'],
  'gif-to-jpg': ['GIF', 'JPG'],
  'bmp-to-jpg': ['BMP', 'JPG'],
  'raw-to-jpg': ['RAW', 'JPG'],
  'psd-to-jpg': ['PSD', 'JPG'],
  'svg-to-jpg': ['SVG', 'JPG'],
  'jfif-to-jpg': ['JFIF', 'JPG'],
  'jpf-to-jpg': ['JPF', 'JPG'],
  'oip-to-jpg': ['OIP', 'JPG'],
  'tiff-to-jpg': ['TIFF', 'JPG'],
  'tiff-to-pdf': ['TIFF', 'PDF'],
  'png-to-pdf': ['PNG', 'PDF'],
  'word-to-jpg': ['Word', 'JPG'],
  'html-to-jpg': ['HTML', 'JPG'],
  'jpeg-to-jpg': ['JPEG', 'JPG'],
  'png-to-webp': ['PNG', 'WebP'],
  'jpg-to-webp': ['JPG', 'WebP'],
};

const SPECIAL_HEADING: Record<string, string> = {
  'jpeg-to-jpg': 'jpegHeading',
  'passport-photo-to-jpg': 'passportHeading',
  'batch-jpg-converter': 'batchHeading',
  'merge-jpg': 'mergeHeading',
  'jpg-to-word': 'jpgWordHeading',
  'jpg-to-text': 'jpgTextHeading',
  'image-to-text': 'imageTextHeading',
  'pdf-to-jpg': 'pdfJpgHeading',
  'video-to-jpg': 'videoHeading',
  'whatsapp-image-to-jpg': 'whatsappHeading',
  'excel-to-jpg': 'excelHeading',
};

const SPECIAL_SUBTITLE: Record<string, string> = {
  'jpeg-to-jpg': 'jpegSubtitle',
  'passport-photo-to-jpg': 'passportSubtitle',
  'batch-jpg-converter': 'batchSubtitle',
  'merge-jpg': 'mergeSubtitle',
  'jpg-to-word': 'jpgWordSubtitle',
  'jpg-to-text': 'ocrSubtitle',
  'image-to-text': 'ocrSubtitle',
  'pdf-to-jpg': 'pdfJpgSubtitle',
  'video-to-jpg': 'videoSubtitle',
};

/** Localized H1 for a tool; English keeps the exact SEO H1. */
export function localizedToolHeading(lang: string, toolId: string, fallbackH1: string): string {
  if (lang === 'en') return fallbackH1;
  const u = patternUi(lang);
  if (toolId === 'compress-jpg') return u('patCompressHeading', { fmt: 'JPG' });
  if (toolId === 'compress-webp') return u('patCompressHeading', { fmt: 'WebP' });
  if (SPECIAL_HEADING[toolId]) return u(SPECIAL_HEADING[toolId]);
  const f = TOOL_FORMATS[toolId];
  if (f) return u('patConvert', { src: f[0], dst: f[1] });
  return fallbackH1;
}

/** Localized subtitle under the H1; English keeps the exact current text. */
export function localizedToolSubtitle(lang: string, toolId: string, fallback: string): string {
  if (lang === 'en') return fallback;
  const u = patternUi(lang);
  if (toolId === 'compress-jpg') return u('patCompressSubtitle', { fmt: 'JPG' });
  if (toolId === 'compress-webp') return u('patCompressSubtitle', { fmt: 'WebP' });
  if (SPECIAL_SUBTITLE[toolId]) return u(SPECIAL_SUBTITLE[toolId]);
  const f = TOOL_FORMATS[toolId];
  if (f) return u('patSubtitle', { src: f[0], dst: f[1] });
  return fallback;
}

/** Localized short tool label (menus, pills, footer, related tools). */
export function localizedToolLabel(lang: string, toolId: string, fallback: string): string {
  if (lang === 'en') return fallback;
  const u = patternUi(lang);
  switch (toolId) {
    case 'png-converter':
      return `PNG ${u('converterWord')}`;
    case 'webp-converter':
      return `WebP ${u('converterWord')}`;
    case 'universal':
      return u('universalLabel');
    case 'merge-jpg':
      return u('mergeLabel');
    case 'batch-jpg-converter':
      return u('batchLabel');
    case 'compress-jpg':
      return u('patCompressLabel', { fmt: 'JPG' });
    case 'compress-webp':
      return u('patCompressLabel', { fmt: 'WebP' });
    case 'passport-photo-to-jpg':
      return u('passportPhoto');
    case 'jpg-to-word':
      return u('patLabelTo', { src: 'JPG', dst: 'Word' });
    case 'jpg-to-text':
      return `${u('patLabelTo', { src: 'JPG', dst: u('textWord') })} OCR`;
    case 'image-to-text':
      return u('patLabelTo', { src: u('imageWord'), dst: u('textWord') });
    case 'video-to-jpg':
      return u('patLabelTo', { src: 'Video', dst: 'JPG' });
    case 'whatsapp-image-to-jpg':
      return u('patLabelTo', { src: 'WhatsApp', dst: 'JPG' });
    case 'excel-to-jpg':
      return u('patLabelTo', { src: 'Excel', dst: 'JPG' });
    case 'pdf-to-jpg':
      return u('patLabelTo', { src: 'PDF', dst: 'JPG' });
    default: {
      const f = TOOL_FORMATS[toolId];
      return f ? u('patLabelTo', { src: f[0], dst: f[1] }) : fallback;
    }
  }
}
