import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { watermarkPdf, addPageNumbers, cropPdf, htmlToPdf, htmlToLines, repairPdf, diffWords } from './sevenTools';

async function samplePdf(pages = 2): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pages; i++) {
    const page = doc.addPage([595, 842]);
    page.drawText(`Hello page ${i + 1} secret 12345`, { x: 50, y: 780, size: 14, font });
  }
  return doc.save();
}

test('watermark adds to every page', async () => {
  const r = await watermarkPdf('a.pdf', await samplePdf(), 'DRAFT', 0.25, 45);
  assert.equal(r.pageCount, 2); assert.match(r.fileName, /watermarked/);
  assert.ok(r.data.byteLength > 500);
});
test('page numbers and crop keep page count', async () => {
  const src = await samplePdf(3);
  const n = await addPageNumbers('a.pdf', src, 'bottom-center', 'Page {n} of {total}', 1);
  assert.equal(n.pageCount, 3);
  const c = await cropPdf('a.pdf', src, { top: 10, bottom: 10, left: 10, right: 10 });
  const doc = await PDFDocument.load(c.data);
  assert.ok(Math.abs(doc.getPage(0).getCropBox().width - 595 * 0.8) < 2);
});
test('html to pdf builds pages and strips tags', async () => {
  assert.deepEqual(htmlToLines('<h1>Title</h1><p>Hello <b>world</b></p>'),
    [{ text: 'Title', heading: true }, { text: 'Hello world', heading: false }]);
  const r = await htmlToPdf('<h1>Title</h1><p>Hello world</p>');
  assert.equal(r.pageCount, 1);
});
test('repair rebuilds readable pages', async () => {
  const r = await repairPdf('a.pdf', await samplePdf(2));
  assert.equal(r.pageCount, 2); assert.match(r.summary, /all 2 pages/);
});
test('diffWords finds added and removed', () => {
  const d = diffWords(['a', 'b', 'c'], ['a', 'x', 'c', 'c']);
  assert.deepEqual(d.added.sort(), ['c', 'x']); assert.deepEqual(d.removed, ['b']);
});
