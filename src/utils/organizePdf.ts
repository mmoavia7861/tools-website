/**
 * Organize PDF utility: reorder, delete and rotate pages of one PDF,
 * entirely in the browser with pdf-lib. Pages are copied exactly as they
 * are — content, text and images are untouched and stay selectable.
 */
import { PDFDocument, degrees } from 'pdf-lib';
import { validatePdfBytes } from './pdf';

export const ORGANIZE_MAX_FILE_BYTES = 25 * 1024 * 1024;
export const ORGANIZE_MAX_PAGES = 200;

export interface OrganizePagePlan {
  /** Original page number, 1-based. */
  sourcePage: number;
  /** Extra clockwise rotation to apply: 0, 90, 180 or 270. */
  rotateBy: number;
}

export interface OrganizeSourceInfo {
  pageCount: number;
  rotations: number[];
}

const normalize = (angle: number) => ((angle % 360) + 360) % 360;

async function loadSource(name: string, bytes: Uint8Array): Promise<PDFDocument> {
  const validation = validatePdfBytes(bytes, ORGANIZE_MAX_FILE_BYTES);
  if (!validation.valid) {
    throw new Error(`${name}: ${validation.error || 'Not a valid PDF file.'}`);
  }
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
  } catch {
    throw new Error(`${name}: this PDF is damaged or password-protected and cannot be organized. Remove the password first, then try again.`);
  }
  if (doc.isEncrypted) {
    throw new Error(`${name}: this PDF is password-protected. Remove the password first, then organize it.`);
  }
  if (doc.getPageCount() === 0) {
    throw new Error(`${name}: this PDF has no pages to organize.`);
  }
  if (doc.getPageCount() > ORGANIZE_MAX_PAGES) {
    throw new Error(`${name}: this PDF has ${doc.getPageCount()} pages. Organize supports up to ${ORGANIZE_MAX_PAGES} pages at a time.`);
  }
  return doc;
}

/** Open one PDF and report page count and current page rotations. */
export async function inspectPdfForOrganize(name: string, bytes: Uint8Array): Promise<OrganizeSourceInfo> {
  const doc = await loadSource(name, bytes);
  return {
    pageCount: doc.getPageCount(),
    rotations: doc.getPages().map(page => normalize(page.getRotation().angle))
  };
}

/**
 * Render small page thumbnails (JPEG data URLs) in the browser with
 * pdf.js, loading the document once. A page that fails to render gets an
 * empty string so the caller can show a plain placeholder instead of a
 * fabricated image.
 */
export async function renderOrganizeThumbnails(
  bytes: Uint8Array,
  onProgress?: (done: number, total: number) => void
): Promise<string[]> {
  const pdfjs = await import('pdfjs-dist');
  const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const task = pdfjs.getDocument({ data: bytes.slice(), useSystemFonts: true });
  try {
    const doc = await task.promise;
    const thumbnails: string[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      try {
        const page = await doc.getPage(i);
        const base = page.getViewport({ scale: 1 });
        const scale = Math.min(0.5, 240 / Math.max(base.width, 1));
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('no canvas');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvas, canvasContext: ctx, viewport }).promise;
        thumbnails.push(canvas.toDataURL('image/jpeg', 0.72));
      } catch {
        thumbnails.push('');
      }
      onProgress?.(i, doc.numPages);
      if (i % 10 === 0) await new Promise(resolve => setTimeout(resolve, 0));
    }
    return thumbnails;
  } finally {
    await task.destroy();
  }
}

export interface OrganizeResult {
  name: string;
  data: Uint8Array;
  pageCount: number;
  removedPages: number;
}

const baseName = (name: string) =>
  name.replace(/\.pdf$/i, '').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'document';

/**
 * Build a new PDF from the page plan: pages in the given order, deleted
 * pages left out, extra rotation applied on top of each page's existing
 * rotation. The output is reopened and page count, order (by page size)
 * and rotations are verified before return.
 */
export async function organizePdfFile(
  name: string,
  bytes: Uint8Array,
  plan: OrganizePagePlan[],
  onProgress?: (done: number, total: number) => void
): Promise<OrganizeResult> {
  if (!plan.length) {
    throw new Error('Keep at least one page. Every page is deleted right now, so there is nothing to download.');
  }
  const source = await loadSource(name, bytes);
  const sourceCount = source.getPageCount();
  for (const item of plan) {
    if (!Number.isInteger(item.sourcePage) || item.sourcePage < 1 || item.sourcePage > sourceCount) {
      throw new Error(`Page ${item.sourcePage} is outside this PDF, which has ${sourceCount} pages.`);
    }
    if (![0, 90, 180, 270].includes(normalize(item.rotateBy))) {
      throw new Error('Page rotation must be 0, 90, 180 or 270 degrees.');
    }
  }

  const output = await PDFDocument.create();
  const copied = await output.copyPages(source, plan.map(item => item.sourcePage - 1));
  const expected: { width: number; height: number; rotation: number }[] = [];
  copied.forEach((page, i) => {
    const rotation = normalize(page.getRotation().angle + plan[i].rotateBy);
    page.setRotation(degrees(rotation));
    output.addPage(page);
    const size = page.getSize();
    expected.push({ width: size.width, height: size.height, rotation });
    onProgress?.(i + 1, plan.length);
  });

  output.setProducer('ToolsCresta Organize PDF');
  const data = await output.save({ useObjectStreams: true });

  const check = await PDFDocument.load(data);
  if (check.getPageCount() !== plan.length) {
    throw new Error('The organized PDF could not be verified. Please try again.');
  }
  const actual = check.getPages().map(page => ({
    width: page.getSize().width,
    height: page.getSize().height,
    rotation: normalize(page.getRotation().angle)
  }));
  if (actual.some((page, i) =>
    Math.abs(page.width - expected[i].width) > 0.01 ||
    Math.abs(page.height - expected[i].height) > 0.01 ||
    page.rotation !== expected[i].rotation)) {
    throw new Error('The organized PDF could not be verified. Please try again.');
  }

  return {
    name: `${baseName(name)}-organized.pdf`,
    data,
    pageCount: plan.length,
    removedPages: sourceCount - new Set(plan.map(item => item.sourcePage)).size
  };
}
