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

/** Split one visual line into segments at wide gaps (table cells/columns). */
export function splitLineSegments<T extends { x: number; width: number; size: number }>(items: T[]): T[][] {
  const sorted = [...items].sort((a, b) => a.x - b.x);
  const segments: T[][] = [];
  let segment: T[] = [];
  for (const run of sorted) {
    const prev = segment[segment.length - 1];
    if (prev && run.x - (prev.x + prev.width) > Math.max(9, run.size * 0.85)) {
      segments.push(segment);
      segment = [];
    }
    segment.push(run);
  }
  if (segment.length) segments.push(segment);
  return segments;
}

export interface PdfToWordProgress {
  stage: 'scanning' | 'converting' | 'packaging' | 'done';
  page: number;
  totalPages: number;
  /** 0-100, based on pages actually finished. */
  percent: number;
  message: string;
}

export interface PdfToWordOptions {
  onProgress?: (progress: PdfToWordProgress) => void;
  signal?: AbortSignal;
}

function abortError(): Error {
  const error = new Error('Conversion cancelled.');
  error.name = 'AbortError';
  return error;
}

/** Let the browser paint progress / handle Cancel between heavy steps. */
const yieldToBrowser = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

// --- image encoding -------------------------------------------------------
// Images are drawn onto a canvas capped at their placed size (~200 DPI is
// plenty for Word) and encoded natively: JPEG for opaque photos (small and
// fast), PNG only when real transparency must survive. The old path encoded
// every image at full source resolution as a lossless PNG with a JS pixel
// loop, which made image-heavy PDFs take minutes and ballooned the .docx.
const MAX_IMAGE_DPI = 200;

export function cappedPixelSize(pixelWidth: number, pixelHeight: number, placedWidthPt: number, placedHeightPt: number) {
  const capW = Math.max(1, Math.round((placedWidthPt * MAX_IMAGE_DPI) / 72));
  const capH = Math.max(1, Math.round((placedHeightPt * MAX_IMAGE_DPI) / 72));
  const scale = Math.min(1, capW / pixelWidth, capH / pixelHeight);
  return {
    width: Math.max(1, Math.round(pixelWidth * scale)),
    height: Math.max(1, Math.round(pixelHeight * scale)),
  };
}

function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function canvasHasAlpha(canvas: HTMLCanvasElement): boolean {
  const ctx = canvas.getContext('2d');
  if (!ctx) return true;
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 3; i < data.length; i += 16) {
    if (data[i] < 250) return true;
  }
  return false;
}

async function encodeCanvas(canvas: HTMLCanvasElement, hasAlpha: boolean): Promise<{ data: Uint8Array; type: 'png' | 'jpg' }> {
  const type = hasAlpha ? 'png' : 'jpg';
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, hasAlpha ? 'image/png' : 'image/jpeg', 0.88),
  );
  if (!blob) throw new Error('Could not encode an image from this PDF.');
  return { data: new Uint8Array(await blob.arrayBuffer()), type };
}

interface PlacedImage {
  canvas: HTMLCanvasElement;
  hasAlpha: boolean;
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
  dirX: number;
  dirY: number;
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
        // Resources may be inherited from the Pages tree; walk up.
        let node: unknown = page.node;
        for (let depth = 0; node && depth < 8; depth++) {
          const dict = node as {
            Resources?: () => { lookup: (key: unknown) => unknown } | undefined;
            get?: (key: unknown) => unknown;
          };
          const resources = dict.Resources?.() as
            | { lookup: (key: unknown) => unknown }
            | undefined;
          const fonts = resources?.lookup(PDFName.of('Font')) as
            | { keys: () => unknown[]; get: (key: unknown) => unknown }
            | undefined;
          if (fonts) {
            for (const key of fonts.keys()) {
              const font = doc.context.lookup(fonts.get(key) as never) as
                | { get: (key: unknown) => { toString: () => string } | undefined }
                | undefined;
              const base = font?.get(PDFName.of('BaseFont'))?.toString() || '';
              if (base && !names.includes(base)) names.push(base);
            }
          }
          const parentRef = dict.get?.(PDFName.of('Parent'));
          node = parentRef ? doc.context.lookup(parentRef as never) : null;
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

export async function convertPdfBytesToDocxBlob(
  bytes: ArrayBuffer | Uint8Array,
  options: PdfToWordOptions = {},
): Promise<Blob> {
  const { onProgress, signal } = options;
  const report = (progress: PdfToWordProgress) => {
    try { onProgress?.(progress); } catch { /* progress UI must not sink conversion */ }
  };
  const checkCancelled = () => { if (signal?.aborted) throw abortError(); };
  checkCancelled();
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  // The %PDF- header may legally sit within the first 1024 bytes.
  if (!new TextDecoder('latin1').decode(data.slice(0, 1024)).includes('%PDF-')) {
    throw new Error('This file is not a PDF. Choose a valid PDF file.');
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
  let pdf;
  try {
    pdf = await loadingTask.promise;
  } catch (error) {
    const name = (error as { name?: string })?.name || '';
    if (name === 'PasswordException') {
      throw new Error('This PDF is password-protected. Remove the password first, then convert it.');
    }
    throw new Error('This PDF appears to be damaged or corrupt, so it cannot be converted.');
  }
  try {
    if (pdf.numPages > 60) throw new Error('This free converter supports up to 60 PDF pages.');
    const totalPages = pdf.numPages;
    const sections = [];
    let characters = 0;

    // Fast text pre-scan FIRST. A scanned/image PDF has no selectable text;
    // fail in well under a second with the honest OCR message instead of
    // extracting and encoding every full-page image and only then erroring
    // (that wasted work is what made scanned PDFs hang for minutes).
    // Page objects and text content are cached and reused below.
    const pageCache: { page: Awaited<ReturnType<typeof pdf.getPage>>; content: Awaited<ReturnType<Awaited<ReturnType<typeof pdf.getPage>>['getTextContent']>> }[] = [];
    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      checkCancelled();
      report({
        stage: 'scanning', page: pageNum, totalPages,
        percent: Math.round(((pageNum - 1) / totalPages) * 10),
        message: `Checking page ${pageNum} of ${totalPages} for selectable text…`,
      });
      const page = await pdf.getPage(pageNum);
      const content = await page.getTextContent();
      pageCache.push({ page, content });
      for (const item of content.items) {
        if ('str' in item) characters += item.str.length;
      }
      if (characters > 300000) throw new Error('Document contains too much text for browser conversion.');
      if (pageNum % 4 === 0) await yieldToBrowser();
    }
    if (!characters) {
      throw new Error('No selectable text found. Scanned PDFs require OCR, so Word export cannot read this file.');
    }
    characters = 0; // recount during conversion for the same guard
    // The same image XObject (logo, letterhead photo) is often reused on
    // every page. Extract it once and clone; asking pdf.js for it again on
    // later pages can also stall forever, which hung multi-page PDFs.
    const imageCache = new Map<string, { canvas: HTMLCanvasElement; hasAlpha: boolean }>();

    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      checkCancelled();
      report({
        stage: 'converting', page: pageNum, totalPages,
        percent: 10 + Math.round(((pageNum - 1) / totalPages) * 80),
        message: `Converting page ${pageNum} of ${totalPages}…`,
      });
      const { page, content } = pageCache[pageNum - 1];
      const viewport = page.getViewport({ scale: 1 });
      const pageWidth = viewport.width;
      const pageHeight = viewport.height;
      const operatorList = await page.getOperatorList().catch(() => null);
      checkCancelled();

      // Walk the operator list once: text colours in show order, placed
      // images, and drawn paths (rules, borders, signature strokes).
      const showEvents: { text: string; color: string }[] = [];
      const fontOrder: string[] = [];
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
          if (i % 500 === 499) checkCancelled();
          const fn = operatorList.fnArray[i];
          const args = operatorList.argsArray[i] as unknown[];
          if (fn === OPS.setFont) {
            const fontId = String(args[0] || '');
            if (fontId && !fontOrder.includes(fontId)) fontOrder.push(fontId);
          } else if (fn === OPS.beginAnnotation) inAnnotation = true;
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
              const cacheKey = fn === OPS.paintInlineImageXObject ? '' : String(args[0] || '');
              const cached = cacheKey ? imageCache.get(cacheKey) : undefined;
              const img = cached ? null : (await Promise.race([
                new Promise<unknown>((resolve) => {
                  if (fn === OPS.paintInlineImageXObject) resolve(args[0]);
                  else {
                    // Reused images on later pages live in commonObjs
                    // ("g_d…" ids); asking page.objs for them never
                    // resolves and hung multi-page PDFs page after page.
                    const id = args[0] as string;
                    const store = id.startsWith('g_d') ? page.commonObjs : page.objs;
                    if (store.has(id)) resolve(store.get(id));
                    else store.get(id, resolve);
                  }
                }),
                // Never hang the whole conversion on one image object.
                new Promise<null>((resolve) => setTimeout(() => resolve(null), 8000)),
              ])) as { width: number; height: number; kind: number; data?: Uint8Array; bitmap?: ImageBitmap } | null;
              if (((img && img.width > 0 && img.height > 0) || cached) && images.length < 250) {
                const corners = [toPage(0, 0), toPage(1, 0), toPage(0, 1), toPage(1, 1)];
                const xs = corners.map((c) => c[0]);
                const ys = corners.map((c) => c[1]);
                const x = Math.min(...xs);
                const y = Math.min(...ys);
                const w = Math.max(...xs) - x;
                const h = Math.max(...ys) - y;
                if (w > 2 && h > 2) {
                  // Draw straight onto a canvas capped at placed size; the
                  // browser does the scaling natively instead of a JS
                  // pixel loop over the full-resolution source.
                  const target = cappedPixelSize(cached ? cached.canvas.width : img!.width, cached ? cached.canvas.height : img!.height, w, h);
                  const canvas = makeCanvas(target.width, target.height);
                  const ctx = canvas.getContext('2d');
                  if (ctx) {
                    ctx.imageSmoothingEnabled = true;
                    ctx.imageSmoothingQuality = 'high';
                    let opaque = false;
                    if (cached) {
                      ctx.drawImage(cached.canvas, 0, 0, target.width, target.height);
                      opaque = !cached.hasAlpha;
                    } else if (img!.bitmap) {
                      ctx.drawImage(img!.bitmap!, 0, 0, target.width, target.height);
                    } else if (img!.data) {
                      const imgData = img!;
                      const src = imgData.data!;
                      const rgba = new Uint8ClampedArray(imgData.width * imgData.height * 4);
                      if (imgData.kind === 3) {
                        rgba.set(src.subarray(0, rgba.length));
                      } else if (imgData.kind === 2) {
                        opaque = true;
                        for (let px = 0, n = imgData.width * imgData.height; px < n; px++) {
                          rgba[px * 4] = src[px * 3];
                          rgba[px * 4 + 1] = src[px * 3 + 1];
                          rgba[px * 4 + 2] = src[px * 3 + 2];
                          rgba[px * 4 + 3] = 255;
                        }
                      } else {
                        opaque = true;
                        for (let px = 0, n = imgData.width * imgData.height; px < n; px++) {
                          const byte = src[Math.floor(px / 8)] || 0;
                          const bit = (byte >> (7 - (px % 8))) & 1;
                          const v = bit ? 0 : 255;
                          rgba[px * 4] = v;
                          rgba[px * 4 + 1] = v;
                          rgba[px * 4 + 2] = v;
                          rgba[px * 4 + 3] = 255;
                        }
                      }
                      const source = makeCanvas(imgData.width, imgData.height);
                      source.getContext('2d')?.putImageData(new ImageData(rgba, imgData.width, imgData.height), 0, 0);
                      ctx.drawImage(source, 0, 0, target.width, target.height);
                    }
                    const hasAlpha = opaque ? false : canvasHasAlpha(canvas);
                    if (cacheKey && !cached) imageCache.set(cacheKey, { canvas, hasAlpha });
                    images.push({ canvas, hasAlpha, x, y, width: w, height: h });
                  }
                }
              }
            } catch {
              /* one broken image must not sink the export */
            }
          } else if (fn === OPS.constructPath && !inAnnotation && paths.length < 400) {
            // pdfjs-dist 6: [paintOp, [[op, ...coords, op, ...coords]], minMax]
            // Path ops are pdf.js internal codes, NOT OPS values:
            // 0 moveTo, 1 lineTo, 2 curveTo, 3 quadraticCurveTo, 4 closePath.
            const paintOp = args[0] as number;
            const rawPaths = args[1] as unknown[];
            const flat: number[] =
              rawPaths?.[0] && typeof rawPaths[0] === 'object'
                ? (rawPaths as ArrayLike<number>[]).flatMap((part) => Array.from(part))
                : Array.from(args[1] as ArrayLike<number>);
            const pathOps: number[] = [];
            const coords: number[] = [];
            for (let fi = 0; fi < flat.length;) {
              const op = flat[fi++];
              pathOps.push(op);
              const count = op === 0 || op === 1 ? 2 : op === 2 ? 6 : op === 3 || op === 5 ? 4 : 0;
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
                  fill: paintOp === OPS.stroke || paintOp === OPS.closeStroke || paintOp === OPS.endPath ? null : fill,
                  lineWidth,
                  close,
                });
              }
              current = [];
              close = false;
            };
            for (const op of pathOps) {
              if (op === 0) {
                if (current.length > 1) flush(paintOp);
                current = [toPage(coords[ci++], coords[ci++])];
              } else if (op === 1) current.push(toPage(coords[ci++], coords[ci++]));
              else if (op === 2) {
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
              } else if (op === 3) {
                const [qx, qy, ex, ey] = coords.slice(ci, ci + 4);
                ci += 4;
                const start = current[current.length - 1] || toPage(qx, qy);
                const ctrl = toPage(qx, qy);
                const end = toPage(ex, ey);
                for (let s2 = 1; s2 <= 10; s2++) {
                  const t = s2 / 10;
                  const mt = 1 - t;
                  current.push([
                    mt * mt * start[0] + 2 * mt * t * ctrl[0] + t * t * end[0],
                    mt * mt * start[1] + 2 * mt * t * ctrl[1] + t * t * end[1],
                  ]);
                }
              } else if (op === 5) {
                const [rx, ry, rw, rh] = coords.slice(ci, ci + 4);
                ci += 4;
                current = [toPage(rx, ry), toPage(rx + rw, ry), toPage(rx + rw, ry + rh), toPage(rx, ry + rh)];
                close = true;
              } else if (op === 4) close = true;
              else flush(op);
            }
            if (current.length > 1) flush(paintOp);
          }
        }
      }

      // Rasterize drawn paths (rules/borders/strokes) into one transparent
      // overlay image per page, placed exactly over the page.
      if (paths.length) {
        // Canvas 2D paints rules/borders natively; the old JS scanline +
        // per-pixel stroke brush blocked the main thread on every page.
        const scale = 2;
        const canvas = makeCanvas(Math.ceil(pageWidth * scale), Math.ceil(pageHeight * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.scale(scale, scale);
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';
          for (const path of paths) {
            ctx.beginPath();
            path.pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
            if (path.close) ctx.closePath();
            if (path.fill && path.pts.length > 2) {
              ctx.fillStyle = `#${path.fill}`;
              ctx.fill();
            }
            if (path.stroke) {
              ctx.strokeStyle = `#${path.stroke}`;
              ctx.lineWidth = Math.max(0.4, path.lineWidth);
              ctx.stroke();
            }
          }
          images.unshift({ canvas, hasAlpha: true, x: 0, y: 0, width: pageWidth, height: pageHeight });
        }
      }

      // Text runs with original style/colour/position.
      // pdf.js font ids do NOT index the resource dictionary (standard fonts
      // step by two, resources may repeat), so match by traits instead:
      // standard fonts report family + bold/italic; embedded fonts are
      // assigned the remaining BaseFont candidates of the same class
      // (serif/sans/mono) in first-use order.
      const pageFonts = baseFonts[pageNum - 1] || [];
      const serifFamilies = new Set(['Times New Roman', 'Georgia', 'Garamond', 'Cambria', 'Palatino Linotype', 'Century Schoolbook']);
      const fontClass = (family: string) => (family === 'Courier New' ? 'mono' : serifFamilies.has(family) ? 'serif' : 'sans');
      const usedCandidates = new Set<string>();
      const styleCache = new Map<string, FontStyle>();
      const resolveStyle = (fontName: string): FontStyle => {
        const cached = styleCache.get(fontName);
        if (cached) return cached;
        const fallback = content.styles[fontName]?.fontFamily || '';
        let font: { loadedName?: string; bold?: boolean; black?: boolean; italic?: boolean } | undefined;
        try {
          font = page.commonObjs.get(fontName) as typeof font;
        } catch {
          /* font not resolved */
        }
        let style: FontStyle;
        const loaded = font?.loadedName || '';
        if (loaded && !/^g_d\d+_f\d+$/.test(loaded)) {
          style = classifyFontName(loaded, fallback);
          if (font?.bold !== undefined || font?.black !== undefined) style = { ...style, bold: Boolean(font.bold || font.black) };
          if (font?.italic !== undefined) style = { ...style, italic: Boolean(font.italic) };
          const match = pageFonts.find((candidate) => {
            const c = classifyFontName(candidate, fallback);
            return c.family === style.family && c.bold === style.bold && c.italic === style.italic;
          });
          if (match) usedCandidates.add(match);
        } else {
          const wanted = /mono/.test(fallback) ? 'mono' : /serif/.test(fallback) && !/sans/.test(fallback) ? 'serif' : 'sans';
          const candidate =
            pageFonts.find((c) => !usedCandidates.has(c) && fontClass(classifyFontName(c).family) === wanted) ||
            pageFonts.find((c) => fontClass(classifyFontName(c).family) === wanted);
          if (candidate) {
            usedCandidates.add(candidate);
            style = classifyFontName(candidate, fallback);
          } else {
            style = classifyFontName('', fallback);
          }
        }
        styleCache.set(fontName, style);
        return style;
      };
      for (const fontId of fontOrder) resolveStyle(fontId);
      const runs: TextRunData[] = [];
      let colorIndex = 0;
      const normalize = (t: string) => t.replace(/\s+/g, ' ').trim();
      for (const item of content.items) {
        if (!('str' in item) || !item.str.trim()) continue;
        characters += item.str.length;
        if (characters > 300000) throw new Error('Document contains too much text for browser conversion.');
        const m = pdfjs.Util.transform(viewport.transform, item.transform);
        const size = Math.max(4, Math.abs(item.height) || Math.hypot(item.transform[2], item.transform[3]) || 11);
        const style = resolveStyle(item.fontName);
        const dirLen = Math.hypot(m[0], m[1]) || 1;
        runs.push({
          str: item.str,
          x: m[4],
          baseline: m[5],
          width: item.width,
          size,
          style,
          dirX: m[0] / dirLen,
          dirY: m[1] / dirLen,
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

      // Rotated pages (text running vertically): rotate the whole page back
      // so Word text reads horizontally, swapping the page size.
      let outWidth = pageWidth;
      let outHeight = pageHeight;
      const verticalChars = runs.filter((r) => Math.abs(r.dirY) > 0.7).reduce((n, r) => n + r.str.length, 0);
      const totalChars = runs.reduce((n, r) => n + r.str.length, 0);
      if (totalChars > 0 && verticalChars / totalChars > 0.6) {
        const down = runs.filter((r) => r.dirY > 0.7).length >= runs.filter((r) => r.dirY < -0.7).length;
        const rotateCanvas = (img: PlacedImage) => {
          const rotated = makeCanvas(img.canvas.height, img.canvas.width);
          const ctx = rotated.getContext('2d');
          if (!ctx) return;
          if (down) {
            ctx.translate(0, rotated.height);
            ctx.rotate(-Math.PI / 2);
          } else {
            ctx.translate(rotated.width, 0);
            ctx.rotate(Math.PI / 2);
          }
          ctx.drawImage(img.canvas, 0, 0);
          img.canvas = rotated;
        };
        for (const run of runs) {
          const { x, baseline } = run;
          if (down) {
            run.x = baseline;
            run.baseline = pageWidth - x;
          } else {
            run.x = pageHeight - baseline;
            run.baseline = x + run.size;
          }
          run.dirX = 1;
          run.dirY = 0;
        }
        for (const img of images) {
          const { x, y, width, height } = img;
          if (down) {
            img.x = y;
            img.y = pageWidth - (x + width);
          } else {
            img.x = pageHeight - (y + height);
            img.y = x;
          }
          img.width = height;
          img.height = width;
          rotateCanvas(img);
        }
        outWidth = pageHeight;
        outHeight = pageWidth;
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
      const floatingImage = async (img: PlacedImage) => {
        checkCancelled();
        const encoded = await encodeCanvas(img.canvas, img.hasAlpha);
        return new Paragraph({
          spacing: { before: 0, after: 0, line: 20, lineRule: 'exact' as never },
          children: [
            new ImageRun({
              type: encoded.type,
              data: encoded.data,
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
      };
      for (const img of images) children.push(await floatingImage(img));

      // Split each visual line into segments at wide gaps (table cells,
      // columns, right-aligned amounts) so every segment keeps its own
      // x position instead of collapsing into one left-aligned frame.
      const segments = lines.flatMap((line) =>
        splitLineSegments(line.items).map((items) => ({
          baseline: Math.max(...items.map((i) => i.baseline)),
          items,
        })),
      );

      for (const line of segments) {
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
              text: run.str.trim().replace(/ {2,}/g, (spaces) => ' ' + '\u00A0'.repeat(spaces.length - 1)),
              bold: run.style.bold,
              italics: run.style.italic,
              size: Math.round(run.size * 2),
              font: run.style.family,
              color: run.color,
            }),
          );
          prev = run;
        }
        const frameWidth = Math.min(outWidth - x - 2, (x2 - x) * 1.12 + 10);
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
            size: { width: Math.round(outWidth * 20), height: Math.round(outHeight * 20) },
            margin: { top: 0, right: 0, bottom: 0, left: 0, header: 0, footer: 0 },
          },
        },
        children,
      });
      report({
        stage: 'converting', page: pageNum, totalPages,
        percent: 10 + Math.round((pageNum / totalPages) * 80),
        message: `Converted page ${pageNum} of ${totalPages}…`,
      });
      await yieldToBrowser();
    }

    checkCancelled();
    report({ stage: 'packaging', page: totalPages, totalPages, percent: 95, message: 'Packaging the Word document…' });
    await yieldToBrowser();
    const doc = new Document({ sections });
    const blob = await Packer.toBlob(doc);
    report({ stage: 'done', page: totalPages, totalPages, percent: 100, message: 'Done.' });
    return blob;
  } finally {
    await loadingTask.destroy();
  }
}
