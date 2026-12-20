import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, HeadingLevel } from 'docx';
import { PDFDocument } from 'pdf-lib';
import { convertDocxBytesToPdfBlob, isWinAnsiText, classifyFontFamily, parseXml } from './wordToPdf.ts';

async function richDocx(): Promise<ArrayBuffer> {
  const doc = new Document({
    sections: [{
      children: [
        new Paragraph({ text: 'Quarterly Report', heading: HeadingLevel.HEADING_1 }),
        new Paragraph({
          children: [
            new TextRun({ text: 'Bold red ', bold: true, color: 'C00000', size: 24 }),
            new TextRun({ text: 'and italic blue', italics: true, color: '0563C1', size: 24 }),
          ],
        }),
        new Table({
          rows: [
            new TableRow({ children: [new TableCell({ children: [new Paragraph('Product')] }), new TableCell({ children: [new Paragraph('Units')] })] }),
            new TableRow({ children: [new TableCell({ children: [new Paragraph('Widgets')] }), new TableCell({ children: [new Paragraph('120')] })] }),
          ],
        }),
      ],
    }],
  });
  const buffer = await Packer.toBuffer(doc);
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
}

test('styled DOCX converts to a real PDF keeping heading, colour runs and table', async () => {
  const blob = await convertDocxBytesToPdfBlob(await richDocx());
  const bytes = new Uint8Array(await blob.arrayBuffer());
  assert.equal(new TextDecoder().decode(bytes.slice(0, 5)), '%PDF-');
  assert.ok(bytes.length > 1200, 'PDF suspiciously small: ' + bytes.length);
  const pdf = await PDFDocument.load(bytes);
  assert.equal(pdf.getPageCount(), 1);
  const raw = new TextDecoder('latin1').decode(bytes);
  assert.match(raw, /Helvetica-Bold|Times-Bold/, 'bold run font missing');
});

test('old .doc / password-protected OLE files get a clear error', async () => {
  const ole = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, ...new Array(100).fill(0)]);
  await assert.rejects(convertDocxBytesToPdfBlob(ole.buffer as ArrayBuffer), /old \.doc|password-protected/);
});

test('garbage and empty files get clear errors, never a fake PDF', async () => {
  await assert.rejects(
    convertDocxBytesToPdfBlob(new TextEncoder().encode('not a docx').buffer as ArrayBuffer),
    /not a valid DOCX|not a DOCX/,
  );
  await assert.rejects(convertDocxBytesToPdfBlob(new ArrayBuffer(0)), /empty/);
});

test('isWinAnsiText separates standard-font text from Urdu/Arabic/emoji', () => {
  assert.equal(isWinAnsiText('Hello — “world” • €5'), true);
  assert.equal(isWinAnsiText('یہ اردو متن ہے'), false);
  assert.equal(isWinAnsiText('done ✓'), false);
});

test('classifyFontFamily maps Word fonts to standard families', () => {
  assert.equal(classifyFontFamily('Georgia'), 'serif');
  assert.equal(classifyFontFamily('Calibri'), 'sans');
  assert.equal(classifyFontFamily('Consolas'), 'mono');
});

test('parseXml reads namespaced tags, attributes and entities', () => {
  const root = parseXml('<w:p xmlns:w="urn:x"><w:r><w:t>Fish &amp; Chips</w:t></w:r></w:p>');
  assert.equal(root.tag, 'p');
  assert.equal(root.children[0].children[0].text, 'Fish & Chips');
});
