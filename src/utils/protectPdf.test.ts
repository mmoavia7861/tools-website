import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, StandardFonts } from '@cantoo/pdf-lib';
import { protectPdfFile, unlockPdfFile, inspectPdfForProtect } from './protectPdf';

async function samplePdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  doc.addPage([400, 400]).drawText('Hello ToolsCresta', { x: 50, y: 300, font });
  doc.addPage([400, 400]).drawText('Page two', { x: 50, y: 300, font });
  return doc.save();
}

test('protect sets a real password: wrong fails, correct opens', async () => {
  const bytes = await samplePdf();
  const result = await protectPdfFile('doc.pdf', bytes, 'secret123');
  assert.equal(result.name, 'doc-protected.pdf');
  assert.equal(result.pageCount, 2);
  await assert.rejects(() => PDFDocument.load(result.data, { password: 'wrong' }), /password/i);
  await assert.rejects(() => PDFDocument.load(result.data));
  const opened = await PDFDocument.load(result.data, { password: 'secret123' });
  assert.equal(opened.getPageCount(), 2);
});

test('unlock with correct password removes protection', async () => {
  const bytes = await samplePdf();
  const protectedPdf = await protectPdfFile('doc.pdf', bytes, 'secret123');
  const unlocked = await unlockPdfFile('doc-protected.pdf', protectedPdf.data, 'secret123');
  assert.equal(unlocked.name, 'doc-protected-unlocked.pdf');
  const check = await PDFDocument.load(unlocked.data);
  assert.equal(check.isEncrypted, false);
  assert.equal(check.getPageCount(), 2);
});

test('unlock with wrong password is refused honestly', async () => {
  const bytes = await samplePdf();
  const protectedPdf = await protectPdfFile('doc.pdf', bytes, 'secret123');
  await assert.rejects(
    () => unlockPdfFile('doc.pdf', protectedPdf.data, 'nope'),
    /cannot crack or bypass/
  );
});

test('short password and already-protected file are rejected', async () => {
  const bytes = await samplePdf();
  await assert.rejects(() => protectPdfFile('doc.pdf', bytes, 'abc'), /at least 4/);
  const protectedPdf = await protectPdfFile('doc.pdf', bytes, 'secret123');
  const info = await inspectPdfForProtect('doc.pdf', protectedPdf.data);
  assert.equal(info.isEncrypted, true);
  await assert.rejects(() => protectPdfFile('doc.pdf', protectedPdf.data, 'other123'), /already has a password/);
});
