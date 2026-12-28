import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  UploadCloud,
  Download,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Video,
  FileArchive,
  RefreshCw,
  FolderOpen,
  ShieldCheck,
  Lock,
  Search,
  Sparkles,
  ArrowRight,
  Filter,
  FileText,
  Copy,
  Check,
  FileCode,
  Layers,
  ChevronDown
} from 'lucide-react';
import {
  centerCropRect,
  formatBytes,
  getOutputFilename,
  detectRealFileType,
  isLossyOutputFormat,
  mergeSideBySideLayout,
  outputFormatForRoute,
  outputMimeType,
  resolveOutputDimensions,
} from '../utils/imageConverter.ts';
import {
  decodeHeicToPngBlobs,
  decodeTiffToPngBlobs,
  extractVideoFrame,
  inputKindForFile,
  renderPdfPagesToPngBlobs,
} from '../utils/decoders.ts';
import { TRANSLATIONS } from '../data/translations.ts';
import { useUi, localizedToolHeading, localizedToolSubtitle, localizedToolLabel } from '../data/uiTranslations.ts';
import { getFormatSeoMetadata } from '../data/formatSeoDetails.ts';
import { SemanticInternalLinks } from './SemanticInternalLinks.tsx';
import { PerformanceTips } from './PerformanceTips.tsx';
import { MATRIX_ROUTES, getMatrixRoute } from '../data/matrixRoutesData.ts';
import { createDocxFromText } from '../utils/docxExporter.ts';
import { buildPdfBlob, isPdfOutputFormat, type PdfPageImage } from '../utils/pdfBuilder.ts';
import { recognizeText } from '../utils/ocr.ts';
import { renderDocxToJpgBlobs } from '../utils/docxToJpg.ts';
import { ConversionProgressBar } from './ConversionProgressBar.tsx';
import { calculateBatchProgress, estimateTimeRemainingMs } from '../utils/conversionProgress.ts';
import {
  getAnalyticsFileType,
  getAnalyticsFileTypes,
  trackAnalyticsEvent,
} from '../utils/analytics.ts';

interface ConvertedFileItem {
  id: string;
  name: string;
  originalSize: number;
  originalType: string;
  convertedBlob: Blob | null;
  convertedUrl: string | null;
  convertedSize: number;
  previewUrl: string;
  status: 'pending' | 'processing' | 'done' | 'error';
  errorMessage?: string;
  targetKBApplied?: number;
  extractedText?: string;
  pdfPage?: PdfPageImage;
  originalBlob?: Blob;
}

interface ConverterToolProps {
  activeFormat: string;
  setActiveFormat: (format: string) => void;
  currentLang?: string;
}

export const ConverterTool: React.FC<ConverterToolProps> = ({
  activeFormat,
  setActiveFormat,
  currentLang = 'en',
}) => {
  const t = TRANSLATIONS[currentLang] || TRANSLATIONS.en;
  const u = useUi(currentLang);
  const isRtl = t.isRtl;
  const seoDetails = getFormatSeoMetadata(activeFormat);
  const currentRouteMeta = getMatrixRoute(activeFormat);

  const [files, setFiles] = useState<ConvertedFileItem[]>([]);
  const [quality, setQuality] = useState<number>(85);
  const [customWidth, setCustomWidth] = useState<number | ''>('');
  const [customHeight, setCustomHeight] = useState<number | ''>('');
  const [customKbInput, setCustomKbInput] = useState<string>('');
  const [stripExif, setStripExif] = useState<boolean>(true);
  const [targetKb, setTargetKb] = useState<number | null>(null);
  const [pngBgColor, setPngBgColor] = useState<string>('#FFFFFF');
  const [pdfDpi, setPdfDpi] = useState<number>(150);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [activeProcessingFileName, setActiveProcessingFileName] = useState<string | undefined>(undefined);
  const [batchStartTime, setBatchStartTime] = useState<number | null>(null);
  const [videoFrameTime, setVideoFrameTime] = useState<number>(0);
  // Real duration of the loaded video, read from its metadata; 0 until
  // a video is added (the slider stays disabled before that).
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const [videoSource, setVideoSource] = useState<{ file: File; name: string } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [intentSearchQuery, setIntentSearchQuery] = useState<string>('');
  const [isMatrixMenuOpen, setIsMatrixMenuOpen] = useState<boolean>(false);
  const [copiedOcrId, setCopiedOcrId] = useState<string | null>(null);
  const [ocrProgress, setOcrProgress] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const matrixDropdownRef = useRef<HTMLDivElement>(null);

  const batchMetrics = useMemo(() => calculateBatchProgress(files), [files]);
  const timeRemainingMs = useMemo(() => {
    if (!batchStartTime || !isProcessing) return null;
    const elapsed = Date.now() - batchStartTime;
    return estimateTimeRemainingMs(
      batchMetrics.completed + batchMetrics.errors,
      batchMetrics.total,
      elapsed
    );
  }, [batchStartTime, isProcessing, batchMetrics]);

  useEffect(() => {
    if (activeFormat === 'jpeg-to-jpg' && !targetKb) {
      setTargetKb(50);
    } else if (activeFormat === 'compress-jpg' && !targetKb) {
      setTargetKb(100);
    } else if (activeFormat === 'compress-webp' && !targetKb) {
      setTargetKb(50);
    } else if (activeFormat === 'passport-photo-to-jpg') {
      setCustomWidth(600);
      setCustomHeight(600);
    } else if (activeFormat === 'universal') {
      setTargetKb(null);
    }
  }, [activeFormat]);

  // Click outside listener for matrix dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (matrixDropdownRef.current && !matrixDropdownRef.current.contains(e.target as Node)) {
        setIsMatrixMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Encodes a decoded image source to the route's real output format:
  // JPG for most routes, PNG for webp-to-png, WebP for compress-webp,
  // and a PDF document (JPEG embedded) for *-to-pdf routes. The
  // filename extension always matches these bytes.
  const processImageToOutput = async (
    img: HTMLImageElement,
    _originalName: string,
    targetKbLimit?: number | null,
    originalBlob?: Blob
  ): Promise<{ blob: Blob; size: number; text?: string; pdfPage?: PdfPageImage }> => {
    const outputFormat = outputFormatForRoute(activeFormat);
    const canvas = document.createElement('canvas');
    const origW = img.naturalWidth || img.width;
    const origH = img.naturalHeight || img.height;

    // Exact photo size: when both width and height are set (passport
    // preset 600x600), the output is exactly that size, center-cropped
    // instead of aspect-fitted, so portals see the promised pixels.
    const dims = resolveOutputDimensions(origW, origH, customWidth, customHeight);
    canvas.width = dims.width;
    canvas.height = dims.height;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Could not access canvas context');

    // JPG (and the JPEG inside a PDF) has no transparency, so fill the
    // background first. PNG/WebP output keeps the alpha channel.
    if (outputFormat === 'jpg' || outputFormat === 'pdf') {
      ctx.fillStyle = pngBgColor || '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (dims.exact) {
      const crop = centerCropRect(origW, origH, dims.width, dims.height);
      ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, dims.width, dims.height);
    } else {
      ctx.drawImage(img, 0, 0, dims.width, dims.height);
    }

    const encodeMime = outputFormat === 'pdf' ? 'image/jpeg' : outputMimeType(outputFormat);
    const encodeCanvas = (q?: number) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), encodeMime, q));

    const effectiveTargetKB = targetKbLimit !== undefined ? targetKbLimit : targetKb;

    let outputBlob: Blob | null = null;
    let outputSize = 0;

    // Target-KB search only makes sense for lossy output (JPG/WebP);
    // PNG is lossless, so a KB cap cannot be honored by quality alone.
    if (effectiveTargetKB && effectiveTargetKB > 0 && isLossyOutputFormat(outputFormat)) {
      let minQ = 0.05;
      let maxQ = 0.98;
      let bestBlob: Blob | null = null;
      let bestSize = Infinity;

      for (let attempt = 0; attempt < 6; attempt++) {
        const testQ = (minQ + maxQ) / 2;
        const b = await encodeCanvas(testQ);

        if (!b) break;
        const sizeKB = b.size / 1024;

        if (sizeKB <= effectiveTargetKB) {
          bestBlob = b;
          bestSize = b.size;
          minQ = testQ;
        } else {
          maxQ = testQ;
        }
      }

      if (bestBlob) {
        outputBlob = bestBlob;
        outputSize = bestSize;
      }
    }

    if (!outputBlob) {
      const qFactor = Math.max(0.1, Math.min(1.0, quality / 100));
      outputBlob = await encodeCanvas(isLossyOutputFormat(outputFormat) ? qFactor : undefined);
      if (!outputBlob) throw new Error('Canvas conversion failed');
      outputSize = outputBlob.size;
    }

    // Real in-browser OCR for OCR routes (jpg-to-text, image-to-text,
    // jpg-to-word). Runs Tesseract.js on the original image, upscaled
    // when small, in the current site language. The image stays on the
    // device; only the OCR engine and language data load from CDN.
    let extractedText: string | undefined = undefined;
    if (currentRouteMeta.isOcrRoute) {
      let ocrBlob: Blob = originalBlob || outputBlob;
      if (origW > 0 && origW < 1200) {
        const factor = Math.min(2, 1600 / origW);
        const ocrCanvas = document.createElement('canvas');
        ocrCanvas.width = Math.round(origW * factor);
        ocrCanvas.height = Math.round(origH * factor);
        const ocrCtx = ocrCanvas.getContext('2d');
        if (ocrCtx) {
          ocrCtx.fillStyle = '#FFFFFF';
          ocrCtx.fillRect(0, 0, ocrCanvas.width, ocrCanvas.height);
          ocrCtx.drawImage(img, 0, 0, ocrCanvas.width, ocrCanvas.height);
          const upscaled = await new Promise<Blob | null>((resolve) =>
            ocrCanvas.toBlob((b) => resolve(b), 'image/png')
          );
          if (upscaled) ocrBlob = upscaled;
        }
      }
      try {
        const text = await recognizeText(ocrBlob, currentLang, (p) => {
          setOcrProgress(
            p.status === 'recognizing text'
              ? `OCR ${Math.round(p.progress * 100)}%`
              : 'Loading OCR engine...'
          );
        });
        extractedText =
          text ||
          'No text was detected in this image. Try a sharper, higher-resolution photo or scan with clear printed text.';
      } finally {
        setOcrProgress(null);
      }
    }

    // *-to-pdf routes produce a real PDF document with the JPEG embedded.
    if (outputFormat === 'pdf') {
      const jpegBytes = new Uint8Array(await outputBlob.arrayBuffer());
      const pdfPage: PdfPageImage = { jpegBytes, width: dims.width, height: dims.height };
      const pdfBlob = buildPdfBlob([pdfPage]);
      return { blob: pdfBlob, size: pdfBlob.size, text: extractedText, pdfPage };
    }

    return { blob: outputBlob, size: outputSize, text: extractedText };
  };

  const loadImageElement = async (blob: Blob): Promise<HTMLImageElement> => {
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.src = url;
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error(u('decodeError')));
      });
      // Fully decode before revoking so canvas draws cannot race it.
      await img.decode().catch(() => undefined);
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  // Decodes one input file into one or more image blobs using a decoder
  // that can really read it: heic2any for HEIC, PDF.js for PDF pages,
  // UTIF for TIFF pages, frame extraction for video, and the browser's
  // own image decoder for everything else. Multi-page inputs return
  // one blob per page.
  const decodeInputToImageBlobs = async (item: ConvertedFileItem): Promise<Blob[]> => {
    const blob = item.originalBlob || new Blob();
    const detected = await detectRealFileType(blob);
    const kind = inputKindForFile(item.name, item.originalType, detected.format);
    switch (kind) {
      case 'heic':
        return decodeHeicToPngBlobs(blob);
      case 'pdf':
        return renderPdfPagesToPngBlobs(blob, pdfDpi);
      case 'tiff':
        return decodeTiffToPngBlobs(blob);
      case 'video': {
        const frame = await extractVideoFrame(blob, videoFrameTime);
        if (item.originalBlob instanceof File) {
          setVideoSource({ file: item.originalBlob, name: item.name });
          setVideoDuration(frame.duration);
        }
        return [frame.blob];
      }
      default:
        return [blob];
    }
  };

  const outputFilename = (name: string): string =>
    getOutputFilename(name, outputFormatForRoute(activeFormat));

  // Merge JPG: decode every added image and stitch them side by side
  // into ONE output image (common height, order preserved), encoded
  // with the current quality / target-KB settings.
  const handleMergeFiles = async (items: ConvertedFileItem[]): Promise<ConvertedFileItem> => {
    const images: HTMLImageElement[] = [];
    const failures: string[] = [];
    for (const item of items) {
      try {
        const blobs = await decodeInputToImageBlobs(item);
        for (const blob of blobs) {
          images.push(await loadImageElement(blob));
        }
      } catch (err) {
        failures.push(item.name);
        if (items.length === 1) throw err;
      }
    }
    if (images.length === 0) {
      throw new Error(u('decodeError'));
    }
    const layout = mergeSideBySideLayout(
      images.map((img) => ({ width: img.naturalWidth || img.width, height: img.naturalHeight || img.height }))
    );
    const canvas = document.createElement('canvas');
    canvas.width = layout.width;
    canvas.height = layout.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Could not access canvas context');
    ctx.fillStyle = pngBgColor || '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    images.forEach((img, i) => {
      const p = layout.placements[i];
      ctx.drawImage(img, p.x, p.y, p.width, p.height);
    });

    const encodeJpeg = (q: number) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), 'image/jpeg', q));
    let outputBlob: Blob | null = null;
    if (targetKb && targetKb > 0) {
      let minQ = 0.05;
      let maxQ = 0.98;
      for (let attempt = 0; attempt < 6; attempt++) {
        const testQ = (minQ + maxQ) / 2;
        const b = await encodeJpeg(testQ);
        if (!b) break;
        if (b.size / 1024 <= targetKb) {
          outputBlob = b;
          minQ = testQ;
        } else {
          maxQ = testQ;
        }
      }
    }
    if (!outputBlob) {
      outputBlob = await encodeJpeg(Math.max(0.1, Math.min(1.0, quality / 100)));
    }
    if (!outputBlob) throw new Error('Canvas conversion failed');
    if (failures.length > 0) {
      showToast(`Merged ${images.length} images; skipped unreadable: ${failures.join(', ')}`);
    }
    const mergedUrl = URL.createObjectURL(outputBlob);
    return {
      id: Math.random().toString(36).substring(7),
      name: 'merged.jpg',
      originalSize: items.reduce((sum, i) => sum + i.originalSize, 0),
      originalType: 'image/jpeg',
      convertedBlob: outputBlob,
      convertedUrl: mergedUrl,
      convertedSize: outputBlob.size,
      previewUrl: mergedUrl,
      status: 'done',
    };
  };

  const handleAddFiles = async (
    newFiles: File[],
    source: 'user' | 'synthetic' = 'user'
  ) => {
    if (newFiles.length === 0) return;
    const toolSlug = activeFormat;
    if (source === 'user') {
      newFiles.forEach((file) => {
        trackAnalyticsEvent('file_added', {
          tool: toolSlug,
          file_type: getAnalyticsFileType(file),
        });
      });
    }
    setIsProcessing(true);
    setBatchStartTime(Date.now());
    const validItems: ConvertedFileItem[] = [];

    for (const file of newFiles) {
      const detected = await detectRealFileType(file);
      const preview = URL.createObjectURL(file);

      const item: ConvertedFileItem = {
        id: Math.random().toString(36).substring(7),
        name: file.name,
        originalSize: file.size,
        originalType: file.type || detected.mime || 'image/jpeg',
        convertedBlob: null,
        convertedUrl: null,
        convertedSize: 0,
        previewUrl: preview,
        status: 'pending',
        originalBlob: file,
      };
      validItems.push(item);
    }

    // Merge route: all files in this batch become one stitched image.
    if (activeFormat === 'merge-jpg') {
      const placeholder: ConvertedFileItem = {
        ...validItems[0],
        id: Math.random().toString(36).substring(7),
        name: 'merged.jpg',
        originalSize: validItems.reduce((sum, i) => sum + i.originalSize, 0),
        status: 'processing',
      };
      setFiles((prev) => [...prev, placeholder]);
      setActiveProcessingFileName(placeholder.name);
      try {
        const merged = await handleMergeFiles(validItems);
        setFiles((prev) => prev.map((f) => (f.id === placeholder.id ? { ...merged, id: placeholder.id } : f)));
        if (source === 'user') {
          trackAnalyticsEvent('conversion_completed', {
            tool: toolSlug,
            file_type: getAnalyticsFileTypes(validItems),
            file_count: validItems.length,
          });
        }
      } catch (err: unknown) {
        const errorMsg = err instanceof Error ? err.message : u('conversionError');
        setFiles((prev) =>
          prev.map((f) =>
            f.id === placeholder.id ? { ...f, status: 'error', errorMessage: errorMsg } : f
          )
        );
      }
      setActiveProcessingFileName(undefined);
      setIsProcessing(false);
      return;
    }

    setFiles((prev) => [...prev, ...validItems]);

    const convertedItems: ConvertedFileItem[] = [];
    for (const item of validItems) {
      setActiveProcessingFileName(item.name);
      try {
        setFiles((prev) =>
          prev.map((f) => (f.id === item.id ? { ...f, status: 'processing' } : f))
        );

        // Word to JPG: a real .docx is rendered page by page locally;
        // each page becomes its own JPG item.
        if (
          activeFormat === 'word-to-jpg' &&
          inputKindForFile(item.name, item.originalType) === 'docx'
        ) {
          const pageBlobs = await renderDocxToJpgBlobs(item.originalBlob || new Blob());
          const pageItems: ConvertedFileItem[] = pageBlobs.map((blob, i) => ({
            ...item,
            id: `${item.id}-p${i + 1}`,
            name: item.name.replace(/\.docx$/i, '') + `-page-${i + 1}.jpg`,
            status: 'done' as const,
            convertedBlob: blob,
            convertedUrl: URL.createObjectURL(blob),
            convertedSize: blob.size,
            previewUrl: URL.createObjectURL(blob),
          }));
          if (source === 'user') convertedItems.push(...pageItems);
          setFiles((prev) => [
            ...prev.filter((f) => f.id !== item.id),
            ...pageItems,
          ]);
          continue;
        }

        // Decode with a decoder that can really read the file (HEIC,
        // PDF and TIFF via lazy CDN libraries, video via frame
        // extraction, everything else via the browser). Multi-page
        // inputs (PDF/TIFF) become one item per page.
        const imageBlobs = await decodeInputToImageBlobs(item);
        const pageItems: ConvertedFileItem[] = [];
        for (let i = 0; i < imageBlobs.length; i++) {
          const img = await loadImageElement(imageBlobs[i]);
          const result = await processImageToOutput(img, item.name, targetKb, item.originalBlob);
          const convUrl = URL.createObjectURL(result.blob);
          pageItems.push({
            ...item,
            id: imageBlobs.length > 1 ? `${item.id}-p${i + 1}` : item.id,
            name:
              imageBlobs.length > 1
                ? item.name.replace(/\.[^/.]+$/, '') + `-page-${i + 1}.${outputFormatForRoute(activeFormat)}`
                : item.name,
            status: 'done' as const,
            convertedBlob: result.blob,
            convertedUrl: convUrl,
            convertedSize: result.size,
            extractedText: result.text,
            pdfPage: result.pdfPage,
            // Preview the converted output (the original may be a
            // video/PDF/HEIC an <img> cannot display).
            previewUrl: result.pdfPage ? URL.createObjectURL(imageBlobs[i]) : convUrl,
          });
        }
        if (source === 'user') convertedItems.push(...pageItems);
        setFiles((prev) => [
          ...prev.filter((f) => f.id !== item.id),
          ...pageItems,
        ]);
      } catch (err: unknown) {
        const errorMsg = err instanceof Error ? err.message : u('conversionError');
        setFiles((prev) =>
          prev.map((f) =>
            f.id === item.id ? { ...f, status: 'error', errorMessage: errorMsg } : f
          )
        );
      }
    }

    if (convertedItems.length > 0) {
      trackAnalyticsEvent('conversion_completed', {
        tool: toolSlug,
        file_type: getAnalyticsFileTypes(convertedItems),
        file_count: convertedItems.length,
      });
    }

    setActiveProcessingFileName(undefined);
    setIsProcessing(false);
  };

  // Video route: capture another real frame from the loaded video at
  // the slider timestamp and add it as a converted JPG item.
  const handleCaptureVideoFrame = async () => {
    if (!videoSource) return;
    setIsProcessing(true);
    setBatchStartTime(Date.now());
    setActiveProcessingFileName(videoSource.name);
    try {
      const frame = await extractVideoFrame(videoSource.file, videoFrameTime);
      setVideoDuration(frame.duration);
      const img = await loadImageElement(frame.blob);
      const result = await processImageToOutput(img, videoSource.name, targetKb, videoSource.file);
      const convUrl = URL.createObjectURL(result.blob);
      const baseName = videoSource.name.replace(/\.[^/.]+$/, '');
      const item: ConvertedFileItem = {
        id: Math.random().toString(36).substring(7),
        name: `${baseName}-frame-${frame.timeSec.toFixed(1).replace('.', '_')}s.jpg`,
        originalSize: videoSource.file.size,
        originalType: videoSource.file.type || 'video/mp4',
        convertedBlob: result.blob,
        convertedUrl: convUrl,
        convertedSize: result.size,
        previewUrl: convUrl,
        status: 'done',
        originalBlob: videoSource.file,
      };
      setFiles((prev) => [...prev, item]);
      trackAnalyticsEvent('conversion_completed', {
        tool: activeFormat,
        file_type: getAnalyticsFileType(videoSource.file),
        file_count: 1,
      });
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : u('conversionError'));
    }
    setActiveProcessingFileName(undefined);
    setIsProcessing(false);
  };

  const handleDownloadSingle = (item: ConvertedFileItem) => {
    if (!item.convertedBlob) return;
    const a = document.createElement('a');
    a.href = item.convertedUrl || URL.createObjectURL(item.convertedBlob);
    a.download = outputFilename(item.name);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    trackAnalyticsEvent('download_completed', {
      tool: activeFormat,
      download_type: 'single',
    });
    showToast(u('downloadedFile', { name: outputFilename(item.name) }));
  };

  const handleDownloadWordDocx = async (item: ConvertedFileItem) => {
    if (!item.extractedText) return;
    const blob = await createDocxFromText(item.name, item.extractedText);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = item.name.replace(/\.[^/.]+$/, '') + '.docx';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    trackAnalyticsEvent('download_completed', {
      tool: activeFormat,
      download_type: 'single',
    });
    showToast(u('exportedDocx', { name: a.download }));
  };

  const handleCopyOcrText = (item: ConvertedFileItem) => {
    if (!item.extractedText) return;
    navigator.clipboard.writeText(item.extractedText);
    setCopiedOcrId(item.id);
    showToast(u('copiedToast'));
    setTimeout(() => setCopiedOcrId(null), 2500);
  };

  const handleDownloadCombinedPdf = () => {
    const pages = files
      .filter((f) => f.status === 'done' && f.pdfPage)
      .map((f) => f.pdfPage as PdfPageImage);
    if (pages.length === 0) return;
    const blob = buildPdfBlob(pages);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'jpgconverter_combined.pdf';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    trackAnalyticsEvent('download_completed', {
      tool: activeFormat,
      download_type: 'single',
    });
    showToast(u('downloadedFile', { name: a.download }));
  };

  const handleDownloadZip = async () => {
    const doneFiles = files.filter((f) => f.status === 'done' && f.convertedBlob);
    if (doneFiles.length === 0) return;

    const { default: JSZip } = await import('jszip');
    const zip = new JSZip();
    doneFiles.forEach((file) => {
      const filename = outputFilename(file.name);
      if (file.convertedBlob) {
        zip.file(filename, file.convertedBlob);
      }
    });

    const content = await zip.generateAsync({ type: 'blob' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(content);
    a.download = `jpgconverter_${Date.now()}.zip`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    trackAnalyticsEvent('download_completed', {
      tool: activeFormat,
      download_type: 'zip',
    });
    showToast(u('downloadedZip', { n: doneFiles.length }));
  };

  const handleLoadDemoSamples = () => {
    const demoConfigs = [
      { name: 'sample_landscape.png', title: 'Landscape Photo Sample', subtitle: 'Ultra-High Resolution 1200x800', color: '#dc2626' },
      { name: 'sample_chart.png', title: 'Infographic Chart Sample', subtitle: 'Detailed Vector & Line Art Test', color: '#2563eb' },
      { name: 'sample_document.png', title: 'Official Document Sample', subtitle: 'Text & Form Compression Test', color: '#16a34a' },
    ];
    const generatedFiles: File[] = [];

    demoConfigs.forEach((cfg, idx) => {
      const canvas = document.createElement('canvas');
      canvas.width = 1200;
      canvas.height = 800;
      const ctx = canvas.getContext('2d')!;

      const grad = ctx.createLinearGradient(0, 0, 1200, 800);
      grad.addColorStop(0, cfg.color);
      grad.addColorStop(1, '#09090b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1200, 800);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 52px sans-serif';
      ctx.fillText(cfg.title, 80, 360);
      ctx.font = '28px sans-serif';
      ctx.fillText(cfg.subtitle, 80, 430);
      ctx.font = '20px monospace';
      ctx.fillText(`Batch Item #${idx + 1} · Client-Side Compression`, 80, 480);

      canvas.toBlob((b) => {
        if (b) {
          const file = new File([b], cfg.name, { type: 'image/png' });
          generatedFiles.push(file);
          if (generatedFiles.length === demoConfigs.length) {
            handleAddFiles(generatedFiles, 'synthetic');
          }
        }
      }, 'image/png');
    });
  };

  const handleClearAll = () => {
    files.forEach((f) => {
      if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
      if (f.convertedUrl) URL.revokeObjectURL(f.convertedUrl);
    });
    setFiles([]);
    setActiveProcessingFileName(undefined);
    setBatchStartTime(null);
  };

  const handleRemoveSingle = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const handleApplyPerformanceSettings = (settings: {
    quality: number;
    targetKb: number | null;
    stripExif: boolean;
    width?: number;
    height?: number;
  }) => {
    setQuality(settings.quality);
    setTargetKb(settings.targetKb);
    setStripExif(settings.stripExif);
    if (settings.width) setCustomWidth(settings.width);
    if (settings.height) setCustomHeight(settings.height);
    if (settings.targetKb) {
      setCustomKbInput(settings.targetKb.toString());
    } else {
      setCustomKbInput('');
    }
    showToast(u('appliedSettings', { label: localizedToolLabel(currentLang, activeFormat, activeFormat) }));
  };

  // Filtered tools for user search intent
  const matchingMatrixRoutes = intentSearchQuery.trim()
    ? MATRIX_ROUTES.filter((route) =>
        route.label.toLowerCase().includes(intentSearchQuery.toLowerCase()) ||
        route.microLabel.toLowerCase().includes(intentSearchQuery.toLowerCase()) ||
        route.targetQuery.toLowerCase().includes(intentSearchQuery.toLowerCase())
      )
    : ['tiff-to-pdf', 'png-to-jpg', 'merge-jpg', 'jpg-to-word', 'heic-to-jpg', 'pdf-to-jpg', 'webp-to-png', 'jpg-to-text', 'jpeg-to-jpg']
        .map((id) => MATRIX_ROUTES.find((r) => r.id === id))
        .filter((r): r is (typeof MATRIX_ROUTES)[number] => Boolean(r));

  return (
    <div className={`space-y-8 sm:space-y-10 ${isRtl ? 'rtl' : 'ltr'}`} dir={isRtl ? 'rtl' : 'ltr'}>
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-neutral-900 dark:bg-[#09090b] text-white px-4 py-2.5 rounded-lg border border-neutral-700 shadow-2xl flex items-center gap-2.5 text-xs font-mono font-medium animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 1. SECTION 1: VISUAL SEMANTICS & HERO CONVERTER BOX (Occupies 45%+ of Viewport) */}
      <main className="hero-converter-box bg-white dark:bg-[#09090b] rounded-2xl border-2 border-neutral-300 dark:border-neutral-800 shadow-xl dark:shadow-2xl overflow-hidden text-neutral-900 dark:text-neutral-100 transition-all duration-150">
        {/* Working Div Header with Signal Dilution Prevention (Under 45 Words) */}
        <div className="p-5 sm:p-7 md:p-8 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/80 dark:bg-neutral-950/60 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-100/90 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700/80 text-emerald-900 dark:text-emerald-300 text-xs sm:text-sm font-bold shadow-2xs">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{u('runsBadge')}</span>
            </div>

            {/* Matrix Selector Engine Trigger Dropdown */}
            <div className="relative" ref={matrixDropdownRef}>
              <button
                type="button"
                onClick={() => setIsMatrixMenuOpen(!isMatrixMenuOpen)}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-neutral-200/90 hover:bg-neutral-300 dark:bg-neutral-800 dark:hover:bg-neutral-750 text-neutral-900 dark:text-white font-mono text-xs sm:text-sm font-bold transition-colors cursor-pointer border border-neutral-300 dark:border-neutral-700"
                aria-expanded={isMatrixMenuOpen}
              >
                <Layers className="w-4 h-4 text-red-500" />
                <span className="truncate max-w-[180px] sm:max-w-none">
                  {u('mode')}: {localizedToolLabel(currentLang, currentRouteMeta.id, currentRouteMeta.label)}
                </span>
                <ChevronDown className={`w-3.5 h-3.5 text-neutral-500 transition-transform ${isMatrixMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {/* Quick-Switch Matrix Dropdown */}
              {isMatrixMenuOpen && (
                <div className="absolute right-0 mt-2 w-[min(20rem,calc(100vw-2rem))] sm:w-96 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0c0c0e] shadow-2xl p-3 z-50 animate-fadeIn text-xs max-h-96 overflow-y-auto">
                  <div className="px-2 py-1.5 text-[11px] font-mono uppercase tracking-wider text-neutral-500 font-bold border-b border-neutral-100 dark:border-neutral-800 mb-2">
                    {u('allTools')} ({MATRIX_ROUTES.length})
                  </div>
                  <div className="space-y-1">
                    {MATRIX_ROUTES.map((route) => (
                      <button
                        key={route.id}
                        onClick={() => {
                          setActiveFormat(route.id);
                          setIsMatrixMenuOpen(false);
                          showToast(u('switchedTo', { label: localizedToolLabel(currentLang, route.id, route.label) }));
                        }}
                        className={`w-full text-left p-2 rounded-lg flex items-center justify-between transition-colors ${
                          activeFormat === route.id
                            ? 'bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 font-bold'
                            : 'hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300'
                        }`}
                      >
                        <div className="truncate">
                          <div className="font-semibold truncate">{localizedToolLabel(currentLang, route.id, route.label)}</div>
                          <div className="text-[10px] text-neutral-500 truncate">{currentLang === 'en' ? route.targetQuery : localizedToolSubtitle(currentLang, route.id, route.microLabel)}</div>
                        </div>
                        {route.badge && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 shrink-0 ml-2">
                            {route.badge}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Dynamic Headline & Micro-Copy (< 45 Words for Signal Dilution Prevention) */}
          <div className="space-y-1.5">
            <h1
              className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black tracking-tight text-neutral-900 dark:text-white leading-tight"
              style={{ textWrap: 'balance' }}
            >
              {currentLang !== 'en' && activeFormat === 'universal' ? (
                <span>{t.hero.title}</span>
              ) : (
                localizedToolHeading(currentLang, activeFormat, seoDetails.h1).split(/(JPG|PDF|Word|Text)/g).map((part, index) =>
                  part === 'JPG' || part === 'PDF' || part === 'Word' || part === 'Text' ? (
                    <span key={index} className="text-red-600 dark:text-red-500">
                      {part}
                    </span>
                  ) : (
                    part
                  )
                )
              )}
            </h1>
            <p className="text-sm sm:text-base md:text-lg text-neutral-600 dark:text-neutral-300 font-normal leading-relaxed max-w-3xl">
              {currentLang !== 'en' && activeFormat === 'universal'
                ? t.hero.subtitle
                : localizedToolSubtitle(currentLang, activeFormat, currentRouteMeta.microLabel)}
            </p>
          </div>

          {/* Visual Weight Inheritance: Route Action Pills inside/adjacent to Dropzone */}
          <div className="hidden md:block pt-2 space-y-2">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
              <input
                type="text"
                aria-label={u('searchToolsAria')}
                value={intentSearchQuery}
                onChange={(e) => setIntentSearchQuery(e.target.value)}
                placeholder={u('searchPlaceholder')}
                className="w-full pl-10 pr-24 py-2.5 sm:py-3 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-sm sm:text-base font-medium text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500 transition-all shadow-xs"
              />
              {intentSearchQuery && (
                <button
                  onClick={() => setIntentSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 px-2 py-1"
                >
                  {u('clear')}
                </button>
              )}
            </div>

            {/* Quick Action Entity Pills inheriting Visual Weight */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm">
              <span className="text-[11px] sm:text-xs font-mono uppercase tracking-wider text-neutral-500 mr-1 flex items-center gap-1 font-semibold">
                <Sparkles className="w-3.5 h-3.5 text-red-500" />
                <span>{t.nav.spokesTitle || 'Format Matrix:'}</span>
              </span>
              {matchingMatrixRoutes.map((route) => (
                <button
                  key={route.id}
                  onClick={() => {
                    setActiveFormat(route.id);
                    setIntentSearchQuery('');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all min-h-[34px] max-md:min-h-[44px] cursor-pointer ${
                    activeFormat === route.id
                      ? 'bg-red-600 text-white shadow-xs font-bold scale-102'
                      : 'bg-neutral-200/80 hover:bg-neutral-300 dark:bg-neutral-800 dark:hover:bg-neutral-750 text-neutral-800 dark:text-neutral-200'
                  }`}
                >
                  {localizedToolLabel(currentLang, route.id, route.label)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Dropzone Area: Visually Dominant at least 45% of Initial Space */}
        <div className="p-5 sm:p-8 md:p-10 space-y-6">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (e.dataTransfer.files) {
                handleAddFiles(Array.from(e.dataTransfer.files));
              }
            }}
            onClick={() => fileInputRef.current?.click()}
            className="border-3 border-dashed border-red-500/40 dark:border-red-600/40 hover:border-red-600 dark:hover:border-red-500 bg-neutral-50/90 hover:bg-red-50/20 dark:bg-neutral-950/80 dark:hover:bg-red-950/10 rounded-2xl p-8 sm:p-10 text-center transition-all cursor-pointer group shadow-inner min-h-[240px] sm:min-h-[280px] flex flex-col justify-center items-center"
          >
            <input
              type="file"
              aria-label={u('selectFilesAria')}
              ref={fileInputRef}
              onChange={(e) => {
                if (e.target.files) {
                  handleAddFiles(Array.from(e.target.files));
                }
              }}
              multiple
              accept={currentRouteMeta.acceptTypes}
              className="hidden"
            />

            {/* Zero-Upload Trust Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-300 text-xs sm:text-sm font-bold mb-5 shadow-2xs">
              <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{t.nav.privacyBadge || '100% Client-Side Engine: Files Never Uploaded to Any Server'}</span>
            </div>

            <div className="w-16 h-16 sm:w-20 sm:h-20 mx-auto mb-4 rounded-2xl bg-red-100/80 dark:bg-red-950/60 border border-red-200 dark:border-red-900/40 flex items-center justify-center text-red-600 dark:text-red-400 group-hover:scale-108 transition-transform shadow-xs">
              <UploadCloud className="w-8 h-8 sm:w-10 sm:h-10" />
            </div>

            <p className="text-xl sm:text-2xl md:text-3xl font-black text-neutral-900 dark:text-white tracking-tight">
              {t.tool.dropzoneTitle}{' '}
              <span className="text-red-600 dark:text-red-500 underline underline-offset-4 cursor-pointer hover:text-red-500">
                {t.tool.browse}
              </span>
            </p>
            <p className="mt-2 text-sm sm:text-base text-neutral-600 dark:text-neutral-300 max-w-xl mx-auto font-normal">
              {t.tool.currentMode} <strong className="text-neutral-900 dark:text-white">{localizedToolLabel(currentLang, currentRouteMeta.id, currentRouteMeta.label)}</strong>. {t.tool.dropzoneSub}
            </p>

            {/* Dominant Action Buttons */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
                className="inline-flex items-center gap-2.5 px-8 py-4 bg-red-600 hover:bg-red-500 text-white rounded-xl text-base sm:text-lg font-bold shadow-lg hover:shadow-xl transition-all cursor-pointer min-h-[52px]"
              >
                <FolderOpen className="w-5 h-5" />
                <span>{t.tool.browse}</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleLoadDemoSamples();
                }}
                className="inline-flex items-center gap-2 px-5 py-4 bg-neutral-200/80 hover:bg-neutral-300 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200 rounded-xl text-sm sm:text-base font-semibold shadow-xs transition-all cursor-pointer min-h-[52px]"
                title={u('trySamplesTitle')}
              >
                <Sparkles className="w-4 h-4 text-red-500" />
                <span>{u('trySamples')}</span>
              </button>
            </div>

            <div className="mt-5 flex flex-wrap justify-center items-center gap-2 sm:gap-4 text-xs sm:text-sm font-mono text-neutral-500">
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-bold">
                <ShieldCheck className="w-4 h-4" />
                <span>{t.tool.zeroUploads}</span>
              </span>
              <span>·</span>
              <span>{t.tool.inBrowser}</span>
              <span>·</span>
              <span>{t.tool.noWatermarks}</span>
              <span>·</span>
              <span>{t.tool.zipSupport}</span>
            </div>
          </div>

          {/* Video Frame Extractor (If video mode active). The slider
              range is the loaded video's real duration; capture seeks
              the actual video and grabs that frame. */}
          {activeFormat === 'video-to-jpg' && (
            <div className="p-4 sm:p-5 rounded-lg bg-neutral-100 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 space-y-3">
              <div className="flex items-center justify-between text-xs sm:text-sm font-mono text-neutral-600 dark:text-neutral-400">
                <span className="flex items-center gap-2 text-neutral-900 dark:text-white font-bold">
                  <Video className="w-4 h-4 text-red-500" />
                  {u('videoExtractor')}
                  {videoSource && (
                    <span className="font-normal text-neutral-500 truncate max-w-[180px] sm:max-w-xs">{videoSource.name}</span>
                  )}
                </span>
                <span className="tabular-nums font-mono font-medium">{u('timestamp')}: {videoFrameTime.toFixed(2)}s / {videoDuration.toFixed(2)}s</span>
              </div>
              <input
                type="range"
                aria-label="Video frame timestamp"
                min="0"
                max={videoDuration || 0}
                step="0.1"
                value={Math.min(videoFrameTime, videoDuration || 0)}
                disabled={!videoSource || videoDuration <= 0}
                onChange={(e) => setVideoFrameTime(parseFloat(e.target.value))}
                className="w-full accent-red-600 disabled:opacity-40"
              />
              <button
                onClick={handleCaptureVideoFrame}
                disabled={!videoSource || isProcessing}
                className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-md text-xs sm:text-sm font-semibold border border-neutral-800 transition-colors min-h-[44px]"
              >
                {u('captureFrame')}
              </button>
            </div>
          )}

          {/* Conversion Parameters & Constraints */}
          <div className="p-4 sm:p-6 rounded-xl bg-neutral-100/70 dark:bg-neutral-950/60 border border-neutral-200 dark:border-neutral-800 grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
            {/* Quality Slider */}
            <div className="space-y-2">
              <div className="flex justify-between text-sm font-semibold text-neutral-800 dark:text-neutral-200">
                <span>{t.tool.qualityLabel}</span>
                <span className="text-red-600 dark:text-red-400 font-mono font-bold text-base tabular-nums">{quality}%</span>
              </div>
              <input
                type="range"
                aria-label="Output image quality"
                min="10"
                max="100"
                value={quality}
                onChange={(e) => setQuality(parseInt(e.target.value))}
                className="w-full accent-red-600 cursor-pointer h-6"
              />
              <div className="flex justify-between text-xs font-mono text-neutral-500">
                <span>{u('smaller')}</span>
                <span>{u('defaultQuality')}</span>
                <span>{u('maxQuality')}</span>
              </div>
            </div>

            {/* Target Size Presets (UPSC/SSC <50KB, <100KB) */}
            <div className="space-y-2">
              <div className="flex justify-between text-sm font-semibold text-neutral-800 dark:text-neutral-200">
                <span>{t.tool.targetKbLabel}</span>
                <span className="text-red-600 dark:text-red-400 font-mono font-bold text-base tabular-nums">
                  {targetKb ? `< ${targetKb} KB` : u('off')}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: u('off'), val: null },
                  { label: '< 30KB', val: 30 },
                  { label: '< 50KB', val: 50 },
                  { label: '< 100KB', val: 100 },
                  { label: '< 150KB', val: 150 },
                ].map((p, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      setTargetKb(p.val);
                      setCustomKbInput('');
                    }}
                    className={`px-3.5 py-2 text-xs sm:text-sm font-mono font-bold rounded-md transition-colors min-h-[44px] cursor-pointer ${
                      targetKb === p.val && !customKbInput
                        ? 'bg-neutral-900 text-white dark:bg-white dark:text-black shadow-xs'
                        : 'bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white border border-neutral-300 dark:border-neutral-800'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5 pt-1">
                <span className="text-xs sm:text-sm font-mono text-neutral-500">{u('custom')}:</span>
                <input
                  type="number"
                  aria-label="Custom maximum file size in kilobytes"
                  min="5"
                  max="5000"
                  placeholder="e.g. 45"
                  value={customKbInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomKbInput(val);
                    const parsed = parseInt(val, 10);
                    if (!isNaN(parsed) && parsed > 0) {
                      setTargetKb(parsed);
                    } else if (val === '') {
                      setTargetKb(null);
                    }
                  }}
                  className="w-24 px-2.5 py-1.5 text-xs sm:text-sm font-mono font-semibold bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-md text-neutral-900 dark:text-white focus:outline-none focus:border-red-500 max-md:min-h-[44px]"
                />
                <span className="text-xs sm:text-sm font-mono text-neutral-500">{u('kbMax')}</span>
              </div>
            </div>

            {/* Photo Dimensions / Passport / EXIF / Transparency */}
            <div className="space-y-2.5">
              <div className="space-y-1">
                <span className="text-sm text-neutral-800 dark:text-neutral-200 font-semibold">{u('exactPhotoSize')}</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    aria-label="Custom width in pixels"
                    placeholder="W (px)"
                    value={customWidth}
                    onChange={(e) => setCustomWidth(e.target.value ? parseInt(e.target.value, 10) : '')}
                    className="w-24 px-2.5 py-1.5 text-xs sm:text-sm font-mono font-semibold bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-md text-neutral-900 dark:text-white focus:outline-none focus:border-red-500 max-md:min-h-[44px]"
                  />
                  <span className="text-sm text-neutral-500 font-mono">×</span>
                  <input
                    type="number"
                    aria-label="Custom height in pixels"
                    placeholder="H (px)"
                    value={customHeight}
                    onChange={(e) => setCustomHeight(e.target.value ? parseInt(e.target.value, 10) : '')}
                    className="w-24 px-2.5 py-1.5 text-xs sm:text-sm font-mono font-semibold bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-md text-neutral-900 dark:text-white focus:outline-none focus:border-red-500 max-md:min-h-[44px]"
                  />
                  {(customWidth !== '' || customHeight !== '') && (
                    <button
                      type="button"
                      onClick={() => {
                        setCustomWidth('');
                        setCustomHeight('');
                      }}
                      className="text-xs font-mono text-red-500 hover:underline px-1 font-semibold max-md:min-h-[44px] max-md:min-w-[44px]"
                    >
                      {u('clear')}
                    </button>
                  )}
                </div>
              </div>

              {activeFormat === 'png-to-jpg' && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-neutral-800 dark:text-neutral-200 font-semibold">{u('backgroundFill')}</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Background fill colour for transparent images"
                      value={pngBgColor}
                      onChange={(e) => setPngBgColor(e.target.value)}
                      className="w-8 h-8 max-md:w-11 max-md:h-11 rounded cursor-pointer border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 p-0.5"
                    />
                    <span className="text-xs sm:text-sm font-mono font-semibold text-neutral-700 dark:text-neutral-300">{pngBgColor.toUpperCase()}</span>
                  </div>
                </div>
              )}

              {activeFormat === 'pdf-to-jpg' && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-neutral-800 dark:text-neutral-200 font-semibold">{u('resolution')}</span>
                  <div className="flex gap-1.5 font-mono text-xs sm:text-sm">
                    {[
                      { dpi: 150, label: '150 DPI' },
                      { dpi: 300, label: `300 DPI (${u('highRes')})` }
                    ].map((opt) => (
                      <button
                        key={opt.dpi}
                        onClick={() => setPdfDpi(opt.dpi)}
                        className={`px-3 py-1.5 rounded-md font-bold min-h-[38px] max-md:min-h-[44px] ${
                          pdfDpi === opt.dpi
                            ? 'bg-neutral-900 text-white dark:bg-white dark:text-black'
                            : 'bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border border-neutral-300 dark:border-neutral-800'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="stripExif"
                  checked={stripExif}
                  onChange={(e) => setStripExif(e.target.checked)}
                  className="w-4 h-4 rounded accent-red-600 cursor-pointer"
                />
                <label htmlFor="stripExif" className="text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 cursor-pointer select-none font-medium">
                  {t.tool.stripExifLabel}
                </label>
              </div>
            </div>
          </div>

          {/* Conversion Queue & OCR Text Previews */}
          {files.length > 0 && (
            <div className="space-y-4 pt-4 border-t border-neutral-200 dark:border-neutral-800">
              {/* Batch Conversion Progress Bar */}
              <ConversionProgressBar
                currentLang={currentLang}
                metrics={batchMetrics}
                activeFileName={activeProcessingFileName}
                timeRemainingMs={timeRemainingMs}
                onDownloadZip={batchMetrics.completed > 1 ? handleDownloadZip : undefined}
              />
              {ocrProgress && (
                <p className="text-xs font-mono text-neutral-500 dark:text-neutral-400" role="status">
                  {ocrProgress}
                </p>
              )}

              <div className="flex items-center justify-between">
                <span className="text-sm font-mono font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300">
                  {u('readyDownload')} ({files.length})
                </span>
                <div className="flex items-center gap-2">
                  {isPdfOutputFormat(activeFormat) && batchMetrics.completed > 1 && (
                    <button
                      onClick={handleDownloadCombinedPdf}
                      className="px-4 py-2 bg-neutral-900 dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-200 text-white dark:text-black rounded-lg text-xs sm:text-sm font-bold transition-colors flex items-center gap-2 min-h-[42px] max-md:min-h-[44px] shadow-xs cursor-pointer"
                    >
                      <FileText className="w-4 h-4 text-red-500" />
                      <span>Download as one PDF</span>
                    </button>
                  )}
                  <button
                    onClick={handleDownloadZip}
                    className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg text-xs sm:text-sm font-bold transition-colors flex items-center gap-2 min-h-[42px] max-md:min-h-[44px] shadow-xs cursor-pointer"
                  >
                    <FileArchive className="w-4 h-4" />
                    <span>{t.tool.downloadZip}</span>
                  </button>
                  <button
                    onClick={handleClearAll}
                    className="p-2 text-neutral-400 hover:text-red-500 transition-colors max-md:min-h-[44px] max-md:min-w-[44px] flex items-center justify-center"
                    title={u('clearQueue')}
                    aria-label={u('clearQueue')}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="divide-y divide-neutral-200 dark:divide-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden bg-neutral-50/50 dark:bg-black/60">
                {files.map((item) => (
                  <div key={item.id} className="p-4 space-y-3 hover:bg-neutral-100/70 dark:hover:bg-neutral-950/80 transition-colors">
                    <div className="flex items-center justify-between gap-3 sm:gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg bg-neutral-200 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-800 overflow-hidden shrink-0 flex items-center justify-center">
                          <img
                            src={item.pdfPage ? item.previewUrl : item.convertedUrl || item.previewUrl}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm sm:text-base font-bold text-neutral-900 dark:text-white truncate max-w-[160px] sm:max-w-xs md:max-w-md">
                            {item.name}
                          </p>
                          <div className="flex items-center gap-2 text-xs sm:text-sm font-mono text-neutral-500 mt-0.5">
                            <span className="tabular-nums">{formatBytes(item.originalSize)}</span>
                            {item.convertedSize > 0 && (
                              <>
                                <span>→</span>
                                <span className="text-neutral-900 dark:text-neutral-100 tabular-nums font-bold">
                                  {formatBytes(item.convertedSize)}
                                </span>
                                <span className="text-red-600 dark:text-red-400 font-bold tabular-nums">
                                  (-{Math.round((1 - item.convertedSize / item.originalSize) * 100)}%)
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {item.status === 'processing' && (
                          <span className="text-xs sm:text-sm font-mono text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5">
                            <RefreshCw className="w-4 h-4 animate-spin text-red-500" />
                            <span className="hidden sm:inline">{t.tool.converting}</span>
                          </span>
                        )}

                        {item.status === 'done' && (
                          <button
                            onClick={() => handleDownloadSingle(item)}
                            className="px-4 py-2 bg-neutral-900 dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-200 text-white dark:text-black rounded-md text-xs sm:text-sm font-bold transition-colors flex items-center gap-1.5 min-h-[40px] max-md:min-h-[44px] shadow-2xs cursor-pointer"
                          >
                            <Download className="w-4 h-4 text-red-500" />
                            <span>{isPdfOutputFormat(activeFormat) ? u('downloadPdf') : outputFormatForRoute(activeFormat) === 'png' ? 'Download PNG' : outputFormatForRoute(activeFormat) === 'webp' ? 'Download WebP' : t.tool.downloadSingle}</span>
                          </button>
                        )}

                        {item.status === 'error' && (
                          <span className="text-xs text-red-500 flex items-center gap-1 font-mono font-medium">
                            <AlertCircle className="w-4 h-4" />
                            <span>{item.errorMessage}</span>
                          </span>
                        )}

                        <button
                          onClick={() => handleRemoveSingle(item.id)}
                          className="p-2 text-neutral-400 hover:text-red-500 transition-colors min-h-[40px] min-w-[40px] max-md:min-h-[44px] max-md:min-w-[44px] flex items-center justify-center rounded"
                          title={u('remove')}
                          aria-label={u('removeFile')}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* In-Browser OCR / Word Export Action Panel */}
                    {item.extractedText && (
                      <div className="p-3.5 rounded-lg bg-white dark:bg-[#0c0c0e] border border-neutral-200 dark:border-neutral-800 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-neutral-900 dark:text-white flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5 text-purple-500" />
                            <span>{u('ocrExtracted')}</span>
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleCopyOcrText(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-mono text-[11px] font-semibold hover:bg-neutral-200 dark:hover:bg-neutral-750 transition-colors cursor-pointer max-md:min-h-[44px]"
                            >
                              {copiedOcrId === item.id ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                              <span>{copiedOcrId === item.id ? u('copied') : u('copyText')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadWordDocx(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-mono text-[11px] font-semibold transition-colors cursor-pointer max-md:min-h-[44px]"
                            >
                              <FileCode className="w-3 h-3" />
                              <span>{u('exportDocx')}</span>
                            </button>
                          </div>
                        </div>
                        <pre className="p-2.5 rounded bg-neutral-100 dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 text-xs font-mono whitespace-pre-wrap max-h-32 overflow-y-auto">
                          {item.extractedText}
                        </pre>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Guarantee Strip */}
        <div className="px-5 sm:px-8 py-4 bg-neutral-100/90 dark:bg-black border-t border-neutral-200 dark:border-neutral-800 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs sm:text-sm text-neutral-600 dark:text-neutral-400">
          <div>
            <span className="text-neutral-900 dark:text-neutral-200 font-bold block text-sm sm:text-base">{u('guarantee1t')}</span>
            <span>{u('guarantee1s')}</span>
          </div>
          <div>
            <span className="text-neutral-900 dark:text-neutral-200 font-bold block text-sm sm:text-base">{u('guarantee2t')}</span>
            <span>{u('guarantee2s')}</span>
          </div>
          <div>
            <span className="text-neutral-900 dark:text-neutral-200 font-bold block text-sm sm:text-base">{u('guarantee3t')}</span>
            <span>{u('guarantee3s')}</span>
          </div>
          <div>
            <span className="text-neutral-900 dark:text-neutral-200 font-bold block text-sm sm:text-base">{u('guarantee4t')}</span>
            <span>{u('guarantee4s')}</span>
          </div>
        </div>
      </main>

      {/* 2. DYNAMIC PERFORMANCE TIPS & WEB VITALS ADVICE */}
      <PerformanceTips
        currentLang={currentLang}
        activeFormat={activeFormat}
        onApplyRecommended={handleApplyPerformanceSettings}
      />

      {/* 3. POPULAR SEARCHES & CONVERSION CAPABILITIES */}
      <div className="p-6 sm:p-8 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white/70 dark:bg-neutral-950/40 text-center space-y-4">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
            {u('chipCustomSize')}
          </span>
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 border border-neutral-300 dark:border-neutral-700">
            {u('chipHighQuality')}
          </span>
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold text-neutral-600 dark:text-neutral-400">
            {u('chipInBrowser')}
          </span>
        </div>

        {/* Popular Searches for this format */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-xs font-mono">
          <span className="text-neutral-500 font-bold text-xs uppercase tracking-wider">{u('popularSearches')}</span>
          {seoDetails.gscQueries.slice(0, 8).map((query) => (
            <span
              key={query}
              className="px-2.5 py-1 rounded-md bg-neutral-100 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 font-semibold"
            >
              {query}
            </span>
          ))}
        </div>
      </div>

      {/* 4. SEMANTIC INTERNAL LINKING & FORMAT DIRECTORY */}
      <SemanticInternalLinks
        currentLang={currentLang}
        activeFormat={activeFormat}
        onSelectFormat={setActiveFormat}
      />
    </div>
  );
};
