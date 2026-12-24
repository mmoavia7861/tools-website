/**
 * PDF to Excel utility: extract selectable text with pdf.js, group it into
 * rows/columns by position, and write a real XLSX workbook (one sheet per
 * page) or CSV — entirely in the browser. Scanned/image PDFs have no
 * selectable text and need OCR; that limit is reported, never faked.
 */
import { validatePdfBytes } from './pdf';
import { createZip } from './splitPdf';

export const PDF_TO_EXCEL_MAX_FILE_BYTES = 25 * 1024 * 1024;
export const PDF_TO_EXCEL_MAX_PAGES = 200;

export interface TextItemLike {
  str: string;
  transform: number[];
  width?: number;
  height?: number;
}

export type CellValue = string | number;
export type SheetRows = CellValue[][];

const NUMERIC = /^-?\(?[\d,]+(?:\.\d+)?\)?%?$/;

export function cellValue(text: string): CellValue {
  const trimmed = text.trim();
  if (NUMERIC.test(trimmed) && /\d/.test(trimmed)) {
    const negative = trimmed.startsWith('(') && trimmed.endsWith(')');
    const percent = trimmed.endsWith('%');
    const numeric = Number(trimmed.replace(/[(),%]/g, ''));
    if (Number.isFinite(numeric)) {
      const value = (negative ? -numeric : numeric) / (percent ? 100 : 1);
      // Keep integers exact; avoid float noise for percents.
      return Math.round(value * 1e10) / 1e10;
    }
  }
  return trimmed;
}

/**
 * Group positioned text items into table rows: items whose baselines are
 * close share a row; within a row, a wide horizontal gap starts a new
 * column cell, a narrow gap joins with a space.
 */
export function rowsFromTextItems(items: TextItemLike[]): SheetRows {
  const placed = items
    .filter(item => item.str && item.str.trim())
    .map(item => ({
      text: item.str.trim(),
      x: item.transform[4],
      y: item.transform[5],
      width: item.width ?? item.str.length * Math.max(4, Math.abs(item.transform[0]) * 0.5),
      height: Math.abs(item.transform[3]) || item.height || 10
    }))
    .sort((a, b) => b.y - a.y || a.x - b.x);

  const rows: typeof placed[] = [];
  for (const item of placed) {
    const row = rows.find(r => Math.abs(r[0].y - item.y) <= Math.max(2, item.height * 0.5));
    if (row) row.push(item);
    else rows.push([item]);
  }

  return rows.map(row => {
    const sorted = [...row].sort((a, b) => a.x - b.x);
    const cells: string[] = [];
    let current = '';
    let prevEnd: number | null = null;
    for (const item of sorted) {
      if (prevEnd !== null) {
        const gap = item.x - prevEnd;
        if (gap > Math.max(14, item.height * 1.6)) {
          cells.push(current);
          current = item.text;
        } else {
          current = current ? `${current} ${item.text}` : item.text;
        }
      } else {
        current = item.text;
      }
      prevEnd = item.x + item.width;
    }
    if (current) cells.push(current);
    return cells.map(cellValue);
  }).filter(row => row.length > 0);
}

const escapeXml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;')
    // Strip characters XML 1.0 forbids.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');

const columnName = (index: number): string => {
  let name = '';
  let n = index + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    name = String.fromCharCode(65 + rem) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
};

function sheetXml(rows: SheetRows): string {
  const body = rows.map((row, r) => {
    const cells = row.map((value, c) => {
      const ref = `${columnName(c)}${r + 1}`;
      return typeof value === 'number'
        ? `<c r="${ref}"><v>${value}</v></c>`
        : `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(String(value))}</t></is></c>`;
    }).join('');
    return `<row r="${r + 1}">${cells}</row>`;
  }).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${body}</sheetData></worksheet>`;
}

/** Build a real .xlsx workbook: one sheet per PDF page. */
export function buildXlsx(sheets: { name: string; rows: SheetRows }[]): Uint8Array {
  const enc = new TextEncoder();
  const safeName = (name: string, i: number) =>
    (name.replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31) || `Page ${i + 1}`);
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`;
  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  const workbook = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((sheet, i) => `<sheet name="${escapeXml(safeName(sheet.name, i))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`;
  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}</Relationships>`;
  return createZip([
    { name: '[Content_Types].xml', data: enc.encode(contentTypes) },
    { name: '_rels/.rels', data: enc.encode(rels) },
    { name: 'xl/workbook.xml', data: enc.encode(workbook) },
    { name: 'xl/_rels/workbook.xml.rels', data: enc.encode(workbookRels) },
    ...sheets.map((sheet, i) => ({
      name: `xl/worksheets/sheet${i + 1}.xml`,
      data: enc.encode(sheetXml(sheet.rows))
    }))
  ]);
}

export function buildCsv(sheets: { name: string; rows: SheetRows }[]): string {
  const quote = (value: CellValue) => {
    const text = String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return sheets
    .map(sheet => sheet.rows.map(row => row.map(quote).join(',')).join('\r\n'))
    .join('\r\n');
}

export interface PdfToExcelResult {
  xlsxName: string;
  xlsxData: Uint8Array;
  csvName: string;
  csvData: Uint8Array;
  pageCount: number;
  rowCount: number;
  preview: SheetRows;
}

const baseName = (name: string) =>
  name.replace(/\.pdf$/i, '').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'document';

export async function convertPdfToExcel(
  name: string,
  bytes: Uint8Array,
  onProgress?: (done: number, total: number) => void
): Promise<PdfToExcelResult> {
  const validation = validatePdfBytes(bytes, PDF_TO_EXCEL_MAX_FILE_BYTES);
  if (!validation.valid) {
    throw new Error(`${name}: ${validation.error || 'Not a valid PDF file.'}`);
  }
  const pdfjs = await import('pdfjs-dist');
  const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const task = pdfjs.getDocument({ data: bytes.slice(), useSystemFonts: true });
  try {
    let doc;
    try {
      doc = await task.promise;
    } catch {
      throw new Error(`${name}: this PDF is damaged or password-protected and cannot be converted. Remove the password first, then try again.`);
    }
    if (doc.numPages === 0) throw new Error(`${name}: this PDF has no pages to convert.`);
    if (doc.numPages > PDF_TO_EXCEL_MAX_PAGES) {
      throw new Error(`${name}: this PDF has ${doc.numPages} pages. PDF to Excel supports up to ${PDF_TO_EXCEL_MAX_PAGES} pages at a time.`);
    }
    const sheets: { name: string; rows: SheetRows }[] = [];
    let rowCount = 0;
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const rows = rowsFromTextItems(content.items as TextItemLike[]);
      sheets.push({ name: `Page ${i}`, rows });
      rowCount += rows.length;
      onProgress?.(i, doc.numPages);
      if (i % 10 === 0) await new Promise(resolve => setTimeout(resolve, 0));
    }
    if (rowCount === 0) {
      throw new Error(`${name}: no selectable text found. Scanned PDFs require OCR, so Excel conversion cannot read this file.`);
    }
    const xlsxData = buildXlsx(sheets);
    // Verify the workbook is a real ZIP/XLSX before offering it.
    if (!(xlsxData[0] === 0x50 && xlsxData[1] === 0x4b)) {
      throw new Error('The Excel file could not be created. Please try again.');
    }
    const base = baseName(name);
    return {
      xlsxName: `${base}.xlsx`,
      xlsxData,
      csvName: `${base}.csv`,
      csvData: new TextEncoder().encode('﻿' + buildCsv(sheets)),
      pageCount: doc.numPages,
      rowCount,
      preview: sheets[0]?.rows.slice(0, 8) ?? []
    };
  } finally {
    await task.destroy().catch(() => undefined);
  }
}
