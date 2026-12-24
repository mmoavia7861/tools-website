import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { inspectPdfForMerge, mergePdfFiles } from './mergePdf';

async function makePdf(label: string, pages: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pages; i++) {
    const page = doc.addPage([300, 400]);
    page.drawText(`${label} page ${i + 1}`, { x: 40, y: 350, size: 14, font });
  }
  return doc.save();
}

test('merge combines pages in order and verifies page count', async () => {
  const a = await makePdf('Alpha', 2);
  const b = await makePdf('Beta', 3);
  const progress: number[] = [];
  const result = await mergePdfFiles(
    [{ name: 'a.pdf', bytes: a }, { name: 'b.pdf', bytes: b }],
    done => progress.push(done)
  );
  assert.equal(result.pageCount, 5);
  assert.equal(result.fileCount, 2);
  assert.deepEqual(progress, [1, 2]);
  const reopened = await PDFDocument.load(result.outputData);
  assert.equal(reopened.getPageCount(), 5);
});

test('inspect reports page count and rejects non-PDF by name', async () => {
  const a = await makePdf('Alpha', 2);
  assert.equal((await inspectPdfForMerge('a.pdf', a)).pageCount, 2);
  await assert.rejects(
    inspectPdfForMerge('notes.txt', new TextEncoder().encode('hello world, not a pdf')),
    /notes\.txt/
  );
});

test('merge rejects a single file and a corrupt PDF clearly', async () => {
  const a = await makePdf('Alpha', 1);
  await assert.rejects(mergePdfFiles([{ name: 'a.pdf', bytes: a }]), /at least two/);
  const corrupt = new TextEncoder().encode('%PDF-1.7 garbage that is not a real document body at all');
  await assert.rejects(
    mergePdfFiles([{ name: 'a.pdf', bytes: a }, { name: 'broken.pdf', bytes: corrupt }]),
    /broken\.pdf/
  );
});
