/**
 * Protect / Unlock PDF utilities, entirely in the browser.
 * Encryption: AES-256 (ISO 32000-2 revision 6) via @cantoo/pdf-lib.
 * Unlock only works with the correct password the user provides —
 * this never cracks or bypasses an unknown password.
 */
import { PDFDocument } from '@cantoo/pdf-lib';
import { validatePdfBytes } from './pdf';

export const PROTECT_MAX_FILE_BYTES = 25 * 1024 * 1024;
export const PROTECT_MAX_PAGES = 500;

export interface ProtectSourceInfo { pageCount: number; isEncrypted: boolean }
export interface ProtectResult { name: string; data: Uint8Array; pageCount: number }

const baseName = (name: string) =>
  name.replace(/\.pdf$/i, '').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'document';

function validate(name: string, bytes: Uint8Array) {
  const v = validatePdfBytes(bytes, PROTECT_MAX_FILE_BYTES);
  if (!v.valid) throw new Error(`${name}: ${v.error || 'Not a valid PDF file.'}`);
}

async function loadPlain(name: string, bytes: Uint8Array): Promise<PDFDocument> {
  validate(name, bytes);
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  } catch {
    throw new Error(`${name}: this PDF is damaged and cannot be opened.`);
  }
  if (doc.getPageCount() === 0) throw new Error(`${name}: this PDF has no pages.`);
  if (doc.getPageCount() > PROTECT_MAX_PAGES) {
    throw new Error(`${name}: this PDF has ${doc.getPageCount()} pages. This tool supports up to ${PROTECT_MAX_PAGES} pages at a time.`);
  }
  return doc;
}

export async function inspectPdfForProtect(name: string, bytes: Uint8Array): Promise<ProtectSourceInfo> {
  const doc = await loadPlain(name, bytes);
  return { pageCount: doc.getPageCount(), isEncrypted: doc.isEncrypted };
}

/** Set a password (AES-256). Password must be at least 4 characters. */
export async function protectPdfFile(
  name: string, bytes: Uint8Array, password: string,
  onProgress?: (done: number, total: number) => void
): Promise<ProtectResult> {
  if (!password || password.length < 4) throw new Error('Choose a password of at least 4 characters.');
  const doc = await loadPlain(name, bytes);
  if (doc.isEncrypted) {
    throw new Error(`${name}: this PDF already has a password. Unlock it first, then set a new password.`);
  }
  const pageCount = doc.getPageCount();
  onProgress?.(1, 3);
  doc.encrypt({
    userPassword: password,
    ownerPassword: password,
    permissions: { printing: 'highResolution', copying: false, modifying: false }
  });
  const data = await doc.save({ useObjectStreams: false });
  onProgress?.(2, 3);
  // Verify: wrong password must fail, correct password must open.
  let wrongOpened = false;
  try { await PDFDocument.load(data, { password: password + '\u0001wrong' }); wrongOpened = true; } catch { /* expected */ }
  if (wrongOpened) throw new Error('The protected PDF could not be verified. Please try again.');
  const check = await PDFDocument.load(data, { password });
  if (check.getPageCount() !== pageCount) throw new Error('The protected PDF could not be verified. Please try again.');
  onProgress?.(3, 3);
  return { name: `${baseName(name)}-protected.pdf`, data, pageCount };
}

/** Remove the password using the correct password provided by the user. */
export async function unlockPdfFile(
  name: string, bytes: Uint8Array, password: string,
  onProgress?: (done: number, total: number) => void
): Promise<ProtectResult> {
  validate(name, bytes);
  let src: PDFDocument;
  try {
    src = await PDFDocument.load(bytes, { password: password ?? '' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (/password/i.test(msg)) {
      throw new Error(`${name}: that password is not correct for this PDF. Unlock only works with the correct password — it cannot crack or bypass an unknown password.`);
    }
    throw new Error(`${name}: this PDF is damaged or cannot be opened.`);
  }
  const pageCount = src.getPageCount();
  if (pageCount === 0) throw new Error(`${name}: this PDF has no pages.`);
  if (pageCount > PROTECT_MAX_PAGES) {
    throw new Error(`${name}: this PDF has ${pageCount} pages. This tool supports up to ${PROTECT_MAX_PAGES} pages at a time.`);
  }
  onProgress?.(1, 3);
  // Copy pages into a fresh document so no encryption dictionary remains.
  const out = await PDFDocument.create();
  const pages = await out.copyPages(src, src.getPageIndices());
  pages.forEach(page => out.addPage(page));
  out.setProducer('ToolsCresta Unlock PDF');
  const data = await out.save({ useObjectStreams: true });
  onProgress?.(2, 3);
  const check = await PDFDocument.load(data);
  if (check.isEncrypted || check.getPageCount() !== pageCount) {
    throw new Error('The unlocked PDF could not be verified. Please try again.');
  }
  onProgress?.(3, 3);
  return { name: `${baseName(name)}-unlocked.pdf`, data, pageCount };
}
