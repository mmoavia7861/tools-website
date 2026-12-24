import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, StandardFonts, degrees } from 'pdf-lib';
import { inspectPdfForOrganize, organizePdfFile } from './organizePdf';

/** Pages get distinct widths (300, 310, 320...) so order can be verified. */
async function makePdf(pages: number, rotations: number[] = []): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pages; i++) {
    const page = doc.addPage([300 + i * 10, 400]);
    page.drawText(`Page ${i + 1}`, { x: 40, y: 350, size: 14, font });
    if (rotations[i]) page.setRotation(degrees(rotations[i]));
  }
  return doc.save();
}

const widthsOf = async (data: Uint8Array) =>
  (await PDFDocument.load(data)).getPages().map(page => page.getSize().width);
const rotationsOf = async (data: Uint8Array) =>
  (await PDFDocument.load(data)).getPages().map(page => page.getRotation().angle);

test('reorder pages and delete one', async () => {
  const source = await makePdf(4);
  const progress: number[] = [];
  const result = await organizePdfFile('report.pdf', source, [
    { sourcePage: 3, rotateBy: 0 },
    { sourcePage: 1, rotateBy: 0 },
    { sourcePage: 4, rotateBy: 0 }
  ], done => progress.push(done));
  assert.equal(result.name, 'report-organized.pdf');
  assert.equal(result.pageCount, 3);
  assert.equal(result.removedPages, 1);
  assert.deepEqual(progress, [1, 2, 3]);
  assert.deepEqual(await widthsOf(result.data), [320, 300, 330]);
});

test('rotate a page while organizing, respecting existing rotation', async () => {
  const source = await makePdf(3, [0, 90, 0]);
  const result = await organizePdfFile('scan.pdf', source, [
    { sourcePage: 2, rotateBy: 90 },
    { sourcePage: 1, rotateBy: 180 },
    { sourcePage: 3, rotateBy: 0 }
  ]);
  assert.deepEqual(await rotationsOf(result.data), [180, 180, 0]);
  assert.deepEqual(await widthsOf(result.data), [310, 300, 320]);
});

test('inspect reports page count and rejects non-PDF by name', async () => {
  const source = await makePdf(2, [0, 270]);
  const info = await inspectPdfForOrganize('doc.pdf', source);
  assert.equal(info.pageCount, 2);
  assert.deepEqual(info.rotations, [0, 270]);
  await assert.rejects(
    inspectPdfForOrganize('notes.txt', new TextEncoder().encode('hello world, not a pdf')),
    /notes\.txt/
  );
});

test('empty plan and out-of-range page are rejected clearly', async () => {
  const source = await makePdf(3);
  await assert.rejects(organizePdfFile('doc.pdf', source, []), /at least one page/);
  await assert.rejects(
    organizePdfFile('doc.pdf', source, [{ sourcePage: 9, rotateBy: 0 }]),
    /outside this PDF/
  );
});
