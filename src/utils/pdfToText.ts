/**
 * PDF to Text extraction, entirely in the visitor's browser (pdf.js).
 * Reads the selectable text layer only — a scanned PDF has no text layer,
 * so it is reported honestly and pointed at the OCR PDF tool instead of
 * returning an empty box.
 */

export const PDF_TO_TEXT_MAX_PAGES = 200;
export const PDF_TO_TEXT_MAX_BYTES = 50 * 1024 * 1024;

export interface PdfTextItemLike {
  str: string;
  transform: number[]; // [a,b,c,d,x,y] in PDF points, y from bottom
  width: number;
  height: number;
  hasEOL?: boolean;
}

export interface ExtractedPage { page: number; text: string }
export interface PdfTextResult {
  pages: ExtractedPage[];
  pageCount: number;
  selectedPages: number[];
  text: string;
  wordCount: number;
  charCount: number;
  /** Selected pages with no selectable text at all. */
  emptyPages: number[];
  /** True when no selected page had any text layer (scanned PDF). */
  scanned: boolean;
}

const baseName = (n: string) =>
  n.replace(/\.pdf$/i, '').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'document';
export const pdfTextTxtName = (n: string) => `${baseName(n)}.txt`;

export function checkPdfToTextLimits(name: string, byteLength: number, pageCount: number): void {
  if (byteLength > PDF_TO_TEXT_MAX_BYTES) {
    throw new Error(`${name}: this PDF is larger than 50 MB. PDF to Text supports up to 50 MB and ${PDF_TO_TEXT_MAX_PAGES} pages at a time — split the PDF first, then extract each part.`);
  }
  if (!pageCount) throw new Error(`${name}: this PDF has no pages.`);
  if (pageCount > PDF_TO_TEXT_MAX_PAGES) {
    throw new Error(`${name}: this PDF has ${pageCount} pages. PDF to Text supports up to ${PDF_TO_TEXT_MAX_PAGES} pages at a time so your browser stays responsive — split the PDF first, then extract each part.`);
  }
}

/** Parse "all", "3", "1-3, 5, 8-10" into sorted unique 1-based pages. */
export function parsePageRange(input: string, pageCount: number): number[] {
  const raw = input.trim().toLowerCase();
  if (!raw || raw === 'all') return Array.from({ length: pageCount }, (_, i) => i + 1);
  const pages = new Set<number>();
  for (const part of raw.split(',')) {
    const piece = part.trim();
    if (!piece) continue;
    const match = piece.match(/^(\d+)\s*(?:-\s*(\d+))?$/);
    if (!match) throw new Error(`"${piece}" is not a valid page or range. Use pages like 1-3, 5 or leave it as "all".`);
    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : start;
    if (start < 1 || end < start || end > pageCount) {
      throw new Error(`Pages ${piece} are outside this PDF (it has ${pageCount} ${pageCount === 1 ? 'page' : 'pages'}).`);
    }
    for (let p = start; p <= end; p++) pages.add(p);
  }
  if (!pages.size) throw new Error('Choose at least one page, or leave the range as "all".');
  return [...pages].sort((a, b) => a - b);
}

/**
 * Group pdf.js text items into lines by their y position, then join lines
 * top-to-bottom, inserting a blank line where the vertical gap looks like
 * a paragraph break. This keeps reading order instead of one long line.
 */
export function groupTextItems(items: PdfTextItemLike[]): string {
  const usable = items.filter(item => item.str && item.str.trim().length > 0);
  if (!usable.length) return '';
  interface Line { y: number; height: number; parts: { x: number; width: number; str: string }[] }
  const lines: Line[] = [];
  // Top of page first: larger y (from bottom) comes first.
  const sorted = [...usable].sort((a, b) => (b.transform[5] - a.transform[5]) || (a.transform[4] - b.transform[4]));
  for (const item of sorted) {
    const y = item.transform[5];
    const height = Math.max(1, Math.abs(item.height) || Math.abs(item.transform[3]) || 10);
    const line = lines.find(l => Math.abs(l.y - y) <= Math.max(2, Math.min(l.height, height) * 0.5));
    if (line) {
      line.parts.push({ x: item.transform[4], width: item.width, str: item.str });
      line.height = Math.max(line.height, height);
    } else {
      lines.push({ y, height, parts: [{ x: item.transform[4], width: item.width, str: item.str }] });
    }
  }
  lines.sort((a, b) => b.y - a.y);
  const out: string[] = [];
  let prev: Line | null = null;
  for (const line of lines) {
    const parts = line.parts.sort((a, b) => a.x - b.x);
    let text = '';
    let cursor: number | null = null;
    for (const part of parts) {
      if (cursor !== null) {
        const gap = part.x - cursor;
        // A real word gap in the layout becomes one space; items that
        // already carry their own spaces are not doubled.
        if (gap > line.height * 0.22 && !text.endsWith(' ') && !part.str.startsWith(' ')) text += ' ';
      }
      text += part.str;
      cursor = part.x + part.width;
    }
    text = text.replace(/[ \t]+/g, ' ').trim();
    if (!text) continue;
    if (prev) {
      const gap = prev.y - line.y;
      if (gap > Math.max(prev.height, line.height) * 1.9) out.push('');
    }
    out.push(text);
    prev = line;
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function countWords(text: string): number {
  const words = text.replace(/— Page \d+ —/g, ' ').match(/\S+/g);
  return words ? words.length : 0;
}

export function joinExtractedText(pages: ExtractedPage[]): string {
  return pages.map(p => `— Page ${p.page} —\n${p.text.trim()}`).join('\n\n').trim() + '\n';
}

function friendlyPdfError(name: string, err: unknown): Error {
  const message = err instanceof Error ? err.message : String(err);
  const errName = err instanceof Error ? err.name : '';
  if (errName === 'PasswordException' || /password|encrypted/i.test(message)) {
    return new Error(`${name}: this PDF is password-protected, so its text cannot be read. Remove the password in your PDF reader first (or use Unlock PDF with the password you know), then try again. ToolsCresta never asks for your PDF password.`);
  }
  if (/invalid|corrupt|damaged|missing.*pdf|not a pdf/i.test(message)) {
    return new Error(`${name}: this file could not be read as a PDF. It may be damaged or not a real PDF.`);
  }
  return new Error(`${name}: the text could not be extracted from this PDF. It may be damaged — try opening it in your PDF reader to check.`);
}

interface PdfJsLike {
  getDocument: (opts: { data: Uint8Array; useSystemFonts?: boolean }) => {
    promise: Promise<{
      numPages: number;
      getPage: (n: number) => Promise<{
        getTextContent: () => Promise<{ items: unknown[] }>;
      }>;
      loadingTask: { destroy: () => Promise<void> };
    }>;
  };
}

/** Core extraction with an injected pdf.js, so unit tests can run it in Node. */
export async function extractPdfTextWith(
  pdfjs: PdfJsLike,
  name: string,
  bytes: Uint8Array,
  rangeInput = 'all',
  onProgress?: (done: number, total: number) => void,
): Promise<PdfTextResult> {
  if (bytes.byteLength > PDF_TO_TEXT_MAX_BYTES) checkPdfToTextLimits(name, bytes.byteLength, 1);
  let doc;
  try {
    doc = await pdfjs.getDocument({ data: bytes.slice(), useSystemFonts: true }).promise;
  } catch (err) {
    throw friendlyPdfError(name, err);
  }
  try {
    checkPdfToTextLimits(name, bytes.byteLength, doc.numPages);
    const selectedPages = parsePageRange(rangeInput, doc.numPages);
    const pages: ExtractedPage[] = [];
    for (const [index, pageNumber] of selectedPages.entries()) {
      const page = await doc.getPage(pageNumber);
      const content = await page.getTextContent();
      const items = (content.items as PdfTextItemLike[]).filter(
        item => item && typeof item.str === 'string' && Array.isArray(item.transform),
      );
      pages.push({ page: pageNumber, text: groupTextItems(items) });
      onProgress?.(index + 1, selectedPages.length);
    }
    const emptyPages = pages.filter(p => !p.text.trim()).map(p => p.page);
    const text = joinExtractedText(pages);
    return {
      pages,
      pageCount: doc.numPages,
      selectedPages,
      text,
      wordCount: countWords(text),
      charCount: text.replace(/— Page \d+ —/g, '').replace(/\s/g, '').length,
      emptyPages,
      scanned: emptyPages.length === pages.length,
    };
  } finally {
    await doc.loadingTask.destroy().catch(() => undefined);
  }
}

async function loadPdfJs(): Promise<PdfJsLike> {
  const pdfjs = await import('pdfjs-dist');
  const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  return pdfjs as unknown as PdfJsLike;
}

export async function inspectPdfForText(name: string, bytes: Uint8Array): Promise<{ pageCount: number }> {
  if (bytes.byteLength > PDF_TO_TEXT_MAX_BYTES) checkPdfToTextLimits(name, bytes.byteLength, 1);
  const pdfjs = await loadPdfJs();
  let doc;
  try {
    doc = await pdfjs.getDocument({ data: bytes.slice(), useSystemFonts: true }).promise;
  } catch (err) {
    throw friendlyPdfError(name, err);
  }
  try {
    checkPdfToTextLimits(name, bytes.byteLength, doc.numPages);
    return { pageCount: doc.numPages };
  } finally {
    await doc.loadingTask.destroy().catch(() => undefined);
  }
}

export async function extractPdfText(
  name: string,
  bytes: Uint8Array,
  rangeInput = 'all',
  onProgress?: (done: number, total: number) => void,
): Promise<PdfTextResult> {
  const pdfjs = await loadPdfJs();
  return extractPdfTextWith(pdfjs, name, bytes, rangeInput, onProgress);
}
