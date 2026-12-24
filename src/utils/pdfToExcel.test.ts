import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rowsFromTextItems, buildXlsx, buildCsv, cellValue, type TextItemLike } from './pdfToExcel';

const item = (str: string, x: number, y: number, width = 40): TextItemLike => ({
  str, transform: [10, 0, 0, 10, x, y], width, height: 10
});

test('groups items into rows and columns by position', () => {
  const rows = rowsFromTextItems([
    item('Item', 50, 700), item('Qty', 200, 700), item('Price', 300, 700),
    item('Apples', 50, 680), item('5', 200, 680, 10), item('1,250.50', 300, 680, 50),
    item('Pears', 50, 660), item('3', 200, 660, 10), item('900', 300, 660, 30)
  ]);
  assert.deepEqual(rows, [
    ['Item', 'Qty', 'Price'],
    ['Apples', 5, 1250.5],
    ['Pears', 3, 900]
  ]);
});

test('narrow gaps join words, numbers parse', () => {
  const rows = rowsFromTextItems([item('Total', 50, 700, 30), item('due', 85, 700, 20), item('(500)', 200, 700, 35)]);
  assert.deepEqual(rows, [['Total due', -500]]);
  assert.equal(cellValue('25%'), 0.25);
  assert.equal(cellValue('hello'), 'hello');
});

test('builds a real xlsx zip with sheet xml', () => {
  const xlsx = buildXlsx([{ name: 'Page 1', rows: [['Item', 'Qty'], ['Apples & Pears', 5]] }]);
  assert.equal(xlsx[0], 0x50); // P
  assert.equal(xlsx[1], 0x4b); // K
  const text = new TextDecoder().decode(xlsx);
  assert.match(text, /xl\/worksheets\/sheet1\.xml/);
  assert.match(text, /Apples &amp; Pears/);
  assert.match(text, /<v>5<\/v>/);
});

test('csv quotes commas and quotes', () => {
  const csv = buildCsv([{ name: 'Page 1', rows: [['a,b', 'say "hi"', 5]] }]);
  assert.equal(csv, '"a,b","say ""hi""",5');
});
