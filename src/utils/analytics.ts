export type AnalyticsEventName =
  | 'file_added'
  | 'conversion_completed'
  | 'download_completed'
  | 'page_view';

export type AnalyticsParams = Record<string, string | number | boolean | undefined>;

type GtagFunction = (...args: unknown[]) => void;

declare global {
  interface Window {
    gtag?: GtagFunction;
    dataLayer?: unknown[];
  }
}

const FILE_TYPE_ALIASES: Record<string, string> = {
  jpeg: 'jpg',
  'svg+xml': 'svg',
  'x-icon': 'ico',
  'vnd.microsoft.icon': 'ico',
  'vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  msword: 'doc',
  plain: 'txt',
  quicktime: 'mov',
  'x-msvideo': 'avi',
  'x-matroska': 'mkv',
};

function sanitizeFileType(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .slice(0, 24);
}

/**
 * Return a compact, non-identifying file type for analytics. This deliberately
 * derives only the MIME subtype or filename extension; the filename itself is
 * never returned or sent.
 */
export function getAnalyticsFileType(file: {
  name?: string;
  type?: string;
  originalType?: string;
}): string {
  const mimeType = (file.originalType || file.type || '').trim().toLowerCase();
  const mimeSubtype = mimeType.includes('/') ? mimeType.split('/').pop() || '' : '';
  const extension = file.name?.includes('.')
    ? file.name.split('.').pop() || ''
    : '';
  const rawType = mimeSubtype || extension;
  const aliasedType = FILE_TYPE_ALIASES[rawType] || rawType.replace(/\+.*$/, '');
  return sanitizeFileType(aliasedType) || 'unknown';
}

export function getAnalyticsFileTypes(
  files: ReadonlyArray<{ name?: string; type?: string; originalType?: string }>
): string {
  const types: string[] = [];
  for (const file of files) {
    const type = getAnalyticsFileType(file);
    if (!types.includes(type)) types.push(type);
  }
  return types.length > 0 ? types.join(',') : 'unknown';
}

/**
 * Fire a GA4 event when gtag is available. Analytics must never interfere
 * with conversion or download flows, so missing/blocked gtag and any gtag
 * exception are treated as a no-op.
 */
export function trackAnalyticsEvent(
  eventName: AnalyticsEventName,
  params: AnalyticsParams = {}
): void {
  try {
    if (typeof window === 'undefined' || typeof window.gtag !== 'function') return;
    window.gtag('event', eventName, params);
  } catch {
    // Intentionally ignored: analytics is best-effort only.
  }
}

export function trackPageView(params: {
  page_location: string;
  page_path: string;
  page_title: string;
}): void {
  trackAnalyticsEvent('page_view', params);
}
