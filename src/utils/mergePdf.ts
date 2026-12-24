/**
 * Merge PDF utility: combine several PDFs into one, entirely in the browser
 * with pdf-lib. Pages are copied as-is (text stays selectable, nothing is
 * rasterized), in the order the user arranged the files.
 */
import { PDFDocument } from 'pdf-lib';
import { validatePdfBytes } from './pdf';

export const MERGE_MAX_FILES = 20;
export const MERGE_MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MERGE_MAX_TOTAL_BYTES = 100 * 1024 * 1024;

export interface MergeSourceInfo {
  pageCount: number;
}

/** Open one PDF and report its page count, with a clear named error. */
export async function inspectPdfForMerge(name: string, bytes: Uint8Array): Promise<MergeSourceInfo> {
  const validation = validatePdfBytes(bytes, MERGE_MAX_FILE_BYTES);
  if (!validation.valid) {
    throw new Error(`${name}: ${validation.error || 'Not a valid PDF file.'}`);
  }
  let pageCount: number;
  try {
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
    if (doc.isEncrypted) {
      throw new Error(`${name}: this PDF is password-protected. Remove the password first, then merge it.`);
    }
    pageCount = doc.getPageCount();
  } catch (err) {
    if (err instanceof Error && err.message.startsWith(name + ':')) throw err;
    throw new Error(`${name}: this PDF is damaged or password-protected and cannot be merged. Remove the password first, then try again.`);
  }
  if (pageCount === 0) {
    throw new Error(`${name}: this PDF has no pages to merge.`);
  }
  return { pageCount };
}

export interface MergeResult {
  outputData: Uint8Array;
  pageCount: number;
  fileCount: number;
}

/**
 * Merge PDFs in the given order. Progress reports real files copied.
 * The merged output is reopened and its page count verified before return,
 * so a silent partial merge can never be delivered as success.
 */
export async function mergePdfFiles(
  files: { name: string; bytes: Uint8Array }[],
  onProgress?: (done: number, total: number) => void
): Promise<MergeResult> {
  if (files.length < 2) {
    throw new Error('Add at least two PDF files to merge.');
  }
  if (files.length > MERGE_MAX_FILES) {
    throw new Error(`You can merge up to ${MERGE_MAX_FILES} PDF files at a time.`);
  }
  const totalBytes = files.reduce((sum, file) => sum + file.bytes.byteLength, 0);
  if (totalBytes > MERGE_MAX_TOTAL_BYTES) {
    throw new Error('The selected PDFs are larger than 100 MB in total. Merge fewer or smaller files, or compress them first.');
  }

  const merged = await PDFDocument.create();
  let expectedPages = 0;
  for (let i = 0; i < files.length; i++) {
    const { name, bytes } = files[i];
    try {
      const source = await PDFDocument.load(bytes, { ignoreEncryption: false });
      if (source.isEncrypted) {
        throw new Error(`${name}: this PDF is password-protected. Remove the password first, then merge it.`);
      }
      if (source.getPageCount() === 0) {
        throw new Error(`${name}: this PDF has no pages to merge.`);
      }
      const pages = await merged.copyPages(source, source.getPageIndices());
      for (const page of pages) merged.addPage(page);
      expectedPages += pages.length;
    } catch (err) {
      if (err instanceof Error && err.message.startsWith(name + ':')) throw err;
      throw new Error(`${name}: this PDF is damaged or password-protected and cannot be merged. Remove the password first, then try again.`);
    }
    onProgress?.(i + 1, files.length);
    // Let the browser paint the progress bar between files.
    await new Promise(resolve => setTimeout(resolve, 0));
  }

  merged.setTitle('Merged PDF');
  merged.setProducer('ToolsCresta Merge PDF');
  const outputData = await merged.save({ useObjectStreams: true });

  const check = await PDFDocument.load(outputData);
  if (check.getPageCount() !== expectedPages) {
    throw new Error('The merged PDF could not be verified. Please try again.');
  }
  return { outputData, pageCount: expectedPages, fileCount: files.length };
}
