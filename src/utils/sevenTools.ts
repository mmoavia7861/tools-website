/**
 * Seven PDF tools, entirely in the browser:
 * Watermark, Add Page Numbers, Crop, HTML to PDF, Repair, Compare, Redact.
 * No file is uploaded for any of them.
 */
import { PDFDocument, StandardFonts, rgb, degrees } from 'pdf-lib';
import { validatePdfBytes } from './pdf';
import { baseName } from './pdfToJpg';

export const SEVEN_MAX_BYTES = 25 * 1024 * 1024;
export const SEVEN_MAX_PAGES = 200;

type Progress = (done: number, total: number) => void;
export interface PdfResult { data: Uint8Array; fileName: string; pageCount: number; summary: string }

async function load(name: string, bytes: Uint8Array, allowDamaged = false) {
  const v = validatePdfBytes(bytes, SEVEN_MAX_BYTES);
  if (!v.valid && !allowDamaged) throw new Error(`${name}: ${v.error || 'Not a valid PDF file.'}`);
  try {
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: false, throwOnInvalidObject: false });
    if (doc.isEncrypted) throw new Error('encrypted');
    if (doc.getPageCount() === 0) throw new Error('empty');
    if (doc.getPageCount() > SEVEN_MAX_PAGES) throw new Error(`${name}: this PDF has ${doc.getPageCount()} pages. This tool supports up to ${SEVEN_MAX_PAGES} pages at a time.`);
    return doc;
  } catch (e) {
    if (e instanceof Error && e.message.includes('pages')) throw e;
    throw new Error(`${name}: this PDF is damaged or password-protected. Remove the password first, or try Repair PDF for a damaged file.`);
  }
}
async function finish(doc: PDFDocument, fileName: string, producer: string, summary: string): Promise<PdfResult> {
  doc.setProducer(producer);
  const data = await doc.save({ useObjectStreams: true });
  const check = await PDFDocument.load(data);
  if (check.getPageCount() !== doc.getPageCount()) throw new Error('The output PDF could not be verified. Please try again.');
  return { data, fileName, pageCount: doc.getPageCount(), summary };
}
const tick = async (i: number) => { if (i % 25 === 24) await new Promise(r => setTimeout(r, 0)); };

/** WinAnsi (pdf-lib standard fonts) cannot encode Urdu/Arabic/emoji. */
export const needsCanvasText = (text: string) => /[^\x20-\x7E\xA0-\xFF]/.test(text);

/** Render text (any script) to a transparent PNG via canvas, browser only. */
async function renderTextPng(text: string, fontPx: number, color: string, bold = false): Promise<{ bytes: Uint8Array; width: number; height: number } | null> {
  if (typeof document === 'undefined') return null;
  const scale = 3;
  const measure = document.createElement('canvas').getContext('2d');
  if (!measure) return null;
  const font = `${bold ? '700 ' : ''}${fontPx * scale}px system-ui, "Noto Nastaliq Urdu", sans-serif`;
  measure.font = font;
  const w = Math.max(1, Math.ceil(measure.measureText(text).width) + 8 * scale);
  const h = Math.ceil(fontPx * scale * 1.9);
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.font = font; ctx.fillStyle = color; ctx.textBaseline = 'middle';
  ctx.fillText(text, 4 * scale, h / 2);
  const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/png'));
  if (!blob) return null;
  return { bytes: new Uint8Array(await blob.arrayBuffer()), width: w / scale, height: h / scale };
}

// ------------------------------------------------------------ Watermark
export async function watermarkPdf(name: string, bytes: Uint8Array, text: string, opacity: number, angle: number, image?: { bytes: Uint8Array; type: string } | null, onProgress?: Progress): Promise<PdfResult> {
  if (!image && !text.trim()) throw new Error('Type watermark text or choose a watermark image first.');
  const doc = await load(name, bytes);
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  let embedded = null as Awaited<ReturnType<typeof doc.embedPng>> | null;
  if (image) {
    try { embedded = image.type.includes('png') ? await doc.embedPng(image.bytes) : await doc.embedJpg(image.bytes); }
    catch { throw new Error('That watermark image could not be read. Use a PNG or JPG image.'); }
  }
  const pages = doc.getPages();
  for (let i = 0; i < pages.length; i++) {
    const page = pages[i]; const { width, height } = page.getSize();
    if (embedded) {
      const w = width * 0.5; const h = w * embedded.height / embedded.width;
      page.drawImage(embedded, { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h, opacity, rotate: degrees(angle) });
    } else if (needsCanvasText(text)) {
      const size = Math.max(24, Math.min(72, width / Math.max(6, text.length) * 1.6));
      const rendered = await renderTextPng(text, size, '#8c8c8c', true);
      if (!rendered) throw new Error('That watermark text could not be rendered in this browser. Try English text or a watermark image.');
      const img = await doc.embedPng(rendered.bytes);
      const w = Math.min(rendered.width, width * 0.85);
      const h = w * rendered.height / rendered.width;
      page.drawImage(img, { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h, opacity, rotate: degrees(angle) });
    } else {
      const size = Math.max(24, Math.min(72, width / Math.max(6, text.length) * 1.6));
      const tw = font.widthOfTextAtSize(text, size);
      page.drawText(text, { x: (width - tw) / 2, y: height / 2, size, font, color: rgb(0.55, 0.55, 0.55), opacity, rotate: degrees(angle) });
    }
    onProgress?.(i + 1, pages.length); await tick(i);
  }
  return finish(doc, `${baseName(name)}-watermarked.pdf`, 'ToolsCresta Watermark PDF', `Watermark added to ${pages.length} ${pages.length === 1 ? 'page' : 'pages'}`);
}

// ------------------------------------------------------------ Page numbers
export type NumberPosition = 'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-center' | 'top-right';
export async function addPageNumbers(name: string, bytes: Uint8Array, position: NumberPosition, format: string, startAt: number, onProgress?: Progress): Promise<PdfResult> {
  const doc = await load(name, bytes);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  for (let i = 0; i < pages.length; i++) {
    const page = pages[i]; const { width, height } = page.getSize();
    const label = format.replaceAll('{n}', String(startAt + i)).replaceAll('{total}', String(pages.length));
    const size = 11;
    const y = position.startsWith('top') ? height - 30 : 24;
    if (needsCanvasText(label)) {
      const rendered = await renderTextPng(label, size, '#404040');
      if (!rendered) throw new Error('That page-number format could not be rendered in this browser. Try a format like Page {n} of {total}.');
      const img = await doc.embedPng(rendered.bytes);
      const x = position.endsWith('center') ? (width - rendered.width) / 2 : position.endsWith('right') ? width - rendered.width - 36 : 36;
      page.drawImage(img, { x, y: y - rendered.height / 2 + size / 2, width: rendered.width, height: rendered.height });
    } else {
      const tw = font.widthOfTextAtSize(label, size);
      const x = position.endsWith('center') ? (width - tw) / 2 : position.endsWith('right') ? width - tw - 36 : 36;
      page.drawText(label, { x, y, size, font, color: rgb(0.25, 0.25, 0.25) });
    }
    onProgress?.(i + 1, pages.length); await tick(i);
  }
  return finish(doc, `${baseName(name)}-numbered.pdf`, 'ToolsCresta Add Page Numbers', `Page numbers added to ${pages.length} pages`);
}

// ------------------------------------------------------------ Crop
export async function cropPdf(name: string, bytes: Uint8Array, margins: { top: number; bottom: number; left: number; right: number }, onProgress?: Progress): Promise<PdfResult> {
  const { top, bottom, left, right } = margins;
  if ([top, bottom, left, right].some(v => v < 0 || v > 45)) throw new Error('Each margin must be between 0% and 45% of the page.');
  if (left + right >= 90 || top + bottom >= 90) throw new Error('Those margins leave almost no page. Reduce them.');
  const doc = await load(name, bytes);
  const pages = doc.getPages();
  for (let i = 0; i < pages.length; i++) {
    const page = pages[i]; const { width, height } = page.getSize();
    const x = width * left / 100, y = height * bottom / 100;
    const w = width * (1 - (left + right) / 100), h = height * (1 - (top + bottom) / 100);
    page.setCropBox(x, y, w, h); page.setMediaBox(x, y, w, h);
    onProgress?.(i + 1, pages.length); await tick(i);
  }
  return finish(doc, `${baseName(name)}-cropped.pdf`, 'ToolsCresta Crop PDF', `Cropped ${pages.length} pages`);
}

// ------------------------------------------------------------ HTML to PDF
export function htmlToLines(html: string): { text: string; heading: boolean }[] {
  const clean = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
  const withBreaks = clean
    .replace(/<h([1-3])[^>]*>/gi, '\n## ').replace(/<\/h[1-3]>/gi, '\n')
    .replace(/<li[^>]*>/gi, '\n• ').replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|section|article)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  return withBreaks.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean)
    .map(l => l.startsWith('## ') ? { text: l.slice(3), heading: true } : { text: l, heading: false });
}
export const HTML_MAX_CHARS = 500_000;
export async function htmlToPdf(html: string, onProgress?: Progress): Promise<PdfResult> {
  if (!html.trim()) throw new Error('Paste some HTML or type text first.');
  if (html.length > HTML_MAX_CHARS) throw new Error(`That text is too long (${html.length.toLocaleString()} characters). This tool accepts up to ${HTML_MAX_CHARS.toLocaleString()} characters at a time.`);
  const lines = htmlToLines(html);
  if (!lines.length) throw new Error('No readable text was found in that HTML.');
  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const W = 595.28, H = 841.89, M = 48;
  let page = doc.addPage([W, H]); let y = H - M;
  const wrap = (text: string, font: typeof regular, size: number) => {
    const words = text.split(' '); const out: string[] = []; let cur = '';
    for (const w of words) { const t = cur ? `${cur} ${w}` : w; if (font.widthOfTextAtSize(t, size) > W - M * 2 && cur) { out.push(cur); cur = w; } else cur = t; }
    if (cur) out.push(cur); return out;
  };
  for (let i = 0; i < lines.length; i++) {
    const { text, heading } = lines[i];
    const font = heading ? bold : regular; const size = heading ? 17 : 11.5;
    // Non-Latin lines (Urdu/Arabic/emoji) render via canvas so nothing is
    // silently dropped; Latin lines stay selectable text.
    const parts = needsCanvasText(text) ? [text] : wrap(text, font, size);
    for (const part of parts) {
      if (y < M + size) { page = doc.addPage([W, H]); y = H - M; }
      if (part.trim() && needsCanvasText(part)) {
        const rendered = await renderTextPng(part, size, '#1f2430', heading);
        if (!rendered) throw new Error('That text could not be rendered in this browser. Try removing special characters and converting again.');
        const img = await doc.embedPng(rendered.bytes);
        const w = Math.min(rendered.width, W - M * 2);
        const h = w * rendered.height / rendered.width;
        page.drawImage(img, { x: W - M - w, y: y - h / 2 + size / 2, width: w, height: h });
      } else if (part.trim()) {
        page.drawText(part, { x: M, y, size, font, color: rgb(0.12, 0.14, 0.18) });
      }
      y -= size * 1.45;
    }
    y -= heading ? 8 : 5;
    onProgress?.(i + 1, lines.length); await tick(i);
  }
  return finish(doc, 'html-to-pdf.pdf', 'ToolsCresta HTML to PDF', `PDF created — ${doc.getPageCount()} ${doc.getPageCount() === 1 ? 'page' : 'pages'}`);
}

// ------------------------------------------------------------ Repair
export async function repairPdf(name: string, bytes: Uint8Array, onProgress?: Progress): Promise<PdfResult> {
  if (bytes.length > SEVEN_MAX_BYTES) throw new Error(`${name}: this file is ${(bytes.length / 1024 / 1024).toFixed(1)} MB. Repair supports up to 25 MB at a time.`);
  if (!new TextDecoder('latin1').decode(bytes.slice(0, 1024)).includes('%PDF-')) throw new Error(`${name}: this is not a PDF file, so there is nothing to repair.`);
  // Rebuild: copy every readable page into a fresh document (new xref).
  let source: PDFDocument;
  try { source = await PDFDocument.load(bytes, { ignoreEncryption: false, throwOnInvalidObject: false }); }
  catch { throw new Error(`${name}: this file is too damaged to open, or it is password-protected. Repair cannot recover a file whose pages cannot be read at all.`); }
  if (source.isEncrypted) throw new Error(`${name}: this PDF is password-protected. Remove the password first, then repair it.`);
  const total = source.getPageCount();
  if (total === 0) throw new Error(`${name}: no readable pages were found in this file.`);
  if (total > SEVEN_MAX_PAGES) throw new Error(`${name}: this PDF has ${total} pages. Repair supports up to ${SEVEN_MAX_PAGES} pages at a time.`);
  const out = await PDFDocument.create();
  let recovered = 0;
  for (let i = 0; i < total; i++) {
    try { const [p] = await out.copyPages(source, [i]); out.addPage(p); recovered++; } catch { /* skip unreadable page */ }
    onProgress?.(i + 1, total); await tick(i);
  }
  if (!recovered) throw new Error(`${name}: no pages could be recovered from this file.`);
  return finish(out, `${baseName(name)}-repaired.pdf`, 'ToolsCresta Repair PDF',
    recovered === total ? `Repaired — all ${total} pages recovered into a clean PDF` : `Repaired — ${recovered} of ${total} pages recovered`);
}

// ------------------------------------------------------------ Compare
export interface CompareResult { pagesA: number; pagesB: number; changedPages: number[]; addedWords: string[]; removedWords: string[]; identical: boolean }
async function pdfWords(bytes: Uint8Array): Promise<{ pages: number; perPage: string[][] }> {
  const pdfjs = await import('pdfjs-dist');
  const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const doc = await pdfjs.getDocument({ data: bytes.slice(), useSystemFonts: true }).promise;
  try {
    if (doc.numPages > SEVEN_MAX_PAGES) throw new Error(`too-many-pages:${doc.numPages}`);
    const perPage: string[][] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const tc = await page.getTextContent();
      perPage.push(tc.items.map((it: unknown) => (it as { str?: string }).str || '').join(' ').split(/\s+/).filter(Boolean));
    }
    return { pages: doc.numPages, perPage };
  } finally {
    await doc.loadingTask.destroy().catch(() => undefined);
  }
}
export function diffWords(a: string[], b: string[]): { added: string[]; removed: string[] } {
  const count = (arr: string[]) => { const m = new Map<string, number>(); arr.forEach(w => m.set(w, (m.get(w) || 0) + 1)); return m; };
  const ma = count(a), mb = count(b); const added: string[] = [], removed: string[] = [];
  mb.forEach((n, w) => { for (let i = 0; i < n - (ma.get(w) || 0); i++) added.push(w); });
  ma.forEach((n, w) => { for (let i = 0; i < n - (mb.get(w) || 0); i++) removed.push(w); });
  return { added, removed };
}
export async function comparePdfs(nameA: string, bytesA: Uint8Array, nameB: string, bytesB: Uint8Array, onProgress?: Progress): Promise<CompareResult> {
  for (const [n, b] of [[nameA, bytesA], [nameB, bytesB]] as const) {
    const v = validatePdfBytes(b, SEVEN_MAX_BYTES);
    if (!v.valid) throw new Error(`${n}: ${v.error || 'Not a valid PDF file.'}`);
  }
  const read = async (n: string, bytes: Uint8Array) => {
    try { return await pdfWords(bytes); }
    catch (e) {
      if (e instanceof Error && e.message.startsWith('too-many-pages:')) {
        throw new Error(`${n}: this PDF has ${e.message.split(':')[1]} pages. Compare supports up to ${SEVEN_MAX_PAGES} pages per file.`);
      }
      throw new Error(`${n}: this PDF is damaged or password-protected and cannot be compared. Remove the password first, or try Repair PDF.`);
    }
  };
  const a = await read(nameA, bytesA); onProgress?.(1, 2);
  const b = await read(nameB, bytesB); onProgress?.(2, 2);
  const changed: number[] = [];
  const max = Math.max(a.pages, b.pages);
  for (let i = 0; i < max; i++) {
    if ((a.perPage[i] || []).join(' ') !== (b.perPage[i] || []).join(' ')) changed.push(i + 1);
  }
  const { added, removed } = diffWords(a.perPage.flat(), b.perPage.flat());
  return { pagesA: a.pages, pagesB: b.pages, changedPages: changed, addedWords: added.slice(0, 200), removedWords: removed.slice(0, 200), identical: changed.length === 0 && a.pages === b.pages };
}

// ------------------------------------------------------------ Redact
export interface RedactBox { page: number; x: number; y: number; w: number; h: number } // fractions 0-1, y from top
export async function redactPdf(name: string, bytes: Uint8Array, boxes: RedactBox[], onProgress?: Progress): Promise<PdfResult> {
  if (!boxes.length) throw new Error('Draw at least one black box over the part to hide first.');
  const doc = await load(name, bytes);
  const pages = doc.getPages();
  // Flatten redacted pages to images so hidden text is truly gone.
  const pdfjs = await import('pdfjs-dist');
  const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const src = await pdfjs.getDocument({ data: bytes.slice(), useSystemFonts: true }).promise;
  const redactedPages = new Set(boxes.map(b => b.page));
  const out = await PDFDocument.create();
  for (let i = 0; i < pages.length; i++) {
    if (!redactedPages.has(i + 1)) {
      const [p] = await out.copyPages(doc, [i]); out.addPage(p);
    } else {
      const page = await src.getPage(i + 1);
      const viewport = page.getViewport({ scale: 2 });
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width; canvas.height = viewport.height;
      const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Your browser could not render this page for redaction.');
      await page.render({ canvasContext: ctx, viewport, canvas } as never).promise;
      ctx.fillStyle = '#000';
      for (const box of boxes.filter(b => b.page === i + 1)) {
        ctx.fillRect(box.x * canvas.width, box.y * canvas.height, box.w * canvas.width, box.h * canvas.height);
      }
      const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/jpeg', 0.92));
      if (!blob) throw new Error('Your browser could not create the redacted page.');
      const img = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
      const { width, height } = pages[i].getSize();
      const np = out.addPage([width, height]);
      np.drawImage(img, { x: 0, y: 0, width, height });
    }
    onProgress?.(i + 1, pages.length); await tick(i);
  }
  await src.loadingTask.destroy().catch(() => undefined);
  return finish(out, `${baseName(name)}-redacted.pdf`, 'ToolsCresta Redact PDF',
    `Redacted ${boxes.length} ${boxes.length === 1 ? 'area' : 'areas'} on ${redactedPages.size} ${redactedPages.size === 1 ? 'page' : 'pages'} — hidden text removed`);
}
