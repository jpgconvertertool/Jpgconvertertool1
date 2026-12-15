// Real in-browser OCR via Tesseract.js, lazy-loaded from CDN only when
// an OCR route actually processes a file. The image never leaves the
// device; the CDN serves the engine script, worker, WASM core and the
// language traineddata, which the browser then caches.
//
// This replaces the previous mock that returned template text with a
// random document ID instead of reading the image (found 2026-12-15).

const TESSERACT_CDN =
  'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';

// Site language code -> Tesseract traineddata code.
export const OCR_LANGUAGES: Record<string, string> = {
  en: 'eng',
  fr: 'fra',
  de: 'deu',
  es: 'spa',
  it: 'ita',
  nl: 'nld',
  pt: 'por',
  ru: 'rus',
  da: 'dan',
  sv: 'swe',
  nb: 'nor',
  tr: 'tur',
  vi: 'vie',
  th: 'tha',
  ko: 'kor',
  'zh-tw': 'chi_tra',
  uk: 'ukr',
  id: 'ind',
  ja: 'jpn',
  ar: 'ara',
};

export function ocrLanguageFor(siteLang: string): string {
  return OCR_LANGUAGES[siteLang.toLowerCase()] || 'eng';
}

interface TesseractWorker {
  recognize: (
    image: Blob,
  ) => Promise<{ data: { text: string; confidence?: number } }>;
  terminate: () => Promise<void>;
}

interface TesseractGlobal {
  createWorker: (
    lang: string,
    oem?: number,
    options?: { logger?: (m: { status: string; progress: number }) => void },
  ) => Promise<TesseractWorker>;
}

declare global {
  interface Window {
    Tesseract?: TesseractGlobal;
  }
}

let scriptPromise: Promise<TesseractGlobal> | null = null;

function loadTesseract(): Promise<TesseractGlobal> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('OCR is only available in the browser'));
  }
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (!scriptPromise) {
    scriptPromise = new Promise<TesseractGlobal>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = TESSERACT_CDN;
      script.async = true;
      script.onload = () => {
        if (window.Tesseract) {
          resolve(window.Tesseract);
        } else {
          scriptPromise = null;
          reject(new Error('OCR engine loaded without exposing Tesseract'));
        }
      };
      script.onerror = () => {
        scriptPromise = null;
        reject(
          new Error(
            'Could not load the OCR engine. Check your connection and try again.',
          ),
        );
      };
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

// One worker per language, reused across files in a batch. Jobs are
// serialized through a chain so overlapping batches cannot run two
// recognitions on the same worker at once.
const workers = new Map<string, Promise<TesseractWorker>>();
let jobChain: Promise<unknown> = Promise.resolve();

export interface OcrProgress {
  status: string;
  progress: number;
}

export function recognizeText(
  image: Blob,
  siteLang: string,
  onProgress?: (p: OcrProgress) => void,
): Promise<string> {
  const lang = ocrLanguageFor(siteLang);
  const job = async (): Promise<string> => {
    const Tesseract = await loadTesseract();
    if (!workers.has(lang)) {
      workers.set(
        lang,
        Tesseract.createWorker(lang, 1, {
          logger: (m) => onProgress?.({ status: m.status, progress: m.progress }),
        }).catch((err) => {
          workers.delete(lang);
          throw err;
        }),
      );
    }
    const worker = await workers.get(lang)!;
    const { data } = await worker.recognize(image);
    return data.text.trim();
  };
  const result = jobChain.then(job, job);
  // Keep the chain alive after a failed job without swallowing its error.
  jobChain = result.catch(() => undefined);
  return result;
}
