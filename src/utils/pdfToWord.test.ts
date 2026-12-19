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
