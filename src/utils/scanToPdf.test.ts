import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import {
  applyBrightnessContrast,
  applyScanFilter,
  buildScanPdf,
  cornersFromCrop,
  detectDocumentBounds,
  fitRect,
  isUsableQuad,
  otsuThreshold,
  sanitizeDocumentName,
  scanPageJpgName,
  validateScanFile,
  warpPerspective,
  warpedSize,
  type ScanCorners,
} from './scanToPdf';
import { validatePdfBytes } from './pdf';

// 1x1 white JPEG.
const TINY_JPEG = new Uint8Array(Buffer.from(
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAUAQEAAAAAAAAAAAAAAAAAAAAA/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AvwH/2Q==',
  'base64',
));

function photo(width: number, height: number, fill: [number, number, number]) {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    rgba[i * 4] = fill[0];
    rgba[i * 4 + 1] = fill[1];
    rgba[i * 4 + 2] = fill[2];
    rgba[i * 4 + 3] = 255;
  }
  return rgba;
}

function paint(rgba: Uint8ClampedArray, width: number,
  x0: number, y0: number, x1: number, y1: number, fill: [number, number, number]) {
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * width + x) * 4;
      rgba[i] = fill[0];
      rgba[i + 1] = fill[1];
      rgba[i + 2] = fill[2];
    }
  }
}

test('auto crop finds a white page on a dark table', () => {
  const rgba = photo(400, 300, [40, 40, 45]);
  paint(rgba, 400, 80, 40, 320, 260, [245, 245, 240]);
  // Text strokes inside the page.
  for (let y = 70; y < 240; y += 18) paint(rgba, 400, 110, y, 290, y + 5, [20, 20, 20]);
  const crop = detectDocumentBounds(rgba, 400, 300);
  assert.ok(crop, 'document should be detected');
  assert.ok(Math.abs(crop.x - 0.2) < 0.03, `x=${crop.x}`);
  assert.ok(Math.abs(crop.y - 40 / 300) < 0.03, `y=${crop.y}`);
  assert.ok(Math.abs(crop.width - 0.6) < 0.05, `width=${crop.width}`);
  assert.ok(Math.abs(crop.height - 220 / 300) < 0.05, `height=${crop.height}`);
});

test('auto crop refuses a full-frame page instead of guessing', () => {
  const rgba = photo(400, 300, [245, 245, 240]);
  for (let y = 30; y < 280; y += 18) paint(rgba, 400, 40, y, 360, y + 5, [20, 20, 20]);
  assert.equal(detectDocumentBounds(rgba, 400, 300), null);
});

test('auto crop refuses a blank uniform photo', () => {
  assert.equal(detectDocumentBounds(photo(200, 200, [128, 128, 128]), 200, 200), null);
});

test('enhance stretches shadowed paper toward white and keeps colour', () => {
  const rgba = photo(100, 100, [150, 145, 130]);
  paint(rgba, 100, 10, 10, 90, 20, [60, 55, 50]); // ink line
  paint(rgba, 100, 10, 30, 40, 45, [140, 70, 60]); // red stamp
  applyScanFilter(rgba, 'enhance');
  const paper = (80 * 100 + 50) * 4;
  assert.ok(rgba[paper] > 220, `paper red channel ${rgba[paper]}`);
  const stamp = (37 * 100 + 25) * 4;
  assert.ok(rgba[stamp] > rgba[stamp + 2] + 30, 'stamp stays red');
});

test('bw filter produces pure black and white via Otsu', () => {
  const rgba = photo(100, 100, [210, 210, 205]);
  paint(rgba, 100, 10, 10, 90, 16, [40, 40, 40]);
  applyScanFilter(rgba, 'bw');
  const values = new Set<number>();
  for (let i = 0; i < rgba.length; i += 4) values.add(rgba[i]);
  assert.deepEqual([...values].sort((a, b) => a - b), [0, 255]);
});

test('grayscale removes colour', () => {
  const rgba = photo(20, 20, [200, 60, 40]);
  paint(rgba, 20, 0, 0, 20, 5, [240, 240, 240]);
  applyScanFilter(rgba, 'grayscale');
  for (let i = 0; i < rgba.length; i += 4) {
    assert.equal(rgba[i], rgba[i + 1]);
    assert.equal(rgba[i + 1], rgba[i + 2]);
  }
});

test('otsu threshold separates ink from paper', () => {
  const gray = new Uint8Array(1000).fill(220);
  gray.fill(30, 0, 200);
  const threshold = otsuThreshold(gray);
  assert.ok(threshold >= 30 && threshold < 220, `threshold=${threshold}`);
});

test('fitRect centres and preserves aspect ratio', () => {
  const rect = fitRect(1000, 500, 0, 0, 400, 400);
  assert.equal(rect.width, 400);
  assert.equal(rect.height, 200);
  assert.equal(rect.x, 0);
  assert.equal(rect.y, 100);
});

test('validateScanFile rejects wrong types, HEIC and oversize honestly', () => {
  assert.equal(validateScanFile({ name: 'page.jpg', size: 1000, type: 'image/jpeg' }), null);
  assert.match(validateScanFile({ name: 'notes.pdf', size: 1000, type: 'application/pdf' })!, /not an image/);
  assert.match(validateScanFile({ name: 'IMG_1.HEIC', size: 1000, type: 'image/heic' })!, /HEIC/);
  assert.match(validateScanFile({ name: 'big.jpg', size: 26 * 1024 * 1024, type: 'image/jpeg' })!, /25 MB/);
  assert.match(validateScanFile({ name: 'empty.jpg', size: 0, type: 'image/jpeg' })!, /empty/);
});

test('document mode makes one A4 page per scan, landscape stays landscape', async () => {
  const bytes = await buildScanPdf([
    { jpeg: TINY_JPEG, width: 800, height: 1100 },
    { jpeg: TINY_JPEG, width: 1100, height: 800 },
  ], 'document');
  assert.equal(validatePdfBytes(bytes).valid, true);
  const pdf = await PDFDocument.load(bytes);
  assert.equal(pdf.getPageCount(), 2);
  const [portrait, landscape] = pdf.getPages();
  assert.ok(portrait.getHeight() > portrait.getWidth());
  assert.ok(landscape.getWidth() > landscape.getHeight());
});

test('id-card mode pairs front and back on one page', async () => {
  const bytes = await buildScanPdf([
    { jpeg: TINY_JPEG, width: 1000, height: 630 },
    { jpeg: TINY_JPEG, width: 1000, height: 630 },
    { jpeg: TINY_JPEG, width: 1000, height: 630 },
  ], 'id-card');
  const pdf = await PDFDocument.load(bytes);
  assert.equal(pdf.getPageCount(), 2); // pair + single
});

test('buildScanPdf refuses an empty scan', async () => {
  await assert.rejects(() => buildScanPdf([], 'document'), /at least one page/);
});

test('perspective warp straightens an angled quad into a rectangle', () => {
  // Dark table, white page photographed at an angle (trapezoid).
  const rgba = photo(200, 200, [30, 30, 30]);
  for (let y = 40; y < 170; y++) {
    const inset = Math.round((y - 40) * 0.25);
    paint(rgba, 200, 60 - inset + 30, y, 150 + inset, y + 1, [240, 240, 235]);
  }
  const corners: ScanCorners = [
    { x: 0.45, y: 0.2 }, { x: 0.75, y: 0.2 },
    { x: 0.9, y: 0.85 }, { x: 0.3, y: 0.85 },
  ];
  assert.equal(isUsableQuad(corners), true);
  const size = warpedSize(corners, 200, 200, 1000);
  const out = warpPerspective(rgba, 200, 200, corners, size.width, size.height);
  // Centre and near-corner pixels of the warped page are paper-white,
  // not table-dark: the trapezoid became a full rectangle.
  const at = (x: number, y: number) => out[(y * size.width + x) * 4];
  assert.ok(at(Math.floor(size.width / 2), Math.floor(size.height / 2)) > 200);
  assert.ok(at(2, 2) > 200, `top-left ${at(2, 2)}`);
  assert.ok(at(size.width - 3, size.height - 3) > 200, 'bottom-right');
});

test('warp of the full frame is an identity resize', () => {
  const rgba = photo(10, 10, [200, 100, 50]);
  const out = warpPerspective(rgba, 10, 10, cornersFromCrop({ x: 0, y: 0, width: 1, height: 1 }), 10, 10);
  assert.equal(out[0], 200);
  assert.equal(out[1], 100);
});

test('brightness and contrast move pixels the right way', () => {
  const bright = photo(4, 4, [100, 100, 100]);
  applyBrightnessContrast(bright, 50, 0);
  assert.ok(bright[0] > 150, `bright ${bright[0]}`);
  const dark = photo(4, 4, [100, 100, 100]);
  applyBrightnessContrast(dark, -50, 0);
  assert.ok(dark[0] < 60, `dark ${dark[0]}`);
  const contrast = photo(4, 4, [180, 180, 180]);
  applyBrightnessContrast(contrast, 0, 60);
  assert.ok(contrast[0] > 210, `contrast ${contrast[0]}`);
});

test('document name is sanitized for downloads', () => {
  assert.equal(sanitizeDocumentName('Admission Form.pdf'), 'Admission-Form');
  assert.equal(sanitizeDocumentName('  a/b:c*d  '), 'a-b-c-d');
  assert.equal(sanitizeDocumentName(''), 'scanned-document');
  assert.equal(scanPageJpgName('My Notes', 0), 'My-Notes-page-1.jpg');
  assert.equal(scanPageJpgName('', 2), 'scanned-document-page-3.jpg');
});
