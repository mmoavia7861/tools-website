/**
 * Rotate PDF utility: turn all pages or selected pages by 90, 180 or 270
 * degrees, entirely in the browser with pdf-lib. Only each page's rotation
 * changes — content, text and images are untouched and stay selectable.
 */
import { PDFDocument, degrees } from 'pdf-lib';
import { validatePdfBytes } from './pdf';
import { parsePageSelection } from './splitPdf';

export const ROTATE_MAX_FILE_BYTES = 25 * 1024 * 1024;
export const ROTATE_MAX_PAGES = 500;

export type RotateAngle = 90 | 180 | 270;

export interface RotateSourceInfo {
  pageCount: number;
  /** Current rotation of each page in degrees (0, 90, 180 or 270). */
  rotations: number[];
}

const normalize = (angle: number) => ((angle % 360) + 360) % 360;

async function loadSource(name: string, bytes: Uint8Array): Promise<PDFDocument> {
  const validation = validatePdfBytes(bytes, ROTATE_MAX_FILE_BYTES);
  if (!validation.valid) {
    throw new Error(`${name}: ${validation.error || 'Not a valid PDF file.'}`);
  }
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
  } catch {
    throw new Error(`${name}: this PDF is damaged or password-protected and cannot be rotated. Remove the password first, then try again.`);
  }
  if (doc.isEncrypted) {
    throw new Error(`${name}: this PDF is password-protected. Remove the password first, then rotate it.`);
  }
  if (doc.getPageCount() === 0) {
    throw new Error(`${name}: this PDF has no pages to rotate.`);
  }
  if (doc.getPageCount() > ROTATE_MAX_PAGES) {
    throw new Error(`${name}: this PDF has ${doc.getPageCount()} pages. Rotate supports up to ${ROTATE_MAX_PAGES} pages at a time.`);
  }
  return doc;
}

/** Open one PDF and report page count and current page rotations. */
export async function inspectPdfForRotate(name: string, bytes: Uint8Array): Promise<RotateSourceInfo> {
  const doc = await loadSource(name, bytes);
  return {
    pageCount: doc.getPageCount(),
    rotations: doc.getPages().map(page => normalize(page.getRotation().angle))
  };
}

export interface RotateResult {
  name: string;
  data: Uint8Array;
  pageCount: number;
  rotatedPages: number;
  angle: RotateAngle;
}

const baseName = (name: string) =>
  name.replace(/\.pdf$/i, '').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'document';

/**
 * Rotate all pages (selection empty) or the selected pages (like "1-3, 5")
 * by the given angle clockwise. Existing page rotation is respected, so a
 * sideways page turned 90 degrees becomes upright. The output is reopened
 * and every page rotation verified before return.
 */
export async function rotatePdfFile(
  name: string,
  bytes: Uint8Array,
  angle: RotateAngle,
  selection: string,
  onProgress?: (done: number, total: number) => void
): Promise<RotateResult> {
  if (angle !== 90 && angle !== 180 && angle !== 270) {
    throw new Error('Choose a rotation of 90, 180 or 270 degrees.');
  }
  const doc = await loadSource(name, bytes);
  const pageCount = doc.getPageCount();
  const pages = selection.trim()
    ? parsePageSelection(selection, pageCount)
    : Array.from({ length: pageCount }, (_, i) => i + 1);
  const chosen = new Set(pages);
  const expected: number[] = [];

  const allPages = doc.getPages();
  for (let i = 0; i < allPages.length; i++) {
    const current = normalize(allPages[i].getRotation().angle);
    const next = chosen.has(i + 1) ? normalize(current + angle) : current;
    if (chosen.has(i + 1)) allPages[i].setRotation(degrees(next));
    expected.push(next);
    onProgress?.(i + 1, pageCount);
    if (i % 25 === 24) await new Promise(resolve => setTimeout(resolve, 0));
  }

  doc.setProducer('ToolsCresta Rotate PDF');
  const data = await doc.save({ useObjectStreams: true });

  const check = await PDFDocument.load(data);
  if (check.getPageCount() !== pageCount) {
    throw new Error('The rotated PDF could not be verified. Please try again.');
  }
  const actual = check.getPages().map(page => normalize(page.getRotation().angle));
  if (actual.some((rotation, i) => rotation !== expected[i])) {
    throw new Error('The rotated PDF could not be verified. Please try again.');
  }

  return {
    name: `${baseName(name)}-rotated.pdf`,
    data,
    pageCount,
    rotatedPages: pages.length,
    angle
  };
}
