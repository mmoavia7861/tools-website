// Shared PDF -> Word (.docx) conversion used by the PDF to Word tool and by
// the PDF Editor's "Export as Word" button.
//
// Layout-preserving: every PDF page becomes a Word page of the same size,
// each text line is an absolutely positioned frame at its original place
// with the original font size, weight, style and colour, and embedded
// images / drawn lines are placed where they were. The result is editable
// Word text that looks like the PDF, not a plain paragraph dump.
//
// Honest limits: scanned/image PDFs have no selectable text (OCR required),
// exact embedded fonts are mapped to the closest standard Word font, and
// complex vector artwork is approximated as positioned line images.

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

export interface FontStyle {
  family: string;
  bold: boolean;
  italic: boolean;
}

/** Classify a PDF BaseFont name (e.g. "ABCDEE+TimesNewRomanPS-BoldMT"). */
export function classifyFontName(baseFont: string, fallbackFamily = ''): FontStyle {
  const raw = baseFont.replace(/^\/[A-Z]{6}\+/, '').replace(/^\//, '');
  const name = raw.replace(/[-,].*$/, '');
  const lower = raw.toLowerCase();
  const bold = /bold|black|heavy|semibold|demibold/.test(lower);
  const italic = /italic|oblique/.test(lower);
  const map: [RegExp, string][] = [
    [/times|liberationserif|nimbusroman/i, 'Times New Roman'],
    [/georgia/i, 'Georgia'],
    [/garamond/i, 'Garamond'],
    [/cambria/i, 'Cambria'],
    [/bookantiqua|palatino/i, 'Palatino Linotype'],
    [/century/i, 'Century Schoolbook'],
    [/courier|liberationmono/i, 'Courier New'],
    [/arial|helvetica|liberationsans/i, 'Arial'],
    [/calibri/i, 'Calibri'],
    [/gadugi/i, 'Gadugi'],
    [/verdana/i, 'Verdana'],
    [/tahoma/i, 'Tahoma'],
    [/trebuchet/i, 'Trebuchet MS'],
    [/comic/i, 'Comic Sans MS'],
    [/impact/i, 'Impact'],
    [/segoe/i, 'Segoe UI'],
    [/roboto/i, 'Roboto'],
    [/opensans/i, 'Open Sans'],
    [/lato/i, 'Lato'],
    [/montserrat/i, 'Montserrat'],
  ];
  for (const [pattern, family] of map) {
    if (pattern.test(name)) return { family, bold, italic };
  }
  if (/mono/.test(fallbackFamily)) return { family: 'Courier New', bold, italic };
  if (/serif/.test(fallbackFamily) && !/sans/.test(fallbackFamily)) {
    return { family: 'Times New Roman', bold, italic };
  }
  if (/sans/.test(fallbackFamily)) return { family: 'Calibri', bold, italic };
  const cleaned = name.replace(/PSMT$|MT$/, '').replace(/([a-z])([A-Z])/g, '$1 $2').trim();
  return { family: cleaned || 'Calibri', bold, italic };
}

// --- minimal PNG encoder (RGBA) so extracted images work in any browser ---
const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = -1;
  for (let i = 0; i < bytes.length; i++) crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ bytes[i]) & 0xff];
  return (crc ^ -1) >>> 0;
}

async function encodePng(rgba: Uint8Array, width: number, height: number): Promise<Uint8Array> {
  const raw = new Uint8Array((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    raw.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), y * (width * 4 + 1) + 1);
  }
  const compressed = new Uint8Array(
    await new Response(
      new Blob([raw as BlobPart]).stream().pipeThrough(new CompressionStream('deflate')),
    ).arrayBuffer(),
  );
  const chunk = (type: string, data: Uint8Array) => {
    const out = new Uint8Array(12 + data.length);
    const view = new DataView(out.buffer);
    view.setUint32(0, data.length);
    out.set(new TextEncoder().encode(type), 4);
    out.set(data, 8);
    view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
    return out;
  };
  const ihdr = new Uint8Array(13);
  const ihdrView = new DataView(ihdr.buffer);
  ihdrView.setUint32(0, width);
  ihdrView.setUint32(4, height);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', new Uint8Array(0)),
  ];
  const png = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    png.set(part, offset);
    offset += part.length;
  }
  return png;
}

interface PlacedImage {
  png: Uint8Array;
  x: number; // points from page left
  y: number; // points from page top
  width: number;
  height: number;
}

interface TextRunData {
  str: string;
  x: number;
  baseline: number; // points from page top
  width: number;
  size: number;
  style: FontStyle;
  color: string;
}

type Matrix = [number, number, number, number, number, number];
const multiply = (a: Matrix, b: Matrix): Matrix => [
  a[0] * b[0] + a[1] * b[2],
  a[0] * b[1] + a[1] * b[3],
  a[2] * b[0] + a[3] * b[2],
  a[2] * b[1] + a[3] * b[3],
  a[4] * b[0] + a[5] * b[2] + b[4],
  a[4] * b[1] + a[5] * b[3] + b[5],
];
const applyMatrix = (m: Matrix, x: number, y: number): [number, number] => [
  m[0] * x + m[2] * y + m[4],
  m[1] * x + m[3] * y + m[5],
];

function colorToHex(value: unknown): string | null {
  if (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)) return value.slice(1).toUpperCase();
  if (Array.isArray(value) && value.length >= 3) {
    return value
      .slice(0, 3)
      .map((v) => Math.max(0, Math.min(255, Math.round(Number(v) * (Number(v) <= 1 ? 255 : 1)))))
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
  }
  return null;
}

/** Font BaseFont names per page, in resource order, via pdf-lib. */
async function fontNamesByPage(data: Uint8Array): Promise<string[][]> {
  try {
    const { PDFDocument, PDFName } = await import('pdf-lib');
    const doc = await PDFDocument.load(data.slice(), { ignoreEncryption: true });
    return doc.getPages().map((page) => {
      const names: string[] = [];
      try {
        const resources = page.node.Resources();
        const fonts = resources?.lookup(PDFName.of('Font')) as
          | { keys: () => unknown[]; get: (key: unknown) => unknown }
          | undefined;
        if (fonts) {
          for (const key of fonts.keys()) {
            const ref = fonts.get(key);
            const font = doc.context.lookup(ref as never) as
              | { get: (key: unknown) => { toString: () => string } | undefined }
              | undefined;
            names.push(font?.get(PDFName.of('BaseFont'))?.toString() || '');
          }
        }
      } catch {
        /* best effort */
      }
      return names;
    });
  } catch {
    return [];
  }
}

export async function convertPdfBytesToDocxBlob(bytes: ArrayBuffer | Uint8Array): Promise<Blob> {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (new TextDecoder('latin1').decode(data.slice(0, 5)) !== '%PDF-') {
    throw new Error('Invalid PDF file.');
  }
  const pdfjs = await import('pdfjs-dist');
  const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const docx = await import('docx');
  const {
    AlignmentType,
    Document,
    FrameAnchorType,
    FrameWrap,
    HorizontalPositionRelativeFrom,
    ImageRun,
    Packer,
    Paragraph,
    TextRun,
    TextWrappingType,
    VerticalPositionRelativeFrom,
  } = docx;
  const OPS = pdfjs.OPS as unknown as Record<string, number>;
  const baseFonts = await fontNamesByPage(data);
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(data), useSystemFonts: true });
  const pdf = await loadingTask.promise;
  try {
    if (pdf.numPages > 60) throw new Error('This free converter supports up to 60 PDF pages.');
    const sections = [];
    let characters = 0;

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1 });
      const pageWidth = viewport.width;
      const pageHeight = viewport.height;
      const operatorList = await page.getOperatorList().catch(() => null);
      const content = await page.getTextContent();

      // Walk the operator list once: text colours in show order, placed
      // images, and drawn paths (rules, borders, signature strokes).
      const showEvents: { text: string; color: string }[] = [];
      const images: PlacedImage[] = [];
      interface PathSeg { pts: [number, number][]; stroke: string | null; fill: string | null; lineWidth: number; close: boolean }
      const paths: PathSeg[] = [];
      if (operatorList) {
        let ctm: Matrix = [1, 0, 0, 1, 0, 0];
        const stack: Matrix[] = [];
        let fill: string | null = '000000';
        let stroke: string | null = null;
        let lineWidth = 1;
        let inAnnotation = false;
        const toPage = (x: number, y: number): [number, number] => {
          const [px, py] = applyMatrix(ctm, x, y);
          // PDF user space is bottom-left; viewport transform flips to top-left.
          const m = pdfjs.Util.transform(viewport.transform, [1, 0, 0, 1, px, py]);
          return [m[4], m[5]];
        };
        for (let i = 0; i < operatorList.fnArray.length; i++) {
          const fn = operatorList.fnArray[i];
          const args = operatorList.argsArray[i] as unknown[];
          if (fn === OPS.beginAnnotation) inAnnotation = true;
          else if (fn === OPS.endAnnotation) inAnnotation = false;
          else if (fn === OPS.save) stack.push([...ctm] as Matrix);
          else if (fn === OPS.restore) ctm = stack.pop() || [1, 0, 0, 1, 0, 0];
          else if (fn === OPS.transform) ctm = multiply(args as Matrix, ctm);
          else if (fn === OPS.setFillRGBColor) fill = colorToHex(args[0]) || fill;
          else if (fn === OPS.setFillGray) {
            const g = Math.round(Number(args[0]) * 255).toString(16).padStart(2, '0');
            fill = `${g}${g}${g}`.toUpperCase();
          } else if (fn === OPS.setStrokeRGBColor) stroke = colorToHex(args[0]) || stroke;
          else if (fn === OPS.setLineWidth) lineWidth = Number(args[0]) || 1;
          else if (fn === OPS.showText || fn === OPS.showSpacedText) {
            const glyphs = args[0] as ({ unicode?: string } | number)[];
            const text = glyphs.map((g) => (typeof g === 'number' ? '' : g.unicode || '')).join('');
            if (text.trim()) showEvents.push({ text: text.trim(), color: fill || '000000' });
          } else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject) {
            try {
              const img = (await new Promise<unknown>((resolve) => {
                if (fn === OPS.paintInlineImageXObject) resolve(args[0]);
                else page.objs.get(args[0] as string, resolve);
              })) as { width: number; height: number; kind: number; data?: Uint8Array; bitmap?: ImageBitmap } | null;
              if (img && img.width > 0 && img.height > 0 && images.length < 40) {
                const corners = [toPage(0, 0), toPage(1, 0), toPage(0, 1), toPage(1, 1)];
                const xs = corners.map((c) => c[0]);
                const ys = corners.map((c) => c[1]);
                const x = Math.min(...xs);
                const y = Math.min(...ys);
                const w = Math.max(...xs) - x;
                const h = Math.max(...ys) - y;
                if (w > 2 && h > 2) {
                  const rgba = new Uint8Array(img.width * img.height * 4);
                  if (img.bitmap && typeof document !== 'undefined') {
                    const canvas = document.createElement('canvas');
                    canvas.width = img.width;
                    canvas.height = img.height;
                    const ctx = canvas.getContext('2d');
                    if (ctx) {
                      ctx.drawImage(img.bitmap, 0, 0);
                      rgba.set(ctx.getImageData(0, 0, img.width, img.height).data);
                    }
                  } else if (img.data) {
                    const src = img.data;
                    for (let p = 0; p < img.width * img.height; p++) {
                      if (img.kind === 3) rgba.set(src.subarray(p * 4, p * 4 + 4), p * 4);
                      else if (img.kind === 2) {
                        rgba[p * 4] = src[p * 3];
                        rgba[p * 4 + 1] = src[p * 3 + 1];
                        rgba[p * 4 + 2] = src[p * 3 + 2];
                        rgba[p * 4 + 3] = 255;
                      } else {
                        const byte = src[Math.floor(p / 8)] || 0;
                        const bit = (byte >> (7 - (p % 8))) & 1;
                        const v = bit ? 0 : 255;
                        rgba[p * 4] = v;
                        rgba[p * 4 + 1] = v;
                        rgba[p * 4 + 2] = v;
                        rgba[p * 4 + 3] = 255;
                      }
                    }
                  }
                  images.push({ png: await encodePng(rgba, img.width, img.height), x, y, width: w, height: h });
                }
              }
            } catch {
              /* one broken image must not sink the export */
            }
          } else if (fn === OPS.constructPath && !inAnnotation && paths.length < 400) {
            // pdfjs-dist 6: [paintOp, [op, ...coords, op, ...coords], minMax]
            const paintOp = args[0] as number;
            const flat = Array.from(args[1] as ArrayLike<number>);
            const pathOps: number[] = [];
            const coords: number[] = [];
            for (let fi = 0; fi < flat.length;) {
              const op = flat[fi++];
              pathOps.push(op);
              const count = op === OPS.moveTo || op === OPS.lineTo ? 2 : op === OPS.curveTo ? 6 : op === OPS.curveTo2 || op === OPS.curveTo3 || op === OPS.rectangle ? 4 : 0;
              for (let k = 0; k < count; k++) coords.push(flat[fi++]);
            }
            let ci = 0;
            let current: [number, number][] = [];
            let close = false;
            const flush = (paintOp: number) => {
              if (current.length > 1) {
                paths.push({
                  pts: current,
                  stroke: paintOp === OPS.fill || paintOp === OPS.eoFill ? null : stroke,
                  fill: paintOp === OPS.stroke || paintOp === OPS.endPath ? null : fill,
                  lineWidth,
                  close,
                });
              }
              current = [];
              close = false;
            };
            for (const op of pathOps) {
              if (op === OPS.moveTo) {
                if (current.length > 1) flush(paintOp);
                current = [toPage(coords[ci++], coords[ci++])];
              } else if (op === OPS.lineTo) current.push(toPage(coords[ci++], coords[ci++]));
              else if (op === OPS.curveTo) {
                const [x1, y1, x2, y2, x3, y3] = coords.slice(ci, ci + 6);
                ci += 6;
                const start = current[current.length - 1] || toPage(x1, y1);
                for (let s = 1; s <= 12; s++) {
                  const t = s / 12;
                  const mt = 1 - t;
                  const px = mt ** 3 * start[0] + 3 * mt * mt * t * toPage(x1, y1)[0] + 3 * mt * t * t * toPage(x2, y2)[0] + t ** 3 * toPage(x3, y3)[0];
                  const py = mt ** 3 * start[1] + 3 * mt * mt * t * toPage(x1, y1)[1] + 3 * mt * t * t * toPage(x2, y2)[1] + t ** 3 * toPage(x3, y3)[1];
                  current.push([px, py]);
                }
              } else if (op === OPS.curveTo2) {
                ci += 4;
                current.push(toPage(coords[ci - 2], coords[ci - 1]));
              } else if (op === OPS.curveTo3) {
                ci += 4;
                current.push(toPage(coords[ci - 2], coords[ci - 1]));
              } else if (op === OPS.rectangle) {
                const [rx, ry, rw, rh] = coords.slice(ci, ci + 4);
                ci += 4;
                current = [toPage(rx, ry), toPage(rx + rw, ry), toPage(rx + rw, ry + rh), toPage(rx, ry + rh)];
                close = true;
              } else if (op === OPS.closePath) close = true;
              else flush(op);
            }
            if (current.length > 1) flush(paintOp);
          }
        }
      }

      // Rasterize drawn paths (rules/borders/strokes) into one transparent
      // overlay image per page, placed exactly over the page.
      if (paths.length) {
        const scale = 3;
        const w = Math.ceil(pageWidth * scale);
        const h = Math.ceil(pageHeight * scale);
        const rgba = new Uint8Array(w * h * 4);
        const paint = (px: number, py: number, hex: string) => {
          const x = Math.round(px * scale);
          const y = Math.round(py * scale);
          if (x < 0 || y < 0 || x >= w || y >= h) return;
          const o = (y * w + x) * 4;
          rgba[o] = parseInt(hex.slice(0, 2), 16);
          rgba[o + 1] = parseInt(hex.slice(2, 4), 16);
          rgba[o + 2] = parseInt(hex.slice(4, 6), 16);
          rgba[o + 3] = 255;
        };
        for (const path of paths) {
          const pts = path.close ? [...path.pts, path.pts[0]] : path.pts;
          if (path.fill && pts.length > 2) {
            const ys = pts.map((p) => p[1]);
            for (let y = Math.min(...ys); y <= Math.max(...ys); y += 1 / scale) {
              const nodes: number[] = [];
              for (let s = 0; s < pts.length - 1; s++) {
                const [x1, y1] = pts[s];
                const [x2, y2] = pts[s + 1];
                if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) nodes.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
              }
              nodes.sort((a, b) => a - b);
              for (let n = 0; n + 1 < nodes.length; n += 2) {
                for (let x = nodes[n]; x <= nodes[n + 1]; x += 1 / scale) paint(x, y, path.fill);
              }
            }
          }
          if (path.stroke) {
            const radius = Math.max(0.4, path.lineWidth / 2);
            for (let s = 0; s < pts.length - 1; s++) {
              const [x1, y1] = pts[s];
              const [x2, y2] = pts[s + 1];
              const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) * scale * 2));
              for (let step = 0; step <= steps; step++) {
                const cx = x1 + ((x2 - x1) * step) / steps;
                const cy = y1 + ((y2 - y1) * step) / steps;
                for (let dy = -radius; dy <= radius; dy += 1 / scale) {
                  for (let dx = -radius; dx <= radius; dx += 1 / scale) {
                    if (dx * dx + dy * dy <= radius * radius) paint(cx + dx, cy + dy, path.stroke);
                  }
                }
              }
            }
          }
        }
        if (rgba.some((v, idx) => idx % 4 === 3 && v > 0)) {
          images.unshift({ png: await encodePng(rgba, w, h), x: 0, y: 0, width: pageWidth, height: pageHeight });
        }
      }

      // Text runs with original style/colour/position.
      const pageFonts = baseFonts[pageNum - 1] || [];
      const runs: TextRunData[] = [];
      let colorIndex = 0;
      const normalize = (t: string) => t.replace(/\s+/g, ' ').trim();
      for (const item of content.items) {
        if (!('str' in item) || !item.str.trim()) continue;
        characters += item.str.length;
        if (characters > 300000) throw new Error('Document contains too much text for browser conversion.');
        const m = pdfjs.Util.transform(viewport.transform, item.transform);
        const size = Math.max(4, Math.abs(item.height) || Math.hypot(item.transform[2], item.transform[3]) || 11);
        const fontIndex = Number(/_f(\d+)$/.exec(item.fontName)?.[1] || 0) - 1;
        const baseFont = pageFonts[fontIndex] || '';
        const fallback = content.styles[item.fontName]?.fontFamily || '';
        let style = classifyFontName(baseFont, fallback);
        try {
          const font = page.commonObjs.get(item.fontName) as { bold?: boolean; black?: boolean; italic?: boolean } | undefined;
          if (font?.bold || font?.black) style = { ...style, bold: true };
          if (font?.italic) style = { ...style, italic: true };
        } catch {
          /* font not resolved */
        }
        runs.push({
          str: item.str,
          x: m[4],
          baseline: m[5],
          width: item.width,
          size,
          style,
          color: (() => {
            const wanted = normalize(item.str);
            for (let look = colorIndex; look < Math.min(showEvents.length, colorIndex + 30); look++) {
              if (normalize(showEvents[look].text) === wanted) {
                const found = showEvents[look].color;
                colorIndex = look + 1;
                return found;
              }
            }
            return showEvents[colorIndex]?.color || '000000';
          })(),
        });
      }

      // Group runs into visual lines; each line becomes one framed paragraph.
      const sorted = [...runs].sort((a, b) => a.baseline - b.baseline || a.x - b.x);
      const lines: { baseline: number; items: TextRunData[] }[] = [];
      for (const run of sorted) {
        const line = lines.find((l) => Math.abs(l.baseline - run.baseline) < Math.max(2, run.size * 0.35));
        if (line) {
          line.items.push(run);
          line.baseline = Math.max(line.baseline, run.baseline);
        } else lines.push({ baseline: run.baseline, items: [run] });
      }

      const children: InstanceType<typeof Paragraph>[] = [];
      const floatingImage = (img: PlacedImage) =>
        new Paragraph({
          spacing: { before: 0, after: 0, line: 20, lineRule: 'exact' as never },
          children: [
            new ImageRun({
              type: 'png',
              data: img.png,
              transformation: {
                width: Math.max(1, Math.round((img.width * 96) / 72)),
                height: Math.max(1, Math.round((img.height * 96) / 72)),
              },
              floating: {
                horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, offset: Math.round(img.x * 12700) },
                verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, offset: Math.round(img.y * 12700) },
                allowOverlap: true,
                wrap: { type: TextWrappingType.NONE },
              },
            }),
          ],
        });
      for (const img of images) children.push(floatingImage(img));

      for (const line of lines) {
        line.items.sort((a, b) => a.x - b.x);
        const x = Math.min(...line.items.map((i) => i.x));
        const x2 = Math.max(...line.items.map((i) => i.x + i.width));
        const size = Math.max(...line.items.map((i) => i.size));
        const wordRuns: InstanceType<typeof TextRun>[] = [];
        let prev: TextRunData | null = null;
        for (const run of line.items) {
          if (prev) {
            const gap = run.x - (prev.x + prev.width);
            if (gap > run.size * 0.16 && !prev.str.endsWith(' ') && !run.str.startsWith(' ')) {
              wordRuns.push(new TextRun({ text: ' ', size: Math.round(run.size * 2), font: run.style.family }));
            }
          }
          wordRuns.push(
            new TextRun({
              text: run.str,
              bold: run.style.bold,
              italics: run.style.italic,
              size: Math.round(run.size * 2),
              font: run.style.family,
              color: run.color,
            }),
          );
          prev = run;
        }
        const frameWidth = Math.min(pageWidth - x - 4, (x2 - x) * 1.08 + 12);
        children.push(
          new Paragraph({
            frame: {
              type: 'absolute',
              position: { x: Math.round(x * 20), y: Math.round(Math.max(0, line.baseline - size) * 20) },
              width: Math.round(Math.max(20, frameWidth) * 20),
              height: Math.round(size * 1.5 * 20),
              anchor: { horizontal: FrameAnchorType.PAGE, vertical: FrameAnchorType.PAGE },
              wrap: FrameWrap.NONE,
            },
            alignment: AlignmentType.LEFT,
            spacing: { before: 0, after: 0, line: Math.round(size * 1.18 * 20), lineRule: 'exact' as never },
            children: wordRuns,
          }),
        );
      }
      // Anchor paragraph so the section always has body content.
      children.push(new Paragraph({ spacing: { before: 0, after: 0, line: 20, lineRule: 'exact' as never }, children: [new TextRun({ text: '', size: 2 })] }));

      sections.push({
        properties: {
          page: {
            size: { width: Math.round(pageWidth * 20), height: Math.round(pageHeight * 20) },
            margin: { top: 0, right: 0, bottom: 0, left: 0, header: 0, footer: 0 },
          },
        },
        children,
      });
    }

    if (!characters) {
      throw new Error('No selectable text found. Scanned PDFs require OCR, so Word export cannot read this file.');
    }
    const doc = new Document({ sections });
    return await Packer.toBlob(doc);
  } finally {
    await loadingTask.destroy();
  }
}
