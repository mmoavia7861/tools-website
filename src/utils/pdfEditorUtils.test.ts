import test from 'node:test';
import assert from 'node:assert/strict';
import {
  convertNormalizedToPdfCoords,
  hexToRgb01,
  reorderArray,
  normalizeRotation,
  createDefaultTextElement,
  createSignatureElement,
  isWinAnsiEncodable,
  wrapTextLines,
  sanitizeExportFilename
} from './pdfEditorUtils.ts';

test('reorderArray moves items correctly without modifying original', () => {
  const original = ['A', 'B', 'C', 'D'];
  const movedForward = reorderArray(original, 0, 2);
  assert.deepEqual(movedForward, ['B', 'C', 'A', 'D']);
  assert.deepEqual(original, ['A', 'B', 'C', 'D'], 'Original must be untouched');

  const movedBackward = reorderArray(original, 3, 1);
  assert.deepEqual(movedBackward, ['A', 'D', 'B', 'C']);

  // Edge cases
  assert.deepEqual(reorderArray(original, -1, 2), original);
  assert.deepEqual(reorderArray(original, 1, 99), original);
  assert.deepEqual(reorderArray(original, 1, 1), original);
});

test('normalizeRotation snaps angles to 0, 90, 180, 270', () => {
  assert.equal(normalizeRotation(0), 0);
  assert.equal(normalizeRotation(90), 90);
  assert.equal(normalizeRotation(180), 180);
  assert.equal(normalizeRotation(270), 270);
  assert.equal(normalizeRotation(360), 0);
  assert.equal(normalizeRotation(450), 90);
  assert.equal(normalizeRotation(-90), 270);
});

test('hexToRgb01 parses hex values accurately', () => {
  assert.deepEqual(hexToRgb01('#000000'), { r: 0, g: 0, b: 0 });
  assert.deepEqual(hexToRgb01('#FFFFFF'), { r: 1, g: 1, b: 1 });
  assert.deepEqual(hexToRgb01('#FFF'), { r: 1, g: 1, b: 1 });
  
  // Custom hex: #2563EB (Tailwind blue-600)
  const blue = hexToRgb01('#2563EB');
  assert.equal(Math.round(blue.r * 255), 37);
  assert.equal(Math.round(blue.g * 255), 99);
  assert.equal(Math.round(blue.b * 255), 235);

  // Invalid hex defaults to black
  assert.deepEqual(hexToRgb01('invalid'), { r: 0, g: 0, b: 0 });
});

test('convertNormalizedToPdfCoords converts top-left DOM coords to bottom-left PDF coords', () => {
  const pageWidth = 612; // Standard Letter width (pts)
  const pageHeight = 792; // Standard Letter height (pts)

  // Top-left element in DOM: normX = 0.1, normY = 0.1, normWidth = 0.2, normHeight = 0.05
  // DOM: y from top is 0.1 * 792 = 79.2
  // Height is 0.05 * 792 = 39.6
  // Bottom in PDF is 792 - 79.2 - 39.6 = 673.2
  const coords = convertNormalizedToPdfCoords(0.1, 0.1, 0.2, 0.05, pageWidth, pageHeight);
  assert.equal(coords.x, 61.2);
  assert.equal(coords.width, 122.4);
  assert.equal(coords.height, 39.6);
  assert.equal(coords.y, 673.2);
});

test('createDefaultTextElement and createSignatureElement produce valid objects', () => {
  const textEl = createDefaultTextElement(0, 'Hello World', 0.25, 0.4);
  assert.equal(textEl.type, 'text');
  assert.equal(textEl.text, 'Hello World');
  assert.equal(textEl.pageIndex, 0);

  const sigEl = createSignatureElement(1, 'data:image/png;base64,abc', 0.5, 0.6);
  assert.equal(sigEl.type, 'signature');
  assert.equal(sigEl.imageDataUrl, 'data:image/png;base64,abc');
  assert.equal(sigEl.pageIndex, 1);
});

test('isWinAnsiEncodable accepts Latin/punctuation and rejects Urdu/emoji', () => {
  assert.equal(isWinAnsiEncodable('Hello Moavia — “quoted” €50 • café'), true);
  assert.equal(isWinAnsiEncodable('السلام علیکم'), false);
  assert.equal(isWinAnsiEncodable('Party 🎉'), false);
  assert.equal(isWinAnsiEncodable(''), true);
});

test('wrapTextLines wraps to width, keeps newlines, breaks long words', () => {
  const measure = (value: string) => value.length * 10;
  assert.deepEqual(wrapTextLines('one two three', 70, measure), ['one two', 'three']);
  assert.deepEqual(wrapTextLines('a\n\nb', 100, measure), ['a', '', 'b']);
  assert.deepEqual(wrapTextLines('abcdefghij', 30, measure), ['abc', 'def', 'ghi', 'j']);
});

test('sanitizeExportFilename strips path and illegal characters', () => {
  assert.equal(sanitizeExportFilename('my/file:name?.pdf'), 'my-file-name');
  assert.equal(sanitizeExportFilename('   '), 'edited-document');
  assert.equal(sanitizeExportFilename('Report 2026'), 'Report 2026');
});

import {
  isBoldFontFamily,
  toggleBoldFontFamily,
  matchPdfFontFamily,
  estimateBackgroundColor,
  estimateInkColor,
  computePreviewRenderScale
} from './pdfEditorUtils.ts';

test('matchPdfFontFamily keeps bold/serif/mono character of original text', () => {
  assert.equal(matchPdfFontFamily({ bold: true }), 'HelveticaBold');
  assert.equal(matchPdfFontFamily({ bold: false }), 'Helvetica');
  assert.equal(matchPdfFontFamily({ bold: true, serif: true }), 'TimesRomanBold');
  assert.equal(matchPdfFontFamily({ serif: true }), 'TimesRoman');
  assert.equal(matchPdfFontFamily({ bold: true, monospace: true }), 'CourierBold');
  assert.equal(matchPdfFontFamily({ monospace: true }), 'Courier');
});

test('toggleBoldFontFamily flips weight without changing character', () => {
  assert.equal(toggleBoldFontFamily('Helvetica'), 'HelveticaBold');
  assert.equal(toggleBoldFontFamily('HelveticaBold'), 'Helvetica');
  assert.equal(toggleBoldFontFamily('TimesRomanBold'), 'TimesRoman');
  assert.equal(toggleBoldFontFamily('Courier'), 'CourierBold');
  assert.equal(isBoldFontFamily('TimesRomanBold'), true);
  assert.equal(isBoldFontFamily('TimesRoman'), false);
});

test('estimateBackgroundColor returns the tinted paper colour, not white', () => {
  const beige = Array.from({ length: 20 }, () => ({ r: 245, g: 237, b: 217 }));
  assert.equal(estimateBackgroundColor(beige), '#F5EDD9');
  assert.equal(estimateBackgroundColor([]), '#FFFFFF');
});

test('estimateInkColor finds red label ink and black ink on tinted paper', () => {
  const paper = { r: 245, g: 237, b: 217 };
  const redRun = [...Array.from({ length: 60 }, () => paper),
    ...Array.from({ length: 20 }, () => ({ r: 204, g: 0, b: 0 })),
    ...Array.from({ length: 10 }, () => ({ r: 224, g: 120, b: 110 }))];
  assert.equal(estimateInkColor(redRun, '#F5EDD9'), '#CC0000');
  const blackRun = [...Array.from({ length: 60 }, () => ({ r: 255, g: 255, b: 255 })),
    ...Array.from({ length: 20 }, () => ({ r: 0, g: 0, b: 0 }))];
  assert.equal(estimateInkColor(blackRun, '#FFFFFF'), '#000000');
  assert.equal(estimateInkColor([{ r: 255, g: 255, b: 255 }], '#FFFFFF'), '#000000');
});

test('computePreviewRenderScale covers zoom and devicePixelRatio, capped', () => {
  // A4 at fit width on a retina display: bitmap must be >= 560*2 px wide.
  const fit = computePreviewRenderScale({ pageWidth: 595, pageHeight: 842, displayWidthCss: 560, devicePixelRatio: 2 });
  assert.ok(fit * 595 >= 1120, 'fit render covers retina display width');
  // Zooming to 200% must raise the scale instead of stretching the bitmap.
  const zoomed = computePreviewRenderScale({ pageWidth: 595, pageHeight: 842, displayWidthCss: 1120, devicePixelRatio: 2 });
  assert.ok(zoomed > fit, 'zoom increases render scale');
  assert.ok(zoomed * 595 >= 2240, 'zoom render covers displayed pixels');
  // Huge pages stay under the pixel cap.
  const huge = computePreviewRenderScale({ pageWidth: 2400, pageHeight: 3400, displayWidthCss: 1120, devicePixelRatio: 3 });
  assert.ok(2400 * huge * 3400 * huge <= 16000001, 'pixel cap respected');
});
