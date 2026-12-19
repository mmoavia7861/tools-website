// Shared PDF -> Word (.docx) conversion used by the PDF to Word tool and by
// the PDF Editor's "Export as Word" button. It extracts selectable text with
// PDF.js and rebuilds it as editable Word paragraphs grouped by line.
//
// Honest limits: this is text extraction, not layout reconstruction. Exact
// positioning, fonts, images, highlights and other drawings do not carry
// over, and scanned/image PDFs have no selectable text to extract (OCR is
// required for those).

export interface PdfTextItemLike {
  str: string;
  x: number;
  y: number;
}

/** Group extracted text items into reading-order lines (top to bottom). */
export function groupTextItemsIntoLines(items: PdfTextItemLike[]): string[] {
  const lines = new Map<number, { x: number; text: string }[]>();
  for (const item of items) {
    if (!item.str.trim()) continue;
    const y = Math.round(item.y / 4) * 4;
    const list = lines.get(y) || [];
    list.push({ x: item.x, text: item.str });
    lines.set(y, list);
  }
  return [...lines]
    .sort((a, b) => b[0] - a[0])
    .map(([, words]) => words.sort((a, b) => a.x - b.x).map((w) => w.text).join(' '));
}

export async function convertPdfBytesToDocxBlob(bytes: ArrayBuffer | Uint8Array): Promise<Blob> {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (new TextDecoder('latin1').decode(data.slice(0, 5)) !== '%PDF-') {
    throw new Error('Invalid PDF file.');
  }
  const pdfjs = await import('pdfjs-dist');
  // Vite must bundle the matching PDF.js worker; an unresolved bare package URL can fail in production.
  const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const { Document, Packer, Paragraph, TextRun } = await import('docx');
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(data), useSystemFonts: true, disableFontFace: true });
  const pdf = await loadingTask.promise;
  try {
    if (pdf.numPages > 60) throw new Error('This free converter supports up to 60 PDF pages.');
    const paragraphs: InstanceType<typeof Paragraph>[] = [];
    let characters = 0;
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const content = await page.getTextContent();
      const items: PdfTextItemLike[] = [];
      for (const item of content.items) {
        if (!('str' in item) || !item.str.trim()) continue;
        items.push({ str: item.str, x: item.transform[4], y: item.transform[5] });
        characters += item.str.length;
        if (characters > 300000) throw new Error('Document contains too much text for browser conversion.');
      }
      paragraphs.push(new Paragraph({ children: [new TextRun({ text: 'Page ' + pageNum, bold: true })] }));
      for (const line of groupTextItemsIntoLines(items)) {
        paragraphs.push(new Paragraph({ text: line }));
      }
    }
    if (!characters) {
      throw new Error('No selectable text found. Scanned PDFs require OCR, so Word export cannot read this file.');
    }
    const doc = new Document({ sections: [{ children: paragraphs }] });
    return await Packer.toBlob(doc);
  } finally {
    // pdfjs-dist 6 removed PDFDocumentProxy.destroy().
    // Always terminate the loading task instead, including after a successful export.
    await loadingTask.destroy();
  }
}
