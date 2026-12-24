import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, StandardFonts, degrees } from 'pdf-lib';
import { inspectPdfForRotate, rotatePdfFile } from './rotatePdf';

async function makePdf(pages: number, rotations: number[] = []): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pages; i++) {
    const page = doc.addPage([300, 400]);
    page.drawText(`Page ${i + 1}`, { x: 40, y: 350, size: 14, font });
    if (rotations[i]) page.setRotation(degrees(rotations[i]));
  }
  return doc.save();
}

const rotationsOf = async (data: Uint8Array) =>
  (await PDFDocument.load(data)).getPages().map(page => page.getRotation().angle);

test('rotate all pages by 90 degrees clockwise', async () => {
  const source = await makePdf(3);
  const progress: number[] = [];
  const result = await rotatePdfFile('scan.pdf', source, 90, '', done => progress.push(done));
  assert.equal(result.name, 'scan-rotated.pdf');
  assert.equal(result.rotatedPages, 3);
  assert.deepEqual(progress, [1, 2, 3]);
  assert.deepEqual(await rotationsOf(result.data), [90, 90, 90]);
});

test('rotate selected pages only, respecting existing rotation', async () => {
  const source = await makePdf(4, [0, 90, 0, 270]);
  const result = await rotatePdfFile('report.pdf', source, 180, '2, 4');
  assert.equal(result.rotatedPages, 2);
  assert.deepEqual(await rotationsOf(result.data), [0, 270, 0, 90]);
});

test('270 degrees turns a sideways page upright', async () => {
  const source = await makePdf(1, [90]);
  const result = await rotatePdfFile('photo.pdf', source, 270, '');
  assert.deepEqual(await rotationsOf(result.data), [0]);
});

test('inspect reports rotations and rejects non-PDF by name', async () => {
  const source = await makePdf(2, [0, 180]);
  const info = await inspectPdfForRotate('doc.pdf', source);
  assert.equal(info.pageCount, 2);
  assert.deepEqual(info.rotations, [0, 180]);
  await assert.rejects(
    inspectPdfForRotate('notes.txt', new TextEncoder().encode('hello world, not a pdf')),
    /notes\.txt/
  );
});

test('out-of-range selection is rejected clearly', async () => {
  const source = await makePdf(3);
  await assert.rejects(rotatePdfFile('doc.pdf', source, 90, '2-9'), /outside this PDF/);
});
