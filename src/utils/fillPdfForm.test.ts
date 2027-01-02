import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import {
  inspectFillPdf, applyFillPdf, filledPdfName, todayDateText,
  checkFillLimits, canDrawAsPdfText, FILL_FORM_MAX_BYTES,
} from './fillPdfForm';

async function makeFormPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([612, 792]);
  page.drawText('Admission Form', { x: 50, y: 730, size: 18, font });
  page.drawText('Name:', { x: 50, y: 690, size: 12, font });
  page.drawText('Agree:', { x: 50, y: 640, size: 12, font });
  const form = doc.getForm();
  const name = form.createTextField('student.name');
  name.addToPage(page, { x: 110, y: 682, width: 240, height: 20, font });
  const agree = form.createCheckBox('student.agree');
  agree.addToPage(page, { x: 110, y: 636, width: 16, height: 16 });
  const course = form.createDropdown('student.course');
  course.addOptions(['BS IT', 'BS CS']);
  course.addToPage(page, { x: 110, y: 590, width: 180, height: 20, font });
  const page2 = doc.addPage([612, 792]);
  page2.drawText('Plain page with no fields', { x: 50, y: 720, size: 12, font });
  return doc.save();
}

test('inspect finds AcroForm text, checkbox and dropdown fields with widgets', async () => {
  const inspection = await inspectFillPdf('form.pdf', await makeFormPdf());
  assert.equal(inspection.pageCount, 2);
  const byName = new Map(inspection.fields.map(f => [f.name, f]));
  assert.equal(byName.get('student.name')?.type, 'text');
  assert.equal(byName.get('student.agree')?.type, 'checkbox');
  assert.deepEqual(byName.get('student.course')?.options, ['BS IT', 'BS CS']);
  const widget = byName.get('student.name')?.widgets[0];
  assert.ok(widget, 'text field widget position must be readable for overlay');
  assert.equal(widget.pageIndex, 0);
  assert.ok(widget.x > 0.1 && widget.x < 0.3);
  assert.ok(widget.y > 0 && widget.y < 0.3);
});

test('apply fills AcroForm fields, flattens, and click-anywhere text/tick/date reopen', async () => {
  const bytes = await makeFormPdf();
  const out = await applyFillPdf('form.pdf', bytes, {
    fieldValues: { 'student.name': 'Ali Raza', 'student.agree': true, 'student.course': 'BS IT' },
    annotations: [
      { id: 'a1', kind: 'text', pageIndex: 1, x: 0.2, y: 0.3, text: 'Written anywhere', fontSize: 13, color: '#111827' },
      { id: 'a2', kind: 'tick', pageIndex: 0, x: 0.5, y: 0.4, text: '✓', fontSize: 16, color: '#047857' },
      { id: 'a3', kind: 'date', pageIndex: 1, x: 0.2, y: 0.5, text: todayDateText(new Date(2027, 0, 2)), fontSize: 12, color: '#111827' },
    ],
  });
  assert.equal(new TextDecoder().decode(out.slice(0, 4)), '%PDF');
  const reopened = await PDFDocument.load(out);
  assert.equal(reopened.getPageCount(), 2);
  assert.equal(reopened.getForm().getFields().length, 0, 'filled form is flattened for every reader');
  // The written text is real selectable page content, not a picture.
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: out.slice() }).promise;
  const page1 = await (await doc.getPage(1)).getTextContent();
  const page2 = await (await doc.getPage(2)).getTextContent();
  const text1 = page1.items.map(i => ('str' in i ? i.str : '')).join(' ');
  const text2 = page2.items.map(i => ('str' in i ? i.str : '')).join(' ');
  assert.match(text1, /Ali Raza/);
  assert.match(text2, /Written anywhere/);
  assert.match(text2, /2027-01-02/);
  await doc.loadingTask.destroy();
});

test('Urdu in an AcroForm field is refused honestly, never broken text', async () => {
  const bytes = await makeFormPdf();
  assert.equal(canDrawAsPdfText('Ali Raza'), true);
  assert.equal(canDrawAsPdfText('علی رضا'), false);
  await assert.rejects(
    () => applyFillPdf('form.pdf', bytes, {
      fieldValues: { 'student.name': 'علی رضا' },
      annotations: [],
    }),
    /Urdu\/Arabic.*not saved as broken text/s,
  );
});

test('limits, naming and date helper', () => {
  assert.equal(FILL_FORM_MAX_BYTES, 50 * 1024 * 1024);
  assert.throws(() => checkFillLimits('big.pdf', FILL_FORM_MAX_BYTES + 1), /50 MB/);
  assert.equal(filledPdfName('Admission Form.pdf'), 'Admission-Form-filled.pdf');
  assert.equal(todayDateText(new Date(2027, 11, 9)), '2027-12-09');
});
