/**
 * AI PDF Summarizer + Chat with PDF — text preparation in the browser.
 *
 * The PDF file itself never leaves the device: text is extracted here with
 * pdf.js, and only the selected excerpts (capped, see AI_PDF_MAX_CHARS) are
 * sent to the Worker, which calls Gemini with the secret key. Long documents
 * are sampled honestly: a summary reads evenly spaced excerpts from the
 * whole document, and a chat question reads the chunks that actually match
 * the question's words, so the free AI quota is spent on relevant text.
 */
import { validatePdfBytes } from './pdf';

export const AI_PDF_MAX_BYTES = 25 * 1024 * 1024;
export const AI_PDF_MAX_PAGES = 100;
/** Hard cap on characters sent to the AI in one request (free-quota guard). */
export const AI_PDF_MAX_CHARS = 48000;
/** Below this much extracted text the PDF is treated as scanned/image-only. */
export const AI_PDF_MIN_CHARS = 200;
/** Plan limits (PDF 7.1/7.2): separate tools, separate daily limits. */
export const AI_SUMMARIZER_DAILY_LIMIT = 5;
export const CHAT_PDF_DAILY_LIMIT = 10;
export const AI_SUMMARIZER_MAX_CHARS = 30000;
export const AI_SUMMARIZER_MAX_PAGES = 50;
export const CHAT_PDF_MAX_PAGES = 100;
/** @deprecated combined-tool limit; kept for older imports. */
export const AI_PDF_DAILY_LIMIT = CHAT_PDF_DAILY_LIMIT;

export interface AiPdfPage { page: number; text: string }
export interface AiPdfDocument {
  name: string;
  pageCount: number;
  pages: AiPdfPage[];
  totalChars: number;
  /** True when almost no selectable text was found (scanned PDF). */
  scanned: boolean;
}

export function cleanPageText(raw: string): string {
  return raw
    .replace(/­/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function checkAiPdfLimits(
  name: string, byteLength: number, pageCount: number, maxPages = AI_PDF_MAX_PAGES,
): void {
  if (byteLength > AI_PDF_MAX_BYTES) {
    throw new Error(`${name}: this PDF is larger than 25 MB. The AI summarizer supports up to 25 MB — compress or split the PDF first.`);
  }
  if (!pageCount) throw new Error(`${name}: this PDF has no pages.`);
  if (pageCount > maxPages) {
    throw new Error(`${name}: this PDF has ${pageCount} pages. This tool reads up to ${maxPages} pages at a time — split the PDF first, then use each part.`);
  }
}

/** Extract selectable text page by page in the browser. Nothing is uploaded. */
export async function extractPdfText(
  name: string,
  bytes: Uint8Array,
  onProgress?: (page: number, totalPages: number) => void,
  maxPages = AI_PDF_MAX_PAGES,
): Promise<AiPdfDocument> {
  const v = validatePdfBytes(bytes, AI_PDF_MAX_BYTES);
  if (!v.valid) throw new Error(`${name}: ${v.error || 'Not a valid PDF file.'}`);
  const pdfjs = await import('pdfjs-dist');
  const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  let doc;
  try {
    doc = await pdfjs.getDocument({ data: bytes.slice(), useSystemFonts: true }).promise;
  } catch {
    throw new Error(`${name}: this PDF is damaged or password-protected and cannot be read. Remove the password first, then try again.`);
  }
  try {
    checkAiPdfLimits(name, bytes.byteLength, doc.numPages, maxPages);
    const pages: AiPdfPage[] = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      let text = '';
      for (const item of content.items) {
        if ('str' in item) text += item.str + (item.hasEOL ? '\n' : ' ');
      }
      pages.push({ page: p, text: cleanPageText(text) });
      onProgress?.(p, doc.numPages);
    }
    const totalChars = pages.reduce((sum, p) => sum + p.text.length, 0);
    return { name, pageCount: doc.numPages, pages, totalChars, scanned: totalChars < AI_PDF_MIN_CHARS };
  } finally {
    await doc.loadingTask.destroy().catch(() => undefined);
  }
}

interface Chunk { page: number; index: number; text: string }

const CHUNK_CHARS = 3000;

export function chunkPages(pages: AiPdfPage[]): Chunk[] {
  const chunks: Chunk[] = [];
  let index = 0;
  for (const { page, text } of pages) {
    if (!text) continue;
    for (let start = 0; start < text.length; start += CHUNK_CHARS) {
      chunks.push({ page, index: index++, text: text.slice(start, start + CHUNK_CHARS) });
    }
  }
  return chunks;
}

function formatChunks(chunks: Chunk[]): string {
  return chunks.map(c => `[Page ${c.page}]\n${c.text}`).join('\n\n');
}

export interface ExcerptResult {
  text: string;
  /** True when the whole document fit; false when excerpts were sampled. */
  complete: boolean;
  pagesUsed: number[];
}

/**
 * Summary excerpts: the whole document when it fits, otherwise evenly
 * spaced chunks from start to end so the summary covers the full document,
 * not just its first pages.
 */
export function summaryExcerpts(pages: AiPdfPage[], maxChars = AI_PDF_MAX_CHARS): ExcerptResult {
  const chunks = chunkPages(pages);
  const total = chunks.reduce((s, c) => s + c.text.length, 0);
  if (total <= maxChars) {
    return { text: formatChunks(chunks), complete: true, pagesUsed: [...new Set(chunks.map(c => c.page))] };
  }
  // Evenly spaced slots across all chunks, first and last always included,
  // each slot truncated to its share so the cap is never exceeded.
  const slots = Math.max(2, Math.min(chunks.length, Math.floor(maxChars / CHUNK_CHARS) || 2));
  const perSlot = Math.floor(maxChars / slots);
  const picked: Chunk[] = [];
  const seen = new Set<number>();
  for (let s = 0; s < slots; s++) {
    const i = Math.round((s * (chunks.length - 1)) / (slots - 1));
    if (seen.has(i)) continue;
    seen.add(i);
    picked.push({ ...chunks[i], text: chunks[i].text.slice(0, perSlot) });
  }
  return { text: formatChunks(picked), complete: false, pagesUsed: [...new Set(picked.map(c => c.page))] };
}

const STOPWORDS = new Set(('the a an and or of to in is are was were for on with as by at from this that it its be has have had not but what when where which who whom how why can could should would do does did tell me about please pdf document page').split(' '));

export function questionTerms(question: string): string[] {
  return [...new Set(
    question.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/)
      .filter(w => w.length >= 3 && !STOPWORDS.has(w)),
  )].slice(0, 24);
}

/**
 * Chat excerpts: chunks scored by how often the question's words appear in
 * them (whole-word, case-insensitive). The opening chunk is always included
 * for context. Selected chunks are returned in document order so page
 * citations read naturally. No match falls back to the document opening.
 */
export function chatExcerpts(pages: AiPdfPage[], question: string, maxChars = AI_PDF_MAX_CHARS): ExcerptResult {
  const chunks = chunkPages(pages);
  const total = chunks.reduce((s, c) => s + c.text.length, 0);
  if (total <= maxChars) {
    return { text: formatChunks(chunks), complete: true, pagesUsed: [...new Set(chunks.map(c => c.page))] };
  }
  const terms = questionTerms(question);
  const scored = chunks.map(chunk => {
    const hay = ' ' + chunk.text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ') + ' ';
    let score = 0;
    for (const term of terms) {
      let at = hay.indexOf(' ' + term + ' ');
      while (at !== -1) { score++; at = hay.indexOf(' ' + term + ' ', at + term.length); }
    }
    return { chunk, score };
  });
  const ranked = [...scored].sort((a, b) => b.score - a.score || a.chunk.index - b.chunk.index);
  const picked = new Map<number, Chunk>();
  let used = 0;
  const take = (chunk: Chunk) => {
    if (picked.has(chunk.index) || used >= maxChars) return;
    const text = chunk.text.slice(0, maxChars - used);
    if (text.length < 200 && picked.size) return;
    picked.set(chunk.index, { ...chunk, text });
    used += text.length;
  };
  if (chunks.length) take(chunks[0]);
  for (const { chunk, score } of ranked) {
    if (score === 0 && picked.size > 1) break;
    take(chunk);
    if (used >= maxChars) break;
  }
  const ordered = [...picked.values()].sort((a, b) => a.index - b.index);
  return { text: formatChunks(ordered), complete: false, pagesUsed: [...new Set(ordered.map(c => c.page))] };
}

export function countWords(text: string): number {
  const words = text.trim().match(/\S+/g);
  return words ? words.length : 0;
}
