import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { validatePdfBytes } from './pdf';

export const OCR_MAX_BYTES = 25 * 1024 * 1024;
// OCR runs page by page on the visitor's device and takes seconds per page,
// so the honest limit is much lower than the other PDF tools.
export const OCR_MAX_PAGES = 20;
export type OcrLanguage = 'eng' | 'urd' | 'eng+urd';
export interface OcrWord { text: string; confidence: number; bbox: { x0: number; y0: number; x1: number; y1: number } }
export interface OcrPageResult { page: number; text: string; words: OcrWord[]; width: number; height: number; confidence: number }
export interface OcrResult {
  pdfName: string; pdfData: Uint8Array; txtName: string; text: string;
  pages: OcrPageResult[]; pageCount: number; language: OcrLanguage;
}
export interface OcrProgress { stage: string; page: number; totalPages: number; percent: number }

const baseName = (n: string) => n.replace(/\.pdf$/i, '').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'document';
export const ocrPdfName = (n: string) => `${baseName(n)}-ocr.pdf`;
export const ocrTxtName = (n: string) => `${baseName(n)}-ocr.txt`;

export function checkOcrLimits(name: string, byteLength: number, pageCount: number): void {
  if (byteLength > OCR_MAX_BYTES) throw new Error(`${name}: this PDF is larger than 25 MB. OCR supports up to 25 MB at a time.`);
  if (!pageCount) throw new Error(`${name}: this PDF has no pages.`);
  if (pageCount > OCR_MAX_PAGES) throw new Error(`${name}: this PDF has ${pageCount} pages. OCR runs on your device and supports up to ${OCR_MAX_PAGES} pages at a time — split the PDF first, then OCR each part.`);
}

/** Join page texts with clear page markers for the TXT download. */
export function joinOcrText(pages: { page: number; text: string }[]): string {
  return pages.map(p => `--- Page ${p.page} ---\n${p.text.trim()}`).join('\n\n').trim() + '\n';
}

/** Only Latin/WinAnsi words can go into the invisible text layer with a
 * standard font; Urdu/Arabic words stay in the TXT output instead of
 * crashing the PDF writer. */
export const isTextLayerSafe = (text: string) => /^[\x20-\x7E\u00A0-\u00FF]+$/.test(text);

/** Map a word box from rendered-image pixels to PDF points (origin bottom-left). */
export function wordBoxToPdf(word: OcrWord, imageWidth: number, imageHeight: number, pageWidth: number, pageHeight: number) {
  const sx = pageWidth / Math.max(imageWidth, 1);
  const sy = pageHeight / Math.max(imageHeight, 1);
  const height = Math.max((word.bbox.y1 - word.bbox.y0) * sy, 4);
  return {
    x: word.bbox.x0 * sx,
    y: pageHeight - word.bbox.y1 * sy,
    size: Math.min(Math.max(height * 0.85, 4), 72),
    maxWidth: Math.max((word.bbox.x1 - word.bbox.x0) * sx, 4),
  };
}

async function loadPdfJs(name: string, bytes: Uint8Array) {
  const v = validatePdfBytes(bytes, OCR_MAX_BYTES);
  if (!v.valid) throw new Error(`${name}: ${v.error || 'Not a valid PDF file.'}`);
  const pdfjs = await import('pdfjs-dist');
  const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  try {
    return await pdfjs.getDocument({ data: bytes.slice(), useSystemFonts: true }).promise;
  } catch {
    throw new Error(`${name}: this PDF is damaged or password-protected and cannot be OCR'd. Remove the password first, then try again.`);
  }
}

export async function inspectPdfForOcr(name: string, bytes: Uint8Array) {
  const doc = await loadPdfJs(name, bytes);
  const pageCount = doc.numPages;
  await doc.loadingTask.destroy();
  checkOcrLimits(name, bytes.byteLength, pageCount);
  return { pageCount };
}

function ocrAssetBase(): string {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
  return `${window.location.origin}${base}assets/ocr/`;
}

export interface OcrHandle { promise: Promise<OcrResult>; cancel: () => void }

export function ocrPdfFile(
  name: string,
  bytes: Uint8Array,
  language: OcrLanguage,
  onProgress?: (p: OcrProgress) => void,
): OcrHandle {
  let cancelled = false;
  let worker: { terminate: () => Promise<unknown> } | null = null;
  const cancel = () => {
    cancelled = true;
    if (worker) void worker.terminate().catch(() => undefined);
  };
  const promise = (async (): Promise<OcrResult> => {
    const doc = await loadPdfJs(name, bytes);
    const totalPages = doc.numPages;
    try {
      checkOcrLimits(name, bytes.byteLength, totalPages);
      onProgress?.({ stage: 'Loading OCR engine (first use downloads about 6 MB, then it is cached)…', page: 0, totalPages, percent: 2 });
      const Tesseract = await import('tesseract.js');
      const assets = ocrAssetBase();
      let currentPage = 0;
      const created = await Tesseract.createWorker(language, Tesseract.OEM.LSTM_ONLY, {
        workerPath: `${assets}worker.min.js`,
        corePath: assets.replace(/\/$/, ''),
        langPath: `${assets}lang`,
        workerBlobURL: false,
        logger: (m: { status: string; progress: number }) => {
          if (cancelled) return;
          if (m.status === 'recognizing text' && currentPage > 0) {
            const done = (currentPage - 1 + m.progress) / totalPages;
            onProgress?.({
              stage: `Reading page ${currentPage} of ${totalPages}…`,
              page: currentPage, totalPages,
              percent: Math.min(95, 5 + Math.round(done * 90)),
            });
          } else if (m.status.includes('loading') || m.status.includes('initializing')) {
            onProgress?.({ stage: 'Loading OCR engine and language data…', page: 0, totalPages, percent: 3 });
          }
        },
      });
      worker = created as unknown as { terminate: () => Promise<unknown> };
      if (cancelled) throw new Error('OCR cancelled.');
      const pages: OcrPageResult[] = [];
      try {
        for (let p = 1; p <= totalPages; p++) {
          if (cancelled) throw new Error('OCR cancelled.');
          currentPage = p;
          onProgress?.({ stage: `Reading page ${p} of ${totalPages}…`, page: p, totalPages, percent: 5 + Math.round(((p - 1) / totalPages) * 90) });
          const page = await doc.getPage(p);
          const base = page.getViewport({ scale: 1 });
          // ~200 DPI, capped so huge pages cannot exhaust device memory.
          let scale = 200 / 72;
          const pixels = base.width * scale * base.height * scale;
          if (pixels > 16_000_000) scale *= Math.sqrt(16_000_000 / pixels);
          const viewport = page.getViewport({ scale });
          const canvas = document.createElement('canvas');
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('Your browser could not create an image canvas for OCR.');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvas, canvasContext: ctx, viewport } as never).promise;
          if (cancelled) throw new Error('OCR cancelled.');
          const { data } = await created.recognize(canvas, {}, { blocks: true });
          const words: OcrWord[] = [];
          for (const block of data.blocks || []) {
            for (const para of block.paragraphs || []) {
              for (const line of para.lines || []) {
                for (const w of line.words || []) {
                  if (w.text.trim()) words.push({ text: w.text, confidence: w.confidence, bbox: w.bbox });
                }
              }
            }
          }
          pages.push({
            page: p, text: data.text || '', words,
            width: canvas.width, height: canvas.height,
            confidence: typeof data.confidence === 'number' ? data.confidence : 0,
          });
        }
      } finally {
        await created.terminate().catch(() => undefined);
        worker = null;
      }
      if (cancelled) throw new Error('OCR cancelled.');
      const text = joinOcrText(pages);
      if (!pages.some(pg => pg.text.trim())) {
        throw new Error('No readable text was found in this PDF. OCR works best on clear, straight, high-contrast scans — try a sharper scan, or check the language matches the document.');
      }
      onProgress?.({ stage: 'Building searchable PDF…', page: totalPages, totalPages, percent: 97 });
      // Searchable PDF: original pages + invisible OCR text layer.
      const out = await PDFDocument.load(bytes, { ignoreEncryption: false });
      const font = await out.embedFont(StandardFonts.Helvetica);
      pages.forEach((pg, i) => {
        const page = out.getPage(i);
        const { width, height } = page.getSize();
        for (const word of pg.words) {
          if (!isTextLayerSafe(word.text)) continue;
          const box = wordBoxToPdf(word, pg.width, pg.height, width, height);
          try {
            page.drawText(word.text, {
              x: box.x, y: box.y, size: box.size, font,
              color: rgb(0, 0, 0), opacity: 0, maxWidth: box.maxWidth,
            });
          } catch { /* skip a word the standard font cannot encode */ }
        }
      });
      out.setProducer('ToolsCresta OCR PDF');
      const pdfData = await out.save({ useObjectStreams: true });
      const check = await PDFDocument.load(pdfData);
      if (check.getPageCount() !== totalPages) throw new Error('The searchable PDF could not be verified. Please try again.');
      onProgress?.({ stage: 'Done', page: totalPages, totalPages, percent: 100 });
      return {
        pdfName: ocrPdfName(name), pdfData,
        txtName: ocrTxtName(name), text,
        pages, pageCount: totalPages, language,
      };
    } finally {
      await doc.loadingTask.destroy().catch(() => undefined);
    }
  })();
  return { promise, cancel };
}
