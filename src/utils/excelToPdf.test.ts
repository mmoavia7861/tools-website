import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, parseXlsx, convertExcelToPdf, excelSerialToDate } from './excelToPdf';
import { buildXlsx } from './pdfToExcel';

test('parses csv with quotes, commas and newlines', () => {
  assert.deepEqual(parseCsv('Item,Qty\n"Apples, green",5\n"say ""hi""",3\n'), [
    ['Item', 'Qty'],
    ['Apples, green', '5'],
    ['say "hi"', '3']
  ]);
});

test('parses a real xlsx workbook back into sheets', async () => {
  const xlsx = buildXlsx([
    { name: 'Sales', rows: [['Item', 'Qty', 'Price'], ['Apples', 5, 1250.5], ['Pears', 3, 900]] },
    { name: 'Notes', rows: [['Hello']] }
  ]);
  const sheets = await parseXlsx('sales.xlsx', xlsx);
  assert.equal(sheets.length, 2);
  assert.equal(sheets[0].name, 'Sales');
  assert.deepEqual(sheets[0].rows[1], ['Apples', '5', '1250.5']);
  assert.deepEqual(sheets[1].rows, [['Hello']]);
});

test('excel serial dates become ISO dates', () => {
  assert.equal(excelSerialToDate(45658), '2025-01-01');
  assert.equal(excelSerialToDate(25569), '1970-01-01');
});

test('converts xlsx and csv to a real pdf', async () => {
  const xlsx = buildXlsx([{ name: 'Sales', rows: [['Item', 'Qty'], ['Apples', 5]] }]);
  const fromXlsx = await convertExcelToPdf('sales.xlsx', xlsx);
  assert.equal(new TextDecoder().decode(fromXlsx.pdfData.slice(0, 4)), '%PDF');
  assert.equal(fromXlsx.pdfName, 'sales.pdf');
  assert.equal(fromXlsx.sheetCount, 1);
  assert.equal(fromXlsx.rowCount, 2);
  assert.ok(fromXlsx.pageCount >= 1);

  const csv = new TextEncoder().encode('Item,Qty\nApples,5\n');
  const fromCsv = await convertExcelToPdf('list.csv', csv, 'landscape');
  assert.equal(new TextDecoder().decode(fromCsv.pdfData.slice(0, 4)), '%PDF');
  assert.equal(fromCsv.pdfName, 'list.pdf');
});

test('rejects empty and unsupported files with clear errors', async () => {
  await assert.rejects(
    () => convertExcelToPdf('empty.csv', new TextEncoder().encode('\n\n')),
    /no data found/
  );
  await assert.rejects(
    () => convertExcelToPdf('old.xls', new Uint8Array([0xd0, 0xcf, 0x11, 0xe0])),
    /\.xls/
  );
});
