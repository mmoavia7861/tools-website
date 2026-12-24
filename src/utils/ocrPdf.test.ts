import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkOcrLimits, isTextLayerSafe, joinOcrText, ocrPdfName, ocrTxtName, wordBoxToPdf, OCR_MAX_PAGES } from './ocrPdf';

test('ocr output names', () => {
  assert.equal(ocrPdfName('My Scan.pdf'), 'My-Scan-ocr.pdf');
  assert.equal(ocrTxtName('My Scan.pdf'), 'My-Scan-ocr.txt');
});

test('ocr limits are honest and clear', () => {
  assert.doesNotThrow(() => checkOcrLimits('a.pdf', 1024, OCR_MAX_PAGES));
  assert.throws(() => checkOcrLimits('a.pdf', 1024, OCR_MAX_PAGES + 1), /split the PDF first/);
  assert.throws(() => checkOcrLimits('a.pdf', 26 * 1024 * 1024, 1), /25 MB/);
  assert.throws(() => checkOcrLimits('a.pdf', 1024, 0), /no pages/);
});

test('joinOcrText marks pages', () => {
  assert.equal(
    joinOcrText([{ page: 1, text: 'Hello\n' }, { page: 2, text: 'World' }]),
    '--- Page 1 ---\nHello\n\n--- Page 2 ---\nWorld\n',
  );
});

test('text layer safety keeps Urdu out of the standard font', () => {
  assert.equal(isTextLayerSafe('Invoice'), true);
  assert.equal(isTextLayerSafe('café'), true);
  assert.equal(isTextLayerSafe('اردو'), false);
});

test('wordBoxToPdf maps image pixels to PDF points', () => {
  const box = wordBoxToPdf(
    { text: 'Hello', confidence: 90, bbox: { x0: 100, y0: 50, x1: 300, y1: 90 } },
    1000, 1400, 500, 700,
  );
  assert.equal(box.x, 50);
  assert.equal(box.y, 700 - 45);
  assert.ok(box.size >= 4 && box.size <= 72);
  assert.equal(box.maxWidth, 100);
});
