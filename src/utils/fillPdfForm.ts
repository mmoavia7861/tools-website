/**
 * Fill PDF Form, entirely in the visitor's browser.
 * Two ways to fill, both real:
 *  1. AcroForm fields already inside the PDF are read with pdf-lib and
 *     written back, then flattened so every reader shows the same result.
 *  2. Click-anywhere text / tick / date annotations are drawn with pdf-lib
 *     at the exact normalized position the visitor clicked.
 * The preview is rendered from the same bytes that download, so what is
 * previewed is what is saved.
 */
import {
  PDFDocument, StandardFonts, rgb,
  PDFTextField, PDFCheckBox, PDFRadioGroup, PDFDropdown, PDFOptionList,
  PDFButton, PDFSignature,
} from 'pdf-lib';
import { isWinAnsiEncodable, hexToRgb01 } from './pdfEditorUtils';

export const FILL_FORM_MAX_BYTES = 50 * 1024 * 1024;

export type FillFieldType =
  | 'text' | 'checkbox' | 'radio' | 'dropdown' | 'optionList' | 'button' | 'signature' | 'unknown';

export interface FillFieldWidget {
  pageIndex: number;
  /** Normalized 0-1 box, origin top-left of the page. */
  x: number; y: number; width: number; height: number;
}

export interface FillField {
  name: string;
  type: FillFieldType;
  value: string | boolean;
  options: string[];
  readOnly: boolean;
  multiline: boolean;
  widgets: FillFieldWidget[];
}

export interface FillPageSize { width: number; height: number }

export interface FillInspection {
  pageCount: number;
  pageSizes: FillPageSize[];
  fields: FillField[];
}

export interface FillAnnotation {
  id: string;
  kind: 'text' | 'tick' | 'date';
  pageIndex: number;
  /** Normalized 0-1 click position, origin top-left. */
  x: number; y: number;
  text: string;
  fontSize: number;
  color: string;
  /** PNG bytes for text the standard PDF font cannot encode (e.g. Urdu),
   * rendered by the browser so shaping stays correct. */
  imagePng?: Uint8Array;
  imageWidthPt?: number;
  imageHeightPt?: number;
}

const baseName = (n: string) =>
  n.replace(/\.pdf$/i, '').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'document';
export const filledPdfName = (n: string) => `${baseName(n)}-filled.pdf`;

export function checkFillLimits(name: string, byteLength: number): void {
  if (byteLength > FILL_FORM_MAX_BYTES) {
    throw new Error(`${name}: this PDF is larger than 50 MB. Fill PDF Form supports up to 50 MB at a time — compress the PDF first, then fill it.`);
  }
}

export function todayDateText(now = new Date()): string {
  const pad = (v: number) => String(v).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Text the built-in PDF font can write directly (Latin/WinAnsi). */
export const canDrawAsPdfText = (text: string) => isWinAnsiEncodable(text);

async function loadDoc(name: string, bytes: Uint8Array): Promise<PDFDocument> {
  checkFillLimits(name, bytes.byteLength);
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (/encrypt|password/i.test(message)) {
      throw new Error(`${name}: this PDF is password-protected, so the form cannot be filled. Remove the password in your PDF reader first (or use Unlock PDF with the password you know), then try again. ToolsCresta never asks for your PDF password.`);
    }
    throw new Error(`${name}: this file could not be read as a PDF. It may be damaged or not a real PDF.`);
  }
  if (doc.isEncrypted) {
    throw new Error(`${name}: this PDF is password-protected, so the form cannot be filled. Remove the password first, then try again.`);
  }
  if (!doc.getPageCount()) throw new Error(`${name}: this PDF has no pages, so there is nothing to fill.`);
  return doc;
}

function fieldType(field: unknown): FillFieldType {
  if (field instanceof PDFTextField) return 'text';
  if (field instanceof PDFCheckBox) return 'checkbox';
  if (field instanceof PDFRadioGroup) return 'radio';
  if (field instanceof PDFDropdown) return 'dropdown';
  if (field instanceof PDFOptionList) return 'optionList';
  if (field instanceof PDFButton) return 'button';
  if (field instanceof PDFSignature) return 'signature';
  return 'unknown';
}

export async function inspectFillPdf(name: string, bytes: Uint8Array): Promise<FillInspection> {
  const doc = await loadDoc(name, bytes);
  const pages = doc.getPages();
  const pageSizes = pages.map(page => page.getSize());
  const fields: FillField[] = [];
  let formFields: ReturnType<PDFDocument['getForm']>['getFields'] extends () => infer T ? T : never = [];
  try {
    formFields = doc.getForm().getFields();
  } catch {
    formFields = [];
  }
  for (const field of formFields) {
    const type = fieldType(field);
    let value: string | boolean = '';
    let options: string[] = [];
    let multiline = false;
    try {
      if (field instanceof PDFTextField) {
        value = field.getText() || '';
        multiline = field.isMultiline();
      } else if (field instanceof PDFCheckBox) {
        value = field.isChecked();
      } else if (field instanceof PDFRadioGroup) {
        value = field.getSelected() || '';
        options = field.getOptions();
      } else if (field instanceof PDFDropdown) {
        value = field.getSelected()[0] || '';
        options = field.getOptions();
      } else if (field instanceof PDFOptionList) {
        value = field.getSelected()[0] || '';
        options = field.getOptions();
      }
    } catch { /* keep the empty default; the field still shows in the list */ }
    const widgets: FillFieldWidget[] = [];
    try {
      for (const widget of field.acroField.getWidgets()) {
        const rect = widget.getRectangle();
        const pageRef = widget.P();
        let pageIndex = pageRef ? pages.findIndex(page => page.ref === pageRef) : -1;
        if (pageIndex < 0 && pages.length === 1) pageIndex = 0;
        if (pageIndex < 0) continue;
        const size = pageSizes[pageIndex];
        widgets.push({
          pageIndex,
          x: Math.max(0, Math.min(1, rect.x / size.width)),
          y: Math.max(0, Math.min(1, 1 - (rect.y + rect.height) / size.height)),
          width: Math.max(0.01, Math.min(1, rect.width / size.width)),
          height: Math.max(0.01, Math.min(1, rect.height / size.height)),
        });
      }
    } catch { /* a field without a readable widget is still listed for filling */ }
    let readOnly = false;
    try { readOnly = field.isReadOnly(); } catch { /* default false */ }
    fields.push({ name: field.getName(), type, value, options, readOnly, multiline, widgets });
  }
  return { pageCount: pages.length, pageSizes, fields };
}

export interface ApplyFillOptions {
  /** AcroForm values by field name. */
  fieldValues: Record<string, string | boolean>;
  annotations: FillAnnotation[];
}

/**
 * Produce the filled PDF bytes. Throws a clear error instead of writing
 * broken text: AcroForm values in Urdu/Arabic script cannot be encoded by
 * the standard PDF font, so they are refused with guidance (click-anywhere
 * text supports Urdu through a browser-rendered image).
 */
export async function applyFillPdf(
  name: string,
  bytes: Uint8Array,
  options: ApplyFillOptions,
): Promise<Uint8Array> {
  const doc = await loadDoc(name, bytes);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const form = doc.getForm();
  let touchedForm = false;

  for (const [fieldName, value] of Object.entries(options.fieldValues)) {
    let field;
    try {
      field = form.getField(fieldName);
    } catch {
      continue; // field vanished between inspect and save; skip, never crash
    }
    if (field.isReadOnly()) continue;
    if (field instanceof PDFTextField) {
      const text = String(value ?? '');
      if (text && !canDrawAsPdfText(text)) {
        throw new Error(`The form field "${fieldName}" contains Urdu/Arabic or other script text that the built-in PDF font cannot write into a form field, so it was not saved as broken text. Use "Click anywhere" text on the page for Urdu — that is drawn correctly — or write this field in English.`);
      }
      field.setText(text);
      touchedForm = true;
    } else if (field instanceof PDFCheckBox) {
      if (value) field.check(); else field.uncheck();
      touchedForm = true;
    } else if (field instanceof PDFRadioGroup) {
      const text = String(value ?? '');
      if (text && field.getOptions().includes(text)) { field.select(text); touchedForm = true; }
    } else if (field instanceof PDFDropdown || field instanceof PDFOptionList) {
      const text = String(value ?? '');
      if (text && field.getOptions().includes(text)) { field.select(text); touchedForm = true; }
    }
  }

  if (touchedForm) {
    try {
      form.updateFieldAppearances(font);
    } catch { /* appearances regenerate on flatten/open in most readers */ }
    try {
      // Flatten so the filled values are real page content in every
      // reader and the preview matches the download exactly.
      form.flatten();
    } catch {
      // Some exotic forms refuse to flatten; keep the filled fields with
      // updated appearances rather than failing the whole download.
    }
  }

  const pages = doc.getPages();
  for (const ann of options.annotations) {
    const page = pages[ann.pageIndex];
    if (!page) continue;
    const { width, height } = page.getSize();
    const x = Math.max(0, Math.min(1, ann.x)) * width;
    const topY = Math.max(0, Math.min(1, ann.y)) * height;
    const { r, g, b } = hexToRgb01(ann.color || '#111827');
    const color = rgb(r, g, b);
    if (ann.kind === 'tick') {
      const s = Math.max(8, ann.fontSize);
      const baseY = height - topY;
      page.drawLine({ start: { x, y: baseY - s * 0.45 }, end: { x: x + s * 0.38, y: baseY - s * 0.85 }, thickness: Math.max(1.4, s * 0.14), color });
      page.drawLine({ start: { x: x + s * 0.38, y: baseY - s * 0.85 }, end: { x: x + s, y: baseY }, thickness: Math.max(1.4, s * 0.14), color });
      continue;
    }
    const text = ann.text.trim();
    if (!text) continue;
    if (ann.imagePng && ann.imageWidthPt && ann.imageHeightPt) {
      const image = await doc.embedPng(ann.imagePng);
      page.drawImage(image, {
        x,
        y: height - topY - ann.imageHeightPt,
        width: ann.imageWidthPt,
        height: ann.imageHeightPt,
      });
      continue;
    }
    if (!canDrawAsPdfText(text)) {
      throw new Error('That text contains Urdu/Arabic or other script characters. It was not written as broken text — please try again so the browser can render it, or write it in English.');
    }
    const size = Math.max(6, Math.min(72, ann.fontSize || 12));
    text.split('\n').forEach((line, i) => {
      if (!line) return;
      page.drawText(line, {
        x,
        y: height - topY - size * (i + 0.85),
        size,
        font,
        color,
        maxWidth: Math.max(20, width - x - 8),
      });
    });
  }

  doc.setProducer('ToolsCresta Fill PDF Form (on-device)');
  doc.setCreator('ToolsCresta');
  const out = await doc.save({ useObjectStreams: true });
  // Verify the result really reopens with the same page count.
  const check = await PDFDocument.load(out);
  if (check.getPageCount() !== pages.length) {
    throw new Error('The filled PDF could not be verified. Please try again.');
  }
  return out;
}
