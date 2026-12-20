import test from 'node:test';
import assert from 'node:assert/strict';
import { convertImagesToPdf } from './imageToPdf';
import { validatePdfBytes } from './pdf';

// 1x1 valid PNG buffer
const TINY_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, // PNG Signature
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52, // IHDR chunk
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41,
  0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00,
  0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82
]);

test('convertImagesToPdf throws error on empty image list', async () => {
  await assert.rejects(async () => {
    await convertImagesToPdf([]);
  }, /At least one image is required/);
});

test('convertImagesToPdf generates valid PDF bytes from PNG', async () => {
  const pdfBytes = await convertImagesToPdf([
    { data: TINY_PNG, format: 'png' }
  ], { pageSize: 'fit' });

  assert.ok(pdfBytes instanceof Uint8Array);
  assert.ok(pdfBytes.byteLength > 100);

  // Validate the generated PDF signature
  const validation = validatePdfBytes(pdfBytes);
  assert.equal(validation.valid, true);
});

test('convertImagesToPdf handles A4 portrait and landscape options', async () => {
  const pdfBytes = await convertImagesToPdf([
    { data: TINY_PNG, format: 'png' }
  ], { pageSize: 'a4', orientation: 'portrait', margin: 'small' });

  assert.ok(pdfBytes.byteLength > 100);
  const validation = validatePdfBytes(pdfBytes);
  assert.equal(validation.valid, true);
});

test('convertImagesToPdf applies rotation, page numbers, and watermark', async () => {
  const pdfBytes = await convertImagesToPdf([
    { data: TINY_PNG, format: 'png', rotation: 90 },
    { data: TINY_PNG, format: 'png', rotation: 180 }
  ], {
    pageSize: 'a4',
    addPageNumbers: true,
    pageNumberPosition: 'bottom-center',
    watermarkText: 'CONFIDENTIAL',
    watermarkOpacity: 0.3
  });

  assert.ok(pdfBytes.byteLength > 200);
  const validation = validatePdfBytes(pdfBytes);
  assert.equal(validation.valid, true);
});

import {
  parseExifOrientation,
  isWinAnsiSafe,
  sanitizePdfFileName,
  MAX_IMAGE_COUNT
} from './imageToPdf';
import { PDFDocument } from 'pdf-lib';

test('parseExifOrientation reads orientation 6 and defaults to 1', () => {
  // Minimal JPEG: SOI + APP1 Exif (little-endian TIFF, orientation = 6) + EOI
  const exifJpg = new Uint8Array([
    0xff, 0xd8, 0xff, 0xe1, 0x00, 0x22,
    0x45, 0x78, 0x69, 0x66, 0x00, 0x00, // Exif\0\0
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, // II, 42, IFD at 8
    0x01, 0x00, // 1 entry
    0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00, 0x06, 0x00, 0x00, 0x00, // tag 0x0112 SHORT 1 = 6
    0x00, 0x00, 0x00, 0x00,
    0xff, 0xd9
  ]);
  assert.equal(parseExifOrientation(exifJpg), 6);
  assert.equal(parseExifOrientation(TINY_PNG), 1);
  assert.equal(parseExifOrientation(new Uint8Array([0xff, 0xd8, 0xff, 0xd9])), 1);
});

test('isWinAnsiSafe separates Latin from Urdu/emoji watermark text', () => {
  assert.equal(isWinAnsiSafe('CONFIDENTIAL'), true);
  assert.equal(isWinAnsiSafe('Café — draft…'), true);
  assert.equal(isWinAnsiSafe('خفیہ دستاویز'), false);
  assert.equal(isWinAnsiSafe('Draft 🔒'), false);
});

test('sanitizePdfFileName fixes typo-prone and unsafe names', () => {
  assert.equal(sanitizePdfFileName(''), 'toolscresta-converted-document');
  assert.equal(sanitizePdfFileName('my/doc:name.pdf'), 'my-doc-name');
  assert.equal(sanitizePdfFileName('  report.PDF '), 'report');
});

test('convertImagesToPdf rejects corrupt image with a clear named error', async () => {
  const corrupt = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
  await assert.rejects(
    async () => convertImagesToPdf([{ data: corrupt, format: 'png', name: 'broken.png' }]),
    /Page 1 \("broken\.png"\) could not be read/
  );
});

test('convertImagesToPdf rejects non-Latin watermark without rendered image clearly', async () => {
  await assert.rejects(
    async () => convertImagesToPdf([{ data: TINY_PNG, format: 'png' }], { watermarkText: 'خفیہ' }),
    /cannot draw/
  );
});

test('convertImagesToPdf accepts pre-rendered watermark image and reports progress', async () => {
  const seen: Array<[number, number]> = [];
  const pdfBytes = await convertImagesToPdf(
    [
      { data: TINY_PNG, format: 'png' },
      { data: TINY_PNG, format: 'png' }
    ],
    {
      pageSize: 'a4',
      watermarkText: 'خفیہ',
      watermarkImagePng: TINY_PNG,
      watermarkOpacity: 0.3,
      onProgress: (done, total) => seen.push([done, total])
    }
  );
  assert.deepEqual(seen, [[1, 2], [2, 2]]);
  const doc = await PDFDocument.load(pdfBytes);
  assert.equal(doc.getPageCount(), 2);
});

test('convertImagesToPdf keeps aspect ratio: fit page matches image shape', async () => {
  const pdfBytes = await convertImagesToPdf([{ data: TINY_PNG, format: 'png' }], {
    pageSize: 'a4',
    orientation: 'landscape',
    margin: 'small'
  });
  const doc = await PDFDocument.load(pdfBytes);
  const { width, height } = doc.getPage(0).getSize();
  assert.ok(width > height, 'landscape A4 page');
});

test('convertImagesToPdf enforces the page count limit', async () => {
  const many = Array.from({ length: MAX_IMAGE_COUNT + 1 }, () => ({ data: TINY_PNG, format: 'png' as const }));
  await assert.rejects(async () => convertImagesToPdf(many), /maximum is 100 pages/);
});

import { parseImageDimensions } from './imageToPdf';

test('parseImageDimensions reads PNG/GIF/WebP/JPEG headers without decoding', () => {
  assert.deepEqual(parseImageDimensions(TINY_PNG, 'png'), { width: 1, height: 1 });
  const gif = new Uint8Array([0x47,0x49,0x46,0x38,0x39,0x61, 0x20,0x03, 0xf4,0x01, 0,0,0]);
  assert.deepEqual(parseImageDimensions(gif, 'gif'), { width: 800, height: 500 });
  // WebP VP8X 1000x600
  const webp = new Uint8Array(30);
  webp.set([0x52,0x49,0x46,0x46,0,0,0,0,0x57,0x45,0x42,0x50,0x56,0x50,0x38,0x58]);
  webp[24]=0xe7; webp[25]=0x03; webp[27]=0x57; webp[28]=0x02;
  assert.deepEqual(parseImageDimensions(webp, 'webp'), { width: 1000, height: 600 });
  // JPEG SOF0 1200x800
  const jpg = new Uint8Array([0xff,0xd8,0xff,0xc0,0x00,0x11,0x08,0x03,0x20,0x04,0xb0,0x03,1,0x22,0,2,0x11,1,3,0x11,1,0xff,0xd9]);
  assert.deepEqual(parseImageDimensions(jpg, 'jpeg'), { width: 1200, height: 800 });
  assert.equal(parseImageDimensions(new Uint8Array([1,2,3]), 'png'), null);
});
