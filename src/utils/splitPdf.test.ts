import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import {
  inspectPdfForSplit,
  parsePageSelection,
  parseSplitRanges,
  splitPdfFile
} from './splitPdf';

async function makePdf(pages: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pages; i++) {
    const page = doc.addPage([300, 400]);
    page.drawText(`Page ${i + 1}`, { x: 40, y: 350, size: 14, font });
  }
  return doc.save();
}

test('extract pages builds one verified PDF with the chosen pages', async () => {
  const source = await makePdf(6);
  const result = await splitPdfFile('report.pdf', source, 'extract', '2-3, 5');
  assert.equal(result.files.length, 1);
  assert.equal(result.files[0].pageCount, 3);
  assert.equal(result.zipData, null);
  const reopened = await PDFDocument.load(result.files[0].data);
  assert.equal(reopened.getPageCount(), 3);
});

test('every-page split makes one PDF per page inside a real ZIP', async () => {
  const source = await makePdf(4);
  const progress: number[] = [];
  const result = await splitPdfFile('report.pdf', source, 'every-page', '', done => progress.push(done));
  assert.equal(result.files.length, 4);
  assert.deepEqual(progress, [1, 2, 3, 4]);
  for (const file of result.files) {
    assert.equal((await PDFDocument.load(file.data)).getPageCount(), 1);
  }
  assert.ok(result.zipData);
  // ZIP local-file and end-of-central-directory signatures.
  assert.equal(result.zipData[0], 0x50); // P
  assert.equal(result.zipData[1], 0x4b); // K
  const tail = result.zipData.slice(-22);
  assert.equal(new DataView(tail.buffer, tail.byteOffset).getUint32(0, true), 0x06054b50);
  assert.equal(new DataView(tail.buffer, tail.byteOffset).getUint16(10, true), 4);
});

test('ranges split makes one PDF per range', async () => {
  const source = await makePdf(6);
  const result = await splitPdfFile('report.pdf', source, 'ranges', '1-2; 3-6');
  assert.deepEqual(result.files.map(file => file.pageCount), [2, 4]);
  assert.ok(result.zipData);
});

test('selection parsing rejects out-of-range and bad input clearly', () => {
  assert.deepEqual(parsePageSelection('3, 1-2, 2', 5), [1, 2, 3]);
  assert.throws(() => parsePageSelection('4-9', 5), /outside this PDF/);
  assert.throws(() => parsePageSelection('abc', 5), /not a page or range/);
  assert.deepEqual(parseSplitRanges('1-2;4', 5), [{ start: 1, end: 2 }, { start: 4, end: 4 }]);
  assert.throws(() => parseSplitRanges('1-2', 5), /at least two ranges/);
});

test('inspect reports page count and rejects non-PDF by name', async () => {
  const source = await makePdf(3);
  assert.equal((await inspectPdfForSplit('report.pdf', source)).pageCount, 3);
  await assert.rejects(
    inspectPdfForSplit('notes.txt', new TextEncoder().encode('hello world, not a pdf')),
    /notes\.txt/
  );
});
