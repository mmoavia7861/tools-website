/**
 * Pure utility functions for PDF page reordering, rotation,
 * coordinate transformations (UI to PDF bottom-left origin),
 * and color conversions for pdf-lib rendering.
 */

export interface NormalizedElement {
  id: string;
  type: 'text' | 'signature' | 'stamp' | 'image' | 'highlight' | 'whiteout' | 'rectangle' | 'line';
  pageIndex: number;
  // Normalized 0-1 relative to page width and height
  x: number; 
  y: number; 
  width: number; // relative 0-1
  height: number; // relative 0-1
  // For text
  text?: string;
  fontSize?: number; // pt (e.g. 14)
  fontFamily?: 'Helvetica' | 'HelveticaBold' | 'TimesRoman' | 'TimesRomanBold' | 'Courier' | 'CourierBold';
  color?: string; // hex #rrggbb
  backgroundColor?: string; // hex or 'transparent'
  opacity?: number; // 0 to 1 for translucent highlight
  borderWidth?: number; // pt, markup outline (0 = no border)
  // For signature / stamp
  imageDataUrl?: string; // PNG data URL
  stampType?: 'APPROVED' | 'CONFIDENTIAL' | 'REJECTED' | 'DATE' | 'CHECK';
}

export interface PdfCoords {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Converts UI screen/normalized top-left coordinates to PDF page bottom-left coordinates.
 * In PDF, (0,0) is bottom-left. In DOM/UI, (0,0) is top-left.
 */
export function convertNormalizedToPdfCoords(
  normX: number,
  normY: number,
  normWidth: number,
  normHeight: number,
  pageWidth: number,
  pageHeight: number
): PdfCoords {
  const width = Math.max(1, normWidth * pageWidth);
  const height = Math.max(1, normHeight * pageHeight);
  const x = Math.max(0, normX * pageWidth);
  // In DOM: top is normY * pageHeight.
  // In PDF: bottom of element is pageHeight - (normY * pageHeight) - height.
  const y = Math.max(0, pageHeight - (normY * pageHeight) - height);

  return {
    x: Math.round(x * 100) / 100,
    y: Math.round(y * 100) / 100,
    width: Math.round(width * 100) / 100,
    height: Math.round(height * 100) / 100
  };
}

/**
 * Converts a hex color string (#RRGGBB or #RGB) into normalized RGB (0-1) for pdf-lib.
 */
export function hexToRgb01(hex: string): { r: number; g: number; b: number } {
  let clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    clean = clean.split('').map((c) => c + c).join('');
  }
  if (clean.length !== 6) {
    return { r: 0, g: 0, b: 0 };
  }
  const num = parseInt(clean, 16);
  if (isNaN(num)) {
    return { r: 0, g: 0, b: 0 };
  }
  return {
    r: ((num >> 16) & 255) / 255,
    g: ((num >> 8) & 255) / 255,
    b: (num & 255) / 255
  };
}

/**
 * Reorders an array by moving item from sourceIndex to targetIndex without mutating input.
 */
export function reorderArray<T>(list: T[], sourceIndex: number, targetIndex: number): T[] {
  if (
    sourceIndex < 0 ||
    sourceIndex >= list.length ||
    targetIndex < 0 ||
    targetIndex >= list.length ||
    sourceIndex === targetIndex
  ) {
    return [...list];
  }
  const result = [...list];
  const [removed] = result.splice(sourceIndex, 1);
  result.splice(targetIndex, 0, removed);
  return result;
}

/**
 * Normalizes rotation angle into 0, 90, 180, or 270 degrees.
 */
export function normalizeRotation(angle: number): number {
  const mod = ((angle % 360) + 360) % 360;
  if (mod >= 315 || mod < 45) return 0;
  if (mod >= 45 && mod < 135) return 90;
  if (mod >= 135 && mod < 225) return 180;
  return 270;
}

/**
 * Factory for creating a new text element on a page.
 */
export function createDefaultTextElement(
  pageIndex: number,
  initialText = 'Click to edit text',
  x = 0.2,
  y = 0.3
): NormalizedElement {
  return {
    id: `txt-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    type: 'text',
    pageIndex,
    x,
    y,
    width: 0.35,
    height: 0.06,
    text: initialText,
    fontSize: 16,
    fontFamily: 'HelveticaBold',
    color: '#0F172A',
    backgroundColor: 'transparent'
  };
}

/**
 * Factory for creating a signature element.
 */
export function createSignatureElement(
  pageIndex: number,
  imageDataUrl: string,
  x = 0.5,
  y = 0.7,
  width = 0.3,
  height = 0.12
): NormalizedElement {
  return {
    id: `sig-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    type: 'signature',
    pageIndex,
    x,
    y,
    width,
    height,
    imageDataUrl
  };
}

/**
 * pdf-lib standard fonts use WinAnsi encoding. Text outside that set
 * (Urdu, Arabic, Chinese, emoji, ...) cannot be drawn as selectable text
 * with those fonts and makes pdf-lib throw "WinAnsi cannot encode ...".
 * The editor renders such text to a crisp image instead, so the script
 * shapes correctly in the exported PDF.
 */
const WIN_ANSI_EXTRA = new Set([
  0x20ac, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6, 0x2030,
  0x0160, 0x2039, 0x0152, 0x017d, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022,
  0x2013, 0x2014, 0x02dc, 0x2122, 0x0161, 0x203a, 0x0153, 0x017e, 0x0178
]);

export function isWinAnsiEncodable(text: string): boolean {
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (code === 0x0a || code === 0x0d || code === 0x09) continue;
    if (code >= 0x20 && code <= 0x7e) continue;
    if (code >= 0xa0 && code <= 0xff) continue;
    if (WIN_ANSI_EXTRA.has(code)) continue;
    return false;
  }
  return true;
}

/**
 * Wrap text to a maximum width using a caller-supplied measure function
 * (font.widthOfTextAtSize in the exporter). Explicit newlines are kept,
 * and single words longer than the box are broken by character so text
 * never runs off the page.
 */
export function wrapTextLines(
  text: string,
  maxWidth: number,
  measure: (value: string) => number
): string[] {
  if (maxWidth <= 0) return text.split('\n');
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    if (!paragraph.trim()) { lines.push(''); continue; }
    let current = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const candidate = current ? `${current} ${word}` : word;
      if (measure(candidate) <= maxWidth) { current = candidate; continue; }
      if (current) lines.push(current);
      if (measure(word) <= maxWidth) { current = word; continue; }
      // Break an over-long word by character.
      let chunk = '';
      for (const ch of word) {
        if (chunk && measure(chunk + ch) > maxWidth) { lines.push(chunk); chunk = ch; }
        else chunk += ch;
      }
      current = chunk;
    }
    if (current) lines.push(current);
  }
  return lines.length ? lines : [''];
}

/** Make a user-typed export filename safe for every filesystem. */
export function sanitizeExportFilename(name: string): string {
  const clean = name.replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ').replace(/^[.\-\s]+|[.\-\s]+$/g, '').slice(0, 120).trim();
  return clean || 'edited-document';
}

export type PdfFontFamily = NonNullable<NormalizedElement['fontFamily']>;

/** True for the bold variants the editor can export. */
export function isBoldFontFamily(family?: string): boolean {
  return family === 'HelveticaBold' || family === 'TimesRomanBold' || family === 'CourierBold';
}

/** Flip a font family between its regular and bold variant, keeping the
 *  serif/monospace character of the original. */
export function toggleBoldFontFamily(family?: string): PdfFontFamily {
  switch (family) {
    case 'HelveticaBold': return 'Helvetica';
    case 'TimesRoman': return 'TimesRomanBold';
    case 'TimesRomanBold': return 'TimesRoman';
    case 'Courier': return 'CourierBold';
    case 'CourierBold': return 'Courier';
    default: return 'HelveticaBold';
  }
}

/** Pick the exportable font that matches detected document text, so replaced
 *  words keep the original weight and character instead of turning regular. */
export function matchPdfFontFamily(detected: { bold?: boolean; serif?: boolean; monospace?: boolean }): PdfFontFamily {
  if (detected.monospace) return detected.bold ? 'CourierBold' : 'Courier';
  if (detected.serif) return detected.bold ? 'TimesRomanBold' : 'TimesRoman';
  return detected.bold ? 'HelveticaBold' : 'Helvetica';
}

export interface RgbSample { r: number; g: number; b: number }

export function rgbSampleToHex({ r, g, b }: RgbSample): string {
  const part = (value: number) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0');
  return ('#' + part(r) + part(g) + part(b)).toUpperCase();
}

function medianSample(samples: RgbSample[]): RgbSample {
  const channel = (key: keyof RgbSample) => {
    const values = samples.map(s => s[key]).sort((a, b) => a - b);
    return values[Math.floor(values.length / 2)];
  };
  return { r: channel('r'), g: channel('g'), b: channel('b') };
}

/** Background colour around a text run: the median of the ring of pixels
 *  surrounding it, so a cover patch blends into tinted form headers instead
 *  of leaving a white box. */
export function estimateBackgroundColor(ringSamples: RgbSample[]): string {
  if (!ringSamples.length) return '#FFFFFF';
  return rgbSampleToHex(medianSample(ringSamples));
}

/** Ink colour of a text run: pixels far from the background are the glyphs;
 *  the strongest third of them (least anti-aliased) gives the true colour,
 *  e.g. a red bold label stays red instead of becoming near-black. */
export function estimateInkColor(insideSamples: RgbSample[], backgroundHex: string): string {
  const bg = hexToRgb01(backgroundHex);
  const bgSample = { r: bg.r * 255, g: bg.g * 255, b: bg.b * 255 };
  const distance = (s: RgbSample) => Math.hypot(s.r - bgSample.r, s.g - bgSample.g, s.b - bgSample.b);
  const ink = insideSamples.filter(s => distance(s) > 60).sort((a, b) => distance(b) - distance(a));
  if (!ink.length) return '#000000';
  const strongest = ink.slice(0, Math.max(1, Math.ceil(ink.length / 3)));
  return rgbSampleToHex(medianSample(strongest));
}

/**
 * Render scale for the focused page preview. The bitmap must cover the
 * displayed CSS size multiplied by devicePixelRatio (and therefore the zoom
 * level), otherwise bold glyphs stretch and look blurred/filled-in. A pixel
 * cap keeps huge pages from exhausting memory.
 */
export function computePreviewRenderScale(options: {
  pageWidth: number;
  pageHeight: number;
  displayWidthCss: number;
  devicePixelRatio?: number;
}): number {
  const { pageWidth, pageHeight, displayWidthCss } = options;
  const dpr = Math.min(3, Math.max(1, options.devicePixelRatio || 1));
  const needed = (Math.max(200, displayWidthCss) * dpr) / Math.max(1, pageWidth);
  const pixelCap = Math.sqrt(16000000 / Math.max(1, pageWidth * pageHeight));
  const floor = Math.min(2, pixelCap);
  return Math.min(6, pixelCap, Math.max(floor, needed));
}
