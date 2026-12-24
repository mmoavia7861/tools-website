/**
 * Split PDF utility: extract page ranges or split every page into its own
 * PDF, entirely in the browser with pdf-lib. Pages are copied as-is (text
 * stays selectable, nothing is rasterized). Multiple outputs are packed
 * into a real ZIP (stored entries, CRC-32) built here — no upload, no
 * extra dependency.
 */
import { PDFDocument } from 'pdf-lib';
import { validatePdfBytes } from './pdf';

export const SPLIT_MAX_FILE_BYTES = 25 * 1024 * 1024;
export const SPLIT_MAX_PAGES = 500;

export type SplitMode = 'extract' | 'every-page' | 'ranges';

export interface SplitSourceInfo {
  pageCount: number;
}

async function loadSource(name: string, bytes: Uint8Array): Promise<PDFDocument> {
  const validation = validatePdfBytes(bytes, SPLIT_MAX_FILE_BYTES);
  if (!validation.valid) {
    throw new Error(`${name}: ${validation.error || 'Not a valid PDF file.'}`);
  }
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
  } catch {
    throw new Error(`${name}: this PDF is damaged or password-protected and cannot be split. Remove the password first, then try again.`);
  }
  if (doc.isEncrypted) {
    throw new Error(`${name}: this PDF is password-protected. Remove the password first, then split it.`);
  }
  if (doc.getPageCount() === 0) {
    throw new Error(`${name}: this PDF has no pages to split.`);
  }
  if (doc.getPageCount() > SPLIT_MAX_PAGES) {
    throw new Error(`${name}: this PDF has ${doc.getPageCount()} pages. Split supports up to ${SPLIT_MAX_PAGES} pages at a time.`);
  }
  return doc;
}

/** Open one PDF and report its page count, with a clear named error. */
export async function inspectPdfForSplit(name: string, bytes: Uint8Array): Promise<SplitSourceInfo> {
  const doc = await loadSource(name, bytes);
  return { pageCount: doc.getPageCount() };
}

/**
 * Parse a page selection like "1-3, 5, 8-10" into sorted unique 1-based
 * page numbers. Throws a clear message for anything out of range.
 */
export function parsePageSelection(input: string, pageCount: number): number[] {
  const text = input.trim();
  if (!text) throw new Error('Type the pages to extract, for example 1-3, 5.');
  const pages = new Set<number>();
  for (const rawPart of text.split(',')) {
    const part = rawPart.trim();
    if (!part) continue;
    const match = part.match(/^(\d+)\s*(?:-\s*(\d+))?$/);
    if (!match) {
      throw new Error(`"${part}" is not a page or range. Use numbers like 2 or ranges like 2-5, separated by commas.`);
    }
    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : start;
    if (start < 1 || end < start || end > pageCount) {
      throw new Error(`Pages ${part} are outside this PDF, which has ${pageCount} ${pageCount === 1 ? 'page' : 'pages'}.`);
    }
    for (let page = start; page <= end; page++) pages.add(page);
  }
  if (pages.size === 0) throw new Error('Type the pages to extract, for example 1-3, 5.');
  return [...pages].sort((a, b) => a - b);
}

/**
 * Parse split ranges like "1-3; 4-6; 7-10" (semicolons or new lines).
 * Each range becomes its own PDF, in the order typed.
 */
export function parseSplitRanges(input: string, pageCount: number): { start: number; end: number }[] {
  const parts = input.split(/[;\n]/).map(part => part.trim()).filter(Boolean);
  if (parts.length === 0) {
    throw new Error('Type one range per file, for example 1-3; 4-6; 7-10.');
  }
  if (parts.length < 2) {
    throw new Error('Add at least two ranges to split into separate files, or use Extract pages for a single file.');
  }
  return parts.map(part => {
    const match = part.match(/^(\d+)\s*-\s*(\d+)$/) || part.match(/^(\d+)$/);
    if (!match) {
      throw new Error(`"${part}" is not a range. Use ranges like 1-3 separated by semicolons.`);
    }
    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : start;
    if (start < 1 || end < start || end > pageCount) {
      throw new Error(`Range ${part} is outside this PDF, which has ${pageCount} ${pageCount === 1 ? 'page' : 'pages'}.`);
    }
    return { start, end };
  });
}

export interface SplitOutputFile {
  name: string;
  data: Uint8Array;
  pageCount: number;
}

export interface SplitResult {
  files: SplitOutputFile[];
  /** ZIP bytes when there is more than one output file, else null. */
  zipData: Uint8Array | null;
  totalPages: number;
}

const baseName = (name: string) =>
  name.replace(/\.pdf$/i, '').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'document';

async function buildPdf(
  source: PDFDocument,
  pageNumbers: number[],
  title: string
): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  const pages = await out.copyPages(source, pageNumbers.map(page => page - 1));
  for (const page of pages) out.addPage(page);
  out.setTitle(title);
  out.setProducer('ToolsCresta Split PDF');
  const data = await out.save({ useObjectStreams: true });
  const check = await PDFDocument.load(data);
  if (check.getPageCount() !== pageNumbers.length) {
    throw new Error('A split PDF could not be verified. Please try again.');
  }
  return data;
}

/**
 * Split one PDF. Progress reports real output files finished.
 * Every output is reopened and its page count verified before return,
 * so a silent partial split can never be delivered as success.
 */
export async function splitPdfFile(
  name: string,
  bytes: Uint8Array,
  mode: SplitMode,
  selection: string,
  onProgress?: (done: number, total: number) => void
): Promise<SplitResult> {
  const source = await loadSource(name, bytes);
  const pageCount = source.getPageCount();
  const base = baseName(name);

  const jobs: { fileName: string; pages: number[] }[] = [];
  if (mode === 'extract') {
    const pages = parsePageSelection(selection, pageCount);
    jobs.push({ fileName: `${base}-pages-${pages[0]}-${pages[pages.length - 1]}.pdf`, pages });
  } else if (mode === 'every-page') {
    if (pageCount < 2) {
      throw new Error('This PDF has only one page, so there is nothing to split.');
    }
    const width = String(pageCount).length;
    for (let page = 1; page <= pageCount; page++) {
      jobs.push({ fileName: `${base}-page-${String(page).padStart(width, '0')}.pdf`, pages: [page] });
    }
  } else {
    for (const range of parseSplitRanges(selection, pageCount)) {
      const pages: number[] = [];
      for (let page = range.start; page <= range.end; page++) pages.push(page);
      jobs.push({ fileName: `${base}-pages-${range.start}-${range.end}.pdf`, pages });
    }
  }

  const files: SplitOutputFile[] = [];
  for (let i = 0; i < jobs.length; i++) {
    const data = await buildPdf(source, jobs[i].pages, `Split from ${name}`);
    files.push({ name: jobs[i].fileName, data, pageCount: jobs[i].pages.length });
    onProgress?.(i + 1, jobs.length);
    // Let the browser paint the progress bar between files.
    await new Promise(resolve => setTimeout(resolve, 0));
  }

  return {
    files,
    zipData: files.length > 1 ? createZip(files) : null,
    totalPages: files.reduce((sum, file) => sum + file.pageCount, 0)
  };
}

// --- Minimal ZIP writer (stored entries, no compression) -----------------

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = crcTable[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** Pack files into a valid ZIP archive (stored, uncompressed entries). */
export function createZip(files: { name: string; data: Uint8Array }[]): Uint8Array {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const crc = crc32(file.data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // UTF-8 file names
    local.setUint16(8, 0, true); // stored
    local.setUint32(14, crc, true);
    local.setUint32(18, file.data.byteLength, true);
    local.setUint32(22, file.data.byteLength, true);
    local.setUint16(26, nameBytes.byteLength, true);
    chunks.push(new Uint8Array(local.buffer), nameBytes, file.data);

    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    entry.setUint16(6, 20, true);
    entry.setUint16(8, 0x0800, true);
    entry.setUint16(10, 0, true);
    entry.setUint32(16, crc, true);
    entry.setUint32(20, file.data.byteLength, true);
    entry.setUint32(24, file.data.byteLength, true);
    entry.setUint16(28, nameBytes.byteLength, true);
    entry.setUint32(42, offset, true);
    central.push(new Uint8Array(entry.buffer), nameBytes);

    offset += 30 + nameBytes.byteLength + file.data.byteLength;
  }

  const centralSize = central.reduce((sum, chunk) => sum + chunk.byteLength, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);

  const all = [...chunks, ...central, new Uint8Array(end.buffer)];
  const zip = new Uint8Array(all.reduce((sum, chunk) => sum + chunk.byteLength, 0));
  let position = 0;
  for (const chunk of all) {
    zip.set(chunk, position);
    position += chunk.byteLength;
  }
  return zip;
}
