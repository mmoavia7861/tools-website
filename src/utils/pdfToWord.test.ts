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
