/**
 * PDF to Markdown (plan 5.5): pdf.js text layer rebuilt as Markdown.
 * Heading levels come from font size relative to the body size, bullet
 * and numbered lines become lists, paragraph gaps are kept. Tables come
 * out as plain lines and images are not included — stated on the page.
 * A scanned PDF has no text layer and is reported honestly.
 */

export const PDF_MD_MAX_PAGES = 200;
export const PDF_MD_MAX_BYTES = 50 * 1024 * 1024;

export interface MdTextItem {
  str: string;
  transform: number[];
  width: number;
  height: number;
  fontName?: string;
}

export interface MdLine {
  text: string;
  /** Largest font height on the line, in PDF points. */
  size: number;
  x: number;
  y: number;
  page: number;
}

export interface PdfMarkdownResult {
  markdown: string;
  pageCount: number;
  emptyPages: number[];
  scanned: boolean;
  headingCount: number;
  listItemCount: number;
}

const baseName = (n: string) =>
  n.replace(/\.pdf$/i, '').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'document';
export const pdfMarkdownName = (n: string) => `${baseName(n)}.md`;

export function checkPdfMarkdownLimits(name: string, byteLength: number, pageCount: number): void {
  if (byteLength > PDF_MD_MAX_BYTES) {
    throw new Error(`${name}: this PDF is larger than 50 MB. PDF to Markdown supports up to 50 MB and ${PDF_MD_MAX_PAGES} pages at a time — split the PDF first, then convert each part.`);
  }
  if (!pageCount) throw new Error(`${name}: this PDF has no pages.`);
  if (pageCount > PDF_MD_MAX_PAGES) {
    throw new Error(`${name}: this PDF has ${pageCount} pages. PDF to Markdown supports up to ${PDF_MD_MAX_PAGES} pages at a time so your browser stays responsive — split the PDF first, then convert each part.`);
  }
}

/** Group pdf.js items into lines, keeping each line's font size. */
export function groupMarkdownLines(items: MdTextItem[], page: number): MdLine[] {
  const usable = items.filter(item => item.str && item.str.trim().length > 0);
  interface Raw { y: number; size: number; parts: { x: number; width: number; str: string }[] }
  const lines: Raw[] = [];
  const sorted = [...usable].sort((a, b) => (b.transform[5] - a.transform[5]) || (a.transform[4] - b.transform[4]));
  for (const item of sorted) {
    const y = item.transform[5];
    const size = Math.max(1, Math.abs(item.height) || Math.abs(item.transform[3]) || 10);
    const line = lines.find(l => Math.abs(l.y - y) <= Math.max(2, Math.min(l.size, size) * 0.5));
    if (line) {
      line.parts.push({ x: item.transform[4], width: item.width, str: item.str });
      line.size = Math.max(line.size, size);
    } else {
      lines.push({ y, size, parts: [{ x: item.transform[4], width: item.width, str: item.str }] });
    }
  }
  lines.sort((a, b) => b.y - a.y);
  const out: MdLine[] = [];
  for (const line of lines) {
    const parts = line.parts.sort((a, b) => a.x - b.x);
    let text = '';
    let cursor: number | null = null;
    for (const part of parts) {
      if (cursor !== null) {
        const gap = part.x - cursor;
        if (gap > line.size * 0.22 && !text.endsWith(' ') && !part.str.startsWith(' ')) text += ' ';
      }
      text += part.str;
      cursor = part.x + part.width;
    }
    text = text.replace(/[ \t]+/g, ' ').trim();
    if (text) out.push({ text, size: line.size, x: parts[0].x, y: line.y, page });
  }
  return out;
}

/** Body font size = the size carrying the most characters. */
export function bodyFontSize(lines: MdLine[]): number {
  const weights = new Map<number, number>();
  for (const line of lines) {
    const key = Math.round(line.size * 2) / 2;
    weights.set(key, (weights.get(key) || 0) + line.text.length);
  }
  let best = 11;
  let bestWeight = -1;
  for (const [size, weight] of weights) {
    if (weight > bestWeight) { best = size; bestWeight = weight; }
  }
  return best;
}

export function headingLevel(size: number, body: number, text: string): 0 | 1 | 2 | 3 {
  if (text.length > 140) return 0;
  const ratio = size / Math.max(body, 1);
  if (ratio >= 1.55) return 1;
  if (ratio >= 1.32) return 2;
  if (ratio >= 1.16) return 3;
  return 0;
}

const BULLET = /^[•·▪◦‣\-–—*]\s+/;
const NUMBERED = /^(\d{1,3})[.)]\s+/;

export function escapeMarkdown(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/([`*_[\]])/g, '\\$1')
    .replace(/^([#>\-+])/, '\\$1');
}

/** Lines (all pages, in order) -> Markdown with structure. */
export function linesToMarkdown(lines: MdLine[]): { markdown: string; headingCount: number; listItemCount: number } {
  const body = bodyFontSize(lines);
  const blocks: string[] = [];
  let headingCount = 0;
  let listItemCount = 0;
  let paragraph: string[] = [];
  let list: string[] = [];
  let currentPage = 0;

  const flushParagraph = () => {
    if (paragraph.length) blocks.push(paragraph.join(' '));
    paragraph = [];
  };
  const flushList = () => {
    if (list.length) blocks.push(list.join('\n'));
    list = [];
  };
  const flushAll = () => { flushParagraph(); flushList(); };

  let prev: MdLine | null = null;
  for (const line of lines) {
    if (line.page !== currentPage) {
      flushAll();
      if (currentPage !== 0 || line.page !== 1) blocks.push(`<!-- Page ${line.page} -->`);
      else if (lines.some(l => l.page > 1)) blocks.push(`<!-- Page ${line.page} -->`);
      currentPage = line.page;
      prev = null;
    }
    const level = headingLevel(line.size, body, line.text);
    const bullet = line.text.match(BULLET);
    const numbered = line.text.match(NUMBERED);
    if (level > 0 && !bullet && !numbered) {
      flushAll();
      blocks.push(`${'#'.repeat(level)} ${escapeMarkdown(line.text)}`);
      headingCount++;
    } else if (bullet || numbered) {
      flushParagraph();
      const content = line.text.replace(bullet ? BULLET : NUMBERED, '');
      list.push(numbered ? `${numbered[1]}. ${escapeMarkdown(content)}` : `- ${escapeMarkdown(content)}`);
      listItemCount++;
    } else {
      flushList();
      const gap = prev && prev.page === line.page ? prev.y - line.y : Infinity;
      const wrapped = paragraph.length > 0 && gap <= Math.max(prev?.size || body, line.size) * 1.7;
      if (!wrapped) flushParagraph();
      paragraph.push(escapeMarkdown(line.text));
    }
    prev = line;
  }
  flushAll();
  return { markdown: blocks.join('\n\n').trim() + '\n', headingCount, listItemCount };
}

function friendlyError(name: string, err: unknown): Error {
  const message = err instanceof Error ? err.message : String(err);
  const errName = err instanceof Error ? err.name : '';
  if (errName === 'PasswordException' || /password|encrypted/i.test(message)) {
    return new Error(`${name}: this PDF is password-protected, so it cannot be converted. Remove the password first (or use Unlock PDF with the password you know), then try again. ToolsCresta never asks for your PDF password.`);
  }
  return new Error(`${name}: this file could not be read as a PDF. It may be damaged or not a real PDF.`);
}

interface PdfJsLike {
  getDocument: (opts: { data: Uint8Array; useSystemFonts?: boolean }) => {
    promise: Promise<{
      numPages: number;
      getPage: (n: number) => Promise<{ getTextContent: () => Promise<{ items: unknown[] }> }>;
      loadingTask: { destroy: () => Promise<void> };
    }>;
  };
}

/** Core conversion with an injected pdf.js, so unit tests run in Node. */
export async function convertPdfToMarkdownWith(
  pdfjs: PdfJsLike, name: string, bytes: Uint8Array,
  onProgress?: (done: number, total: number) => void,
): Promise<PdfMarkdownResult> {
  if (bytes.byteLength > PDF_MD_MAX_BYTES) checkPdfMarkdownLimits(name, bytes.byteLength, 1);
  let doc;
  try {
    doc = await pdfjs.getDocument({ data: bytes.slice(), useSystemFonts: true }).promise;
  } catch (err) {
    throw friendlyError(name, err);
  }
  try {
    checkPdfMarkdownLimits(name, bytes.byteLength, doc.numPages);
    const allLines: MdLine[] = [];
    const emptyPages: number[] = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      const items = (content.items as MdTextItem[]).filter(
        item => item && typeof item.str === 'string' && Array.isArray(item.transform),
      );
      const lines = groupMarkdownLines(items, p);
      if (!lines.length) emptyPages.push(p);
      allLines.push(...lines);
      onProgress?.(p, doc.numPages);
    }
    const scanned = emptyPages.length === doc.numPages;
    const { markdown, headingCount, listItemCount } = scanned
      ? { markdown: '', headingCount: 0, listItemCount: 0 }
      : linesToMarkdown(allLines);
    return { markdown, pageCount: doc.numPages, emptyPages, scanned, headingCount, listItemCount };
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

export async function inspectPdfForMarkdown(name: string, bytes: Uint8Array): Promise<{ pageCount: number }> {
  if (bytes.byteLength > PDF_MD_MAX_BYTES) checkPdfMarkdownLimits(name, bytes.byteLength, 1);
  const pdfjs = await loadPdfJs();
  let doc;
  try {
    doc = await pdfjs.getDocument({ data: bytes.slice(), useSystemFonts: true }).promise;
  } catch (err) {
    throw friendlyError(name, err);
  }
  try {
    checkPdfMarkdownLimits(name, bytes.byteLength, doc.numPages);
    return { pageCount: doc.numPages };
  } finally {
    await doc.loadingTask.destroy().catch(() => undefined);
  }
}

export async function convertPdfToMarkdown(
  name: string, bytes: Uint8Array,
  onProgress?: (done: number, total: number) => void,
): Promise<PdfMarkdownResult> {
  const pdfjs = await loadPdfJs();
  return convertPdfToMarkdownWith(pdfjs, name, bytes, onProgress);
}
