import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import {
  parsePageRange, groupTextItems, countWords, joinExtractedText,
  checkPdfToTextLimits, pdfTextTxtName, extractPdfTextWith,
  PDF_TO_TEXT_MAX_PAGES, type PdfTextItemLike,
} from './pdfToText';
import { flagEnabled } from '../data/featureFlags';

const item = (str: string, x: number, y: number, width = str.length * 6, height = 12): PdfTextItemLike =>
  ({ str, transform: [height, 0, 0, height, x, y], width, height });

test('parsePageRange handles all, single, ranges and lists', () => {
  assert.deepEqual(parsePageRange('all', 3), [1, 2, 3]);
  assert.deepEqual(parsePageRange('', 2), [1, 2]);
  assert.deepEqual(parsePageRange('2', 5), [2]);
  assert.deepEqual(parsePageRange('1-3, 5, 3', 6), [1, 2, 3, 5]);
  assert.throws(() => parsePageRange('9', 5), /outside this PDF/);
  assert.throws(() => parsePageRange('3-1', 5), /outside this PDF/);
  assert.throws(() => parsePageRange('a-b', 5), /not a valid page/);
});

test('groupTextItems keeps line and paragraph order', () => {
  const text = groupTextItems([
    item('Second line', 40, 680),
    item('Hello', 40, 700, 34),
    item('world', 82, 700, 34),
    item('New paragraph', 40, 620),
  ]);
  assert.equal(text, 'Hello world\nSecond line\n\nNew paragraph');
  assert.equal(groupTextItems([]), '');
});

test('counts and TXT joining include page markers', () => {
  const text = joinExtractedText([{ page: 1, text: 'One two' }, { page: 2, text: 'Three' }]);
  assert.match(text, /— Page 1 —\nOne two/);
  assert.equal(countWords(text), 3);
  assert.equal(pdfTextTxtName('My Notes.pdf'), 'My-Notes.txt');
});

test('limits state the 200 page and 50 MB caps honestly', () => {
  assert.equal(PDF_TO_TEXT_MAX_PAGES, 200);
  assert.throws(() => checkPdfToTextLimits('big.pdf', 100, 201), /200 pages/);
  assert.throws(() => checkPdfToTextLimits('big.pdf', 51 * 1024 * 1024, 2), /50 MB/);
});

test('feature flag parsing: only explicit off values disable', () => {
  assert.equal(flagEnabled(undefined), true);
  assert.equal(flagEnabled('1'), true);
  assert.equal(flagEnabled('0'), false);
  assert.equal(flagEnabled('false'), false);
  assert.equal(flagEnabled('off'), false);
});

async function makeTextPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const p1 = doc.addPage([612, 792]);
  p1.drawText('Admission form open', { x: 50, y: 720, size: 14, font });
  p1.drawText('Second line here', { x: 50, y: 690, size: 12, font });
  const p2 = doc.addPage([612, 792]);
  p2.drawText('Page two text', { x: 50, y: 720, size: 14, font });
  doc.addPage([612, 792]); // blank page: no text layer
  return doc.save();
}

test('extractPdfTextWith reads a real PDF text layer page by page', async () => {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const bytes = await makeTextPdf();
  const result = await extractPdfTextWith(pdfjs as never, 'notes.pdf', bytes, '1-2');
  assert.equal(result.pageCount, 3);
  assert.deepEqual(result.selectedPages, [1, 2]);
  assert.match(result.text, /Admission form open/);
  assert.match(result.text, /Second line here/);
  assert.match(result.text, /— Page 2 —\nPage two text/);
  assert.equal(result.scanned, false);
  assert.ok(result.wordCount >= 7);
});

test('a PDF with no text layer is reported as scanned, not empty success', async () => {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const bytes = await makeTextPdf();
  const result = await extractPdfTextWith(pdfjs as never, 'scan.pdf', bytes, '3');
  assert.equal(result.scanned, true);
  assert.deepEqual(result.emptyPages, [3]);
  assert.equal(result.wordCount, 0);
});

test('password and damaged PDFs get clear errors', async () => {
  const fake = {
    getDocument: () => ({
      promise: Promise.reject(Object.assign(new Error('No password given'), { name: 'PasswordException' })),
    }),
  };
  await assert.rejects(
    () => extractPdfTextWith(fake as never, 'locked.pdf', new Uint8Array([37, 80, 68, 70])),
    /password-protected/,
  );
});
