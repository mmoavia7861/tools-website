import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupTextItemsIntoLines } from './pdfToWord.ts';

test('groupTextItemsIntoLines orders lines top-to-bottom and words left-to-right', () => {
  const lines = groupTextItemsIntoLines([
    { str: 'world', x: 120, y: 700 },
    { str: 'Hello', x: 40, y: 701 },
    { str: 'Second line', x: 40, y: 660 },
    { str: '   ', x: 40, y: 620 },
  ]);
  assert.deepEqual(lines, ['Hello world', 'Second line']);
});

test('groupTextItemsIntoLines returns no lines for image-only pages', () => {
  assert.deepEqual(groupTextItemsIntoLines([]), []);
});

import { classifyFontName } from './pdfToWord.ts';

test('classifyFontName maps subset BaseFonts to Word families with weight/style', () => {
  assert.deepEqual(classifyFontName('/ABCDEE+TimesNewRomanPS-BoldMT'), { family: 'Times New Roman', bold: true, italic: false });
  assert.deepEqual(classifyFontName('/ABCDEE+Gadugi'), { family: 'Gadugi', bold: false, italic: false });
  assert.deepEqual(classifyFontName('/Helvetica-BoldOblique'), { family: 'Arial', bold: true, italic: true });
  assert.deepEqual(classifyFontName('', 'serif'), { family: 'Times New Roman', bold: false, italic: false });
});

import { splitLineSegments } from './pdfToWord.ts';

test('splitLineSegments keeps table cells and columns at their own x', () => {
  const segments = splitLineSegments([
    { x: 430, width: 38, size: 12 },
    { x: 50, width: 37, size: 12 },
    { x: 320, width: 13, size: 12 },
  ]);
  assert.deepEqual(segments.map((s) => s.map((i) => i.x)), [[50], [320], [430]]);
});

test('splitLineSegments keeps normal word gaps in one segment', () => {
  const segments = splitLineSegments([
    { x: 50, width: 40, size: 12 },
    { x: 94, width: 40, size: 12 },
  ]);
  assert.equal(segments.length, 1);
});

import { cappedPixelSize } from './pdfToWord.ts';

test('cappedPixelSize caps full-page scans at placed size (~200 DPI), never upscales', () => {
  // 2480x3508 scan placed on A4 (595x842pt) -> about 1653x2339, not full res.
  const capped = cappedPixelSize(2480, 3508, 595, 842);
  assert.ok(capped.width <= 1654 && capped.height <= 2340, JSON.stringify(capped));
  assert.ok(capped.width > 1600 && capped.height > 2300, JSON.stringify(capped));
  // Small logo stays at source resolution.
  assert.deepEqual(cappedPixelSize(300, 150, 120, 60), { width: 300, height: 150 });
});
