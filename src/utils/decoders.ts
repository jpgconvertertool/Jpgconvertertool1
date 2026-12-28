// Real in-browser decoders for formats browsers cannot read with a
// plain <img> element: HEIC/HEIF, PDF, TIFF, and video frames.
//
// HEIC, PDF and TIFF decoding libraries are lazy-loaded from CDN only
// when a file of that type is actually converted (same pattern as the
// Tesseract OCR loader in ocr.ts, and the same library versions the
// standalone /heic-to-png/ and /pdf-to-png/ pages already use). The
// user's file never leaves the device; the CDN only serves the
// decoder script, which the browser then caches.
//
// Formats with no reliable lightweight in-browser decoder (Photoshop
// PSD, camera RAW, Excel/HTML documents, JPEG 2000/JPF) are not
// claimed anywhere: those tool routes were retired instead of faked.

import { clampVideoFrameTime } from './imageConverter.ts';

const HEIC2ANY_CDN =
  'https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js';
const PDFJS_CDN =
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
const PDFJS_WORKER_CDN =
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
// UTIF.js (Photopea's TIFF decoder): decode() lists the pages (IFDs),
// decodeImage() + toRGBA8() rasterize each page.
const UTIF_CDN = 'https://cdn.jsdelivr.net/npm/utif@3.1.0/UTIF.js';

export type InputKind = 'image' | 'heic' | 'pdf' | 'tiff' | 'video' | 'docx' | 'unknown';

/**
 * Classifies an incoming file so the converter picks a decoder that
 * can actually read it. Extension wins for container formats browsers
 * mislabel (HEIC/TIFF often arrive with an empty MIME type); the
 * magic-byte format from detectRealFileType is a fallback.
 */
export function inputKindForFile(
  name: string,
  mimeType?: string,
  detectedFormat?: string
): InputKind {
  const ext = name.includes('.') ? name.split('.').pop()!.toLowerCase() : '';
  const mime = (mimeType || '').toLowerCase();
  if (ext === 'heic' || ext === 'heif' || mime === 'image/heic' || mime === 'image/heif' || detectedFormat === 'heic') {
    return 'heic';
  }
  if (ext === 'pdf' || mime === 'application/pdf' || detectedFormat === 'pdf') return 'pdf';
  if (ext === 'tiff' || ext === 'tif' || mime === 'image/tiff' || detectedFormat === 'tiff') {
    return 'tiff';
  }
  if (
    ext === 'docx' ||
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return 'docx';
  }
  if (
    mime.startsWith('video/') ||
    ['mp4', 'webm', 'mov', 'm4v', 'ogv'].includes(ext)
  ) {
    return 'video';
  }
  if (
    mime.startsWith('image/') ||
    ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'avif', 'svg', 'jfif', 'oip'].includes(ext)
  ) {
    return 'image';
  }
  return 'unknown';
}

// --- Lazy CDN script loading (one in-flight load per library) ---

const scriptPromises = new Map<string, Promise<void>>();

function loadScriptOnce(src: string, isReady: () => boolean, label: string): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error(`${label} is only available in the browser`));
  }
  if (isReady()) return Promise.resolve();
  let pending = scriptPromises.get(src);
  if (!pending) {
    pending = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = () => {
        if (isReady()) {
          resolve();
        } else {
          scriptPromises.delete(src);
          reject(new Error(`${label} loaded without exposing its decoder`));
        }
      };
      script.onerror = () => {
        scriptPromises.delete(src);
        reject(
          new Error(
            `Could not load the ${label}. Check your connection and try again.`
          )
        );
      };
      document.head.appendChild(script);
    });
    scriptPromises.set(src, pending);
  }
  return pending;
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Canvas encoding failed'))),
      type,
      quality
    );
  });
}

// --- HEIC / HEIF via heic2any ---

type Heic2AnyFn = (options: {
  blob: Blob;
  toType: string;
  quality?: number;
}) => Promise<Blob | Blob[]>;

declare global {
  interface Window {
    heic2any?: Heic2AnyFn;
    pdfjsLib?: PdfJsLib;
    UTIF?: UtifLib;
  }
}

/**
 * Decodes a HEIC/HEIF photo to PNG blob(s) (one per image in the
 * container). PNG is the lossless intermediate; the caller re-encodes
 * to the route's real output format (JPG, PDF, ...).
 */
export async function decodeHeicToPngBlobs(blob: Blob): Promise<Blob[]> {
  await loadScriptOnce(HEIC2ANY_CDN, () => typeof window.heic2any === 'function', 'HEIC decoder');
  let result: Blob | Blob[];
  try {
    result = await window.heic2any!({ blob, toType: 'image/png' });
  } catch {
    throw new Error('Could not decode this HEIC photo. It may be corrupted or use an unsupported HEIF variant.');
  }
  const blobs = (Array.isArray(result) ? result : [result]).filter(Boolean);
  if (blobs.length === 0) {
    throw new Error('Could not decode this HEIC photo.');
  }
  return blobs;
}

// --- PDF via PDF.js ---

interface PdfJsPage {
  getViewport: (options: { scale: number }) => { width: number; height: number };
  render: (options: {
    canvasContext: CanvasRenderingContext2D;
    viewport: { width: number; height: number };
  }) => { promise: Promise<void> };
}

interface PdfJsDocument {
  numPages: number;
  getPage: (pageNumber: number) => Promise<PdfJsPage>;
  destroy: () => Promise<void>;
}

interface PdfJsLib {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument: (options: { data: ArrayBuffer }) => { promise: Promise<PdfJsDocument> };
}

/**
 * Renders every PDF page to a PNG blob at the requested DPI
 * (150 or 300 in the UI; scale = dpi / 72, matching /pdf-to-png/).
 */
export async function renderPdfPagesToPngBlobs(blob: Blob, dpi: number): Promise<Blob[]> {
  await loadScriptOnce(PDFJS_CDN, () => Boolean(window.pdfjsLib), 'PDF renderer');
  const pdfjsLib = window.pdfjsLib!;
  pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_CDN;
  const scale = Math.max(36, dpi || 150) / 72;
  let pdf: PdfJsDocument;
  try {
    const buffer = await blob.arrayBuffer();
    pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
  } catch (err) {
    if (err && typeof err === 'object' && (err as { name?: string }).name === 'PasswordException') {
      throw new Error('Password-protected PDFs cannot be opened. Remove the password and try again.');
    }
    throw new Error('Could not read this PDF file. It may be corrupted.');
  }
  try {
    const pages: Blob[] = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not access canvas context');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport }).promise;
      pages.push(await canvasToBlob(canvas, 'image/png'));
    }
    if (pages.length === 0) throw new Error('This PDF has no pages to convert.');
    return pages;
  } finally {
    await pdf.destroy().catch(() => undefined);
  }
}

// --- TIFF via UTIF.js ---

interface UtifIfd {
  // Set by UTIF.decodeImage(); before that, dimensions live in the
  // TIFF tags t256 (width) and t257 (height).
  width?: number;
  height?: number;
  [key: string]: unknown;
}

interface UtifLib {
  decode: (buffer: ArrayBuffer) => UtifIfd[];
  decodeImage: (buffer: ArrayBuffer, ifd: UtifIfd) => void;
  toRGBA8: (ifd: UtifIfd) => Uint8Array;
}

/**
 * Decodes every page of a TIFF file to a PNG blob. UTIF handles the
 * common scanner encodings (uncompressed, LZW, PackBits, Deflate);
 * exotic variants surface as an honest error instead of a blank image.
 */
export async function decodeTiffToPngBlobs(blob: Blob): Promise<Blob[]> {
  await loadScriptOnce(UTIF_CDN, () => Boolean(window.UTIF), 'TIFF decoder');
  const UTIF = window.UTIF!;
  const buffer = await blob.arrayBuffer();
  let ifds: UtifIfd[];
  try {
    ifds = UTIF.decode(buffer).filter((ifd) => Array.isArray(ifd.t256) && Array.isArray(ifd.t257));
  } catch {
    throw new Error('Could not decode this TIFF file. It may be corrupted or use an unsupported compression.');
  }
  if (ifds.length === 0) {
    throw new Error('Could not decode this TIFF file: no image pages found.');
  }
  const pages: Blob[] = [];
  for (const ifd of ifds) {
    try {
      UTIF.decodeImage(buffer, ifd);
      if (!ifd.width || !ifd.height) continue;
      const rgba = UTIF.toRGBA8(ifd);
      const canvas = document.createElement('canvas');
      canvas.width = ifd.width;
      canvas.height = ifd.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not access canvas context');
      const imageData = new ImageData(
        new Uint8ClampedArray(rgba),
        ifd.width,
        ifd.height
      );
      ctx.putImageData(imageData, 0, 0);
      pages.push(await canvasToBlob(canvas, 'image/png'));
    } catch (err) {
      if (err instanceof Error && err.message.includes('canvas')) throw err;
      throw new Error('Could not decode this TIFF file. It may use an unsupported compression (for example JPEG-in-TIFF).');
    }
  }
  if (pages.length === 0) {
    throw new Error('Could not decode this TIFF file: no image pages found.');
  }
  return pages;
}

// --- Video frame extraction via <video> + canvas ---

export interface VideoInfo {
  duration: number;
  width: number;
  height: number;
}

export interface VideoFrame extends VideoInfo {
  /** PNG intermediate of the captured frame at native resolution. */
  blob: Blob;
  /** The timestamp actually captured, after clamping to the duration. */
  timeSec: number;
}

const VIDEO_TIMEOUT_MS = 20000;

function waitForEvent(
  target: HTMLVideoElement,
  events: string[],
  timeoutMs: number,
  errorMessage: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(errorMessage));
    }, timeoutMs);
    const cleanup = () => {
      clearTimeout(timer);
      events.forEach((e) => target.removeEventListener(e, onEvent));
      target.removeEventListener('error', onError);
    };
    const onEvent = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error(errorMessage));
    };
    events.forEach((e) => target.addEventListener(e, onEvent));
    target.addEventListener('error', onError);
  });
}

async function loadVideoElement(file: Blob): Promise<{ video: HTMLVideoElement; url: string }> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = url;
  try {
    await waitForEvent(
      video,
      ['loadedmetadata'],
      VIDEO_TIMEOUT_MS,
      'Could not read this video. Your browser may not support its codec (MP4/H.264 and WebM work best).'
    );
    // Some WebM files report Infinity until the browser scans to the
    // end; seeking far forward forces it to learn the real duration.
    if (!Number.isFinite(video.duration)) {
      video.currentTime = Number.MAX_SAFE_INTEGER;
      await waitForEvent(video, ['durationchange', 'seeked', 'timeupdate'], VIDEO_TIMEOUT_MS, 'Could not read this video duration.');
      video.currentTime = 0;
      await waitForEvent(video, ['seeked'], VIDEO_TIMEOUT_MS, 'Could not read this video.');
    }
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
  return { video, url };
}

/**
 * Extracts the real frame at `timeSec` (clamped inside the video) by
 * seeking a muted <video> element and drawing it to canvas at native
 * resolution. Returns a PNG intermediate for the normal encode path.
 */
export async function extractVideoFrame(file: Blob, timeSec: number): Promise<VideoFrame> {
  const { video, url } = await loadVideoElement(file);
  try {
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    const target = clampVideoFrameTime(timeSec, duration);
    if (Math.abs(video.currentTime - target) > 0.01 || video.readyState < 2) {
      const seeked = waitForEvent(video, ['seeked'], VIDEO_TIMEOUT_MS, 'Could not seek to that timestamp in the video.');
      video.currentTime = target;
      await seeked;
    }
    if (video.readyState < 2) {
      await waitForEvent(video, ['loadeddata', 'canplay'], VIDEO_TIMEOUT_MS, 'Could not load a frame from this video.');
    }
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!width || !height) {
      throw new Error('Could not read a frame from this video.');
    }
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not access canvas context');
    ctx.drawImage(video, 0, 0, width, height);
    const blob = await canvasToBlob(canvas, 'image/png');
    return { blob, width, height, duration, timeSec: target };
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}
