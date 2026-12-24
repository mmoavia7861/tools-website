/**
 * Excel to PDF utility: parse an XLSX workbook (or CSV) and render each
 * sheet as a clean table in a PDF — entirely in the browser. The XLSX
 * package is unzipped and its XML read directly; no library, no upload.
 * Honest limits: formulas show their last calculated value, charts/images
 * and exact Excel styling are not reproduced, and old .xls files must be
 * saved as .xlsx first.
 */
import { parseXml, isWinAnsiText } from './wordToPdf';

export const EXCEL_TO_PDF_MAX_FILE_BYTES = 25 * 1024 * 1024;
export const EXCEL_TO_PDF_MAX_ROWS = 10000;
export const EXCEL_TO_PDF_MAX_COLS = 50;

export interface ExcelSheet {
  name: string;
  rows: string[][];
  /** Excel column widths (characters), when the sheet declares them. */
  colWidths?: (number | undefined)[];
}

export type PdfOrientation = 'auto' | 'landscape' | 'portrait';

// ---------- CSV ----------
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') { cell += '"'; i++; }
        else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      rows.push(row); row = [];
    } else cell += ch;
  }
  if (cell !== '' || row.length > 0) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim() !== ''));
}

// ---------- ZIP (XLSX package) ----------
async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream()
    .pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function unzipPackage(bytes: Uint8Array, fileName: string): Promise<Map<string, Uint8Array>> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 22 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    throw new Error(`${fileName}: this is not an Excel .xlsx file. Choose an .xlsx or .csv file.`);
  }
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd === -1) throw new Error(`${fileName}: this Excel file is damaged. Re-save it in Excel and try again.`);
  const count = view.getUint16(eocd + 10, true);
  let offset = view.getUint32(eocd + 16, true);
  const files = new Map<string, Uint8Array>();
  let total = 0;
  for (let n = 0; n < count; n++) {
    if (offset + 46 > bytes.length || view.getUint32(offset, true) !== 0x02014b50) break;
    const method = view.getUint16(offset + 10, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const uncompressedSize = view.getUint32(offset + 24, true);
    const nameLen = view.getUint16(offset + 28, true);
    const extraLen = view.getUint16(offset + 30, true);
    const commentLen = view.getUint16(offset + 32, true);
    const localOffset = view.getUint32(offset + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(offset + 46, offset + 46 + nameLen));
    total += uncompressedSize;
    if (total > 250 * 1024 * 1024) {
      throw new Error(`${fileName}: expands to more than 250 MB and is too large for browser conversion.`);
    }
    if (localOffset + 30 <= bytes.length && view.getUint32(localOffset, true) === 0x04034b50) {
      const localNameLen = view.getUint16(localOffset + 26, true);
      const localExtraLen = view.getUint16(localOffset + 28, true);
      const start = localOffset + 30 + localNameLen + localExtraLen;
      const data = bytes.subarray(start, start + compressedSize);
      try {
        files.set(name, method === 0 ? new Uint8Array(data) : method === 8 ? await inflateRaw(data) : new Uint8Array());
      } catch {
        throw new Error(`${fileName}: this Excel file is damaged and could not be opened. Re-save it in Excel and try again.`);
      }
    }
    offset += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

type XmlNode = ReturnType<typeof parseXml>;
const kids = (node: XmlNode | undefined, tag: string) => node ? node.children.filter(c => c.tag === tag) : [];
const kid = (node: XmlNode | undefined, tag: string) => node?.children.find(c => c.tag === tag);
const attr = (node: XmlNode | undefined, name: string): string | undefined => {
  if (!node) return undefined;
  if (node.attrs[name] !== undefined) return node.attrs[name];
  for (const key of Object.keys(node.attrs)) {
    if ((key.includes(':') ? key.split(':').pop() : key) === name) return node.attrs[key];
  }
  return undefined;
};
const deepText = (node: XmlNode | undefined): string =>
  node ? node.text + node.children.map(deepText).join('') : '';

const columnIndex = (ref: string): number => {
  let index = 0;
  for (const ch of ref) {
    if (ch >= 'A' && ch <= 'Z') index = index * 26 + (ch.charCodeAt(0) - 64);
    else if (ch >= 'a' && ch <= 'z') index = index * 26 + (ch.charCodeAt(0) - 96);
    else break;
  }
  return index - 1;
};

/** Excel serial date (1900 system, incl. its leap-year bug) to ISO text. */
export function excelSerialToDate(serial: number): string {
  const ms = Math.round((serial - 25569) * 86400 * 1000);
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return String(serial);
  const iso = date.toISOString();
  return serial % 1 === 0 ? iso.slice(0, 10) : `${iso.slice(0, 10)} ${iso.slice(11, 16)}`;
}

const DATE_FORMAT_IDS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47, 50, 57]);
function dateStyleIndexes(stylesXml: string | undefined): Set<number> {
  const result = new Set<number>();
  if (!stylesXml) return result;
  const root = parseXml(stylesXml);
  const custom = new Map<string, string>();
  for (const fmt of kids(kid(root, 'numFmts'), 'numFmt')) {
    const id = attr(fmt, 'numFmtId');
    const code = attr(fmt, 'formatCode');
    if (id && code) custom.set(id, code);
  }
  kids(kid(root, 'cellXfs'), 'xf').forEach((xf, index) => {
    const id = Number(attr(xf, 'numFmtId') || 0);
    const code = custom.get(String(id)) || '';
    if (DATE_FORMAT_IDS.has(id) || /(^|[^a-z])[ymdhs]+([^a-z]|$)/i.test(code.replace(/"[^"]*"/g, ''))) {
      result.add(index);
    }
  });
  return result;
}

export async function parseXlsx(fileName: string, bytes: Uint8Array): Promise<ExcelSheet[]> {
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf) {
    throw new Error(`${fileName}: this is an old .xls file or a password-protected workbook. Open it in Excel, remove any password, save it as .xlsx, then convert again.`);
  }
  const files = await unzipPackage(bytes, fileName);
  const text = (path: string) => {
    const data = files.get(path);
    return data ? new TextDecoder('utf-8').decode(data) : undefined;
  };
  const workbookXml = text('xl/workbook.xml');
  if (!workbookXml) {
    throw new Error(`${fileName}: this file is not an Excel workbook (xl/workbook.xml is missing). Choose an .xlsx file.`);
  }
  const rels = new Map<string, string>();
  const relsXml = text('xl/_rels/workbook.xml.rels');
  if (relsXml) {
    for (const rel of parseXml(relsXml).children) {
      const id = attr(rel, 'Id');
      const target = attr(rel, 'Target');
      if (id && target) rels.set(id, target.replace(/^\//, '').replace(/^xl\//, ''));
    }
  }
  const shared: string[] = [];
  const sharedXml = text('xl/sharedStrings.xml');
  if (sharedXml) {
    for (const si of kids(parseXml(sharedXml), 'si')) shared.push(deepText(si));
  }
  const dateStyles = dateStyleIndexes(text('xl/styles.xml'));

  const sheets: ExcelSheet[] = [];
  const sheetNodes = kids(kid(parseXml(workbookXml), 'sheets'), 'sheet');
  sheetNodes.forEach((sheetNode, position) => {
    const name = attr(sheetNode, 'name') || `Sheet ${position + 1}`;
    const target = rels.get(attr(sheetNode, 'id') || '') || `worksheets/sheet${position + 1}.xml`;
    const sheetXml = text(`xl/${target}`) || text(target);
    if (!sheetXml) return;
    const root = parseXml(sheetXml);

    const colWidths: (number | undefined)[] = [];
    for (const col of kids(kid(root, 'cols'), 'col')) {
      const min = Number(attr(col, 'min') || 1) - 1;
      const max = Number(attr(col, 'max') || min + 1) - 1;
      const width = Number(attr(col, 'width'));
      if (Number.isFinite(width)) for (let c = min; c <= Math.min(max, EXCEL_TO_PDF_MAX_COLS - 1); c++) colWidths[c] = width;
    }

    const rows: string[][] = [];
    for (const rowNode of kids(kid(root, 'sheetData'), 'row')) {
      const row: string[] = [];
      for (const cell of kids(rowNode, 'c')) {
        const ref = attr(cell, 'r') || '';
        const col = ref ? columnIndex(ref) : row.length;
        if (col < 0 || col >= EXCEL_TO_PDF_MAX_COLS) continue;
        while (row.length <= col) row.push('');
        const type = attr(cell, 't');
        const valueNode = kid(cell, 'v');
        const raw = valueNode ? deepText(valueNode) : '';
        if (type === 's') row[col] = shared[Number(raw)] ?? '';
        else if (type === 'inlineStr') row[col] = deepText(kid(cell, 'is'));
        else if (type === 'b') row[col] = raw === '1' ? 'TRUE' : 'FALSE';
        else if (type === 'e' || type === 'str') row[col] = raw;
        else if (raw !== '' && Number.isFinite(Number(raw))) {
          const style = Number(attr(cell, 's'));
          row[col] = dateStyles.has(style)
            ? excelSerialToDate(Number(raw))
            : String(Math.round(Number(raw) * 1e10) / 1e10);
        } else row[col] = raw;
      }
      rows.push(row);
    }
    while (rows.length && rows[rows.length - 1].every(c => c.trim() === '')) rows.pop();
    sheets.push({ name, rows, colWidths });
  });
  return sheets;
}

// ---------- PDF rendering ----------
export interface ExcelToPdfResult {
  pdfData: Uint8Array;
  pdfName: string;
  sheetCount: number;
  rowCount: number;
  pageCount: number;
  preview: string[][];
}

const A4 = { width: 595.28, height: 841.89 };
const MARGIN = 36;

function wrapText(text: string, font: { widthOfTextAtSize: (t: string, s: number) => number }, size: number, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth || !line) line = candidate;
      else { lines.push(line); line = word; }
    }
    lines.push(line);
  }
  return lines.slice(0, 6);
}

export async function convertExcelToPdf(
  fileName: string,
  bytes: Uint8Array,
  orientation: PdfOrientation = 'auto',
  onProgress?: (done: number, total: number) => void
): Promise<ExcelToPdfResult> {
  if (bytes.byteLength > EXCEL_TO_PDF_MAX_FILE_BYTES) {
    throw new Error(`${fileName}: file is larger than 25 MB. Choose a smaller spreadsheet.`);
  }
  const lower = fileName.toLowerCase();
  let sheets: ExcelSheet[];
  if (lower.endsWith('.csv')) {
    sheets = [{ name: fileName.replace(/\.csv$/i, ''), rows: parseCsv(new TextDecoder('utf-8').decode(bytes)) }];
  } else if (lower.endsWith('.xlsx') || bytes[0] === 0x50) {
    sheets = await parseXlsx(fileName, bytes);
  } else if (lower.endsWith('.xls')) {
    throw new Error(`${fileName}: old .xls files are not supported. Open it in Excel, save it as .xlsx, then convert again.`);
  } else {
    throw new Error(`${fileName}: choose an Excel .xlsx or .csv file.`);
  }
  sheets = sheets.filter(sheet => sheet.rows.some(row => row.some(cell => cell.trim() !== '')));
  const totalRows = sheets.reduce((sum, sheet) => sum + sheet.rows.length, 0);
  if (sheets.length === 0 || totalRows === 0) {
    throw new Error(`${fileName}: no data found in this spreadsheet. Add some rows and try again.`);
  }
  if (totalRows > EXCEL_TO_PDF_MAX_ROWS) {
    throw new Error(`${fileName}: ${totalRows.toLocaleString()} rows is over the ${EXCEL_TO_PDF_MAX_ROWS.toLocaleString()} row browser limit. Split the sheet and convert in parts.`);
  }

  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.12, 0.16, 0.22);
  const grid = rgb(0.82, 0.85, 0.89);
  const headerBg = rgb(0.93, 0.95, 0.98);

  // Non-Latin cell text is rendered with the browser's own fonts to a
  // canvas image so Urdu/Arabic/CJK text is never dropped.
  const textImage = async (text: string, size: number, isBold: boolean) => {
    if (typeof document === 'undefined') return null;
    const scale = 3;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.font = `${isBold ? 'bold ' : ''}${size * scale}px sans-serif`;
    canvas.width = Math.max(1, Math.ceil(ctx.measureText(text).width) + 4);
    canvas.height = Math.ceil(size * scale * 1.4);
    const draw = canvas.getContext('2d');
    if (!draw) return null;
    draw.font = `${isBold ? 'bold ' : ''}${size * scale}px sans-serif`;
    draw.fillStyle = '#1e293b';
    draw.textBaseline = 'middle';
    draw.fillText(text, 2, canvas.height / 2);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) return null;
    const image = await doc.embedPng(new Uint8Array(await blob.arrayBuffer()));
    return { image, width: canvas.width / scale, height: canvas.height / scale };
  };

  let done = 0;
  for (const sheet of sheets) {
    const colCount = Math.min(EXCEL_TO_PDF_MAX_COLS, Math.max(...sheet.rows.map(r => r.length), 1));
    const landscape = orientation === 'landscape' || (orientation === 'auto' && colCount > 6);
    const pageWidth = landscape ? A4.height : A4.width;
    const pageHeight = landscape ? A4.width : A4.height;
    const usable = pageWidth - MARGIN * 2;

    // Column widths: Excel widths when declared, else content-based,
    // scaled to fit the page exactly.
    const weights = Array.from({ length: colCount }, (_, c) => {
      const declared = sheet.colWidths?.[c];
      if (declared) return Math.max(4, declared);
      const longest = Math.max(...sheet.rows.slice(0, 200).map(r => (r[c] || '').length), 4);
      return Math.min(42, Math.max(8, longest));
    });
    const weightSum = weights.reduce((a, b) => a + b, 0);
    const colWidths = weights.map(w => (w / weightSum) * usable);
    const fontSize = colCount > 10 ? 7.5 : colCount > 7 ? 8.5 : 9.5;
    const lineHeight = fontSize * 1.35;
    const pad = 4;

    let page = doc.addPage([pageWidth, pageHeight]);
    let y = pageHeight - MARGIN;
    const title = isWinAnsiText(sheet.name) ? sheet.name : 'Sheet';
    page.drawText(title, { x: MARGIN, y: y - 13, size: 13, font: bold, color: ink });
    y -= 26;

    const drawRow = async (row: string[], isHeader: boolean) => {
      const cells = Array.from({ length: colCount }, (_, c) => row[c] || '');
      const wrapped = cells.map((cell, c) =>
        wrapText(isWinAnsiText(cell) ? cell : cell, isHeader ? bold : font, fontSize, colWidths[c] - pad * 2));
      const lines = Math.max(...wrapped.map(w => w.length), 1);
      const height = lines * lineHeight + pad * 2;
      if (y - height < MARGIN + 14) {
        page = doc.addPage([pageWidth, pageHeight]);
        y = pageHeight - MARGIN;
        if (!isHeader && sheet.rows.length > 1) await drawRow(sheet.rows[0], true);
      }
      let x = MARGIN;
      for (let c = 0; c < colCount; c++) {
        if (isHeader) page.drawRectangle({ x, y: y - height, width: colWidths[c], height, color: headerBg });
        page.drawRectangle({ x, y: y - height, width: colWidths[c], height, borderColor: grid, borderWidth: 0.5 });
        for (let l = 0; l < wrapped[c].length; l++) {
          const text = wrapped[c][l];
          if (!text) continue;
          const baseline = y - pad - fontSize - l * lineHeight;
          if (isWinAnsiText(text)) {
            page.drawText(text, { x: x + pad, y: baseline, size: fontSize, font: isHeader ? bold : font, color: ink });
          } else {
            const rendered = await textImage(text, fontSize, isHeader);
            if (rendered) {
              const maxW = colWidths[c] - pad * 2;
              const w = Math.min(rendered.width, maxW);
              page.drawImage(rendered.image, { x: x + pad, y: baseline - 2, width: w, height: rendered.height * (w / rendered.width) });
            }
          }
        }
        x += colWidths[c];
      }
      y -= height;
    };

    for (let r = 0; r < sheet.rows.length; r++) {
      await drawRow(sheet.rows[r], r === 0);
      done++;
      if (onProgress && (r % 50 === 0 || r === sheet.rows.length - 1)) onProgress(done, totalRows);
    }
  }

  const pages = doc.getPages();
  pages.forEach((page, index) => {
    const { width } = page.getSize();
    const label = `Page ${index + 1} of ${pages.length}`;
    page.drawText(label, {
      x: width - MARGIN - font.widthOfTextAtSize(label, 8),
      y: 20, size: 8, font, color: rgb(0.45, 0.5, 0.58)
    });
  });

  const pdfData = await doc.save();
  return {
    pdfData,
    pdfName: `${fileName.replace(/\.(xlsx|csv|xls)$/i, '') || 'spreadsheet'}.pdf`,
    sheetCount: sheets.length,
    rowCount: totalRows,
    pageCount: pages.length,
    preview: sheets[0].rows.slice(0, 6)
  };
}
