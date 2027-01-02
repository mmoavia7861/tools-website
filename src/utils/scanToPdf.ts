/**
 * Scan to PDF utility.
 * Camera captures and uploaded photos are cropped, enhanced and assembled
 * into a PDF entirely in the browser — nothing is uploaded to a server.
 * The pixel maths here is pure and unit-tested; the view only feeds it
 * canvas pixels and JPEG bytes.
 */

import { PDFDocument } from 'pdf-lib';

export type ScanFilter = 'original' | 'enhance' | 'grayscale' | 'bw';
export type ScanMode = 'document' | 'id-card';

export const SCAN_MAX_PAGES = 50;
export const SCAN_MAX_FILE_BYTES = 25 * 1024 * 1024;
export const SCAN_MAX_DIMENSION = 3508; // A4 at ~300 DPI on the long side

export interface CropRect {
  /** Normalized 0..1 coordinates inside the source image. */
  x: number;
  y: number;
  width: number;
  height: number;
}

export const FULL_CROP: CropRect = { x: 0, y: 0, width: 1, height: 1 };

const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.avif'];

/** Returns an honest rejection reason, or null when the file may be added. */
export function validateScanFile(file: { name: string; size: number; type: string }): string | null {
  if (file.size <= 0) return `${file.name}: the file is empty.`;
  if (file.size > SCAN_MAX_FILE_BYTES) {
    return `${file.name}: larger than 25 MB. Compress the photo first, then scan it.`;
  }
  const lower = file.name.toLowerCase();
  const looksImage = file.type.startsWith('image/') || IMAGE_EXTENSIONS.some(ext => lower.endsWith(ext));
  if (!looksImage) {
    return `${file.name}: not an image. Add a JPG, PNG or WebP photo of the document.`;
  }
  if (lower.endsWith('.heic') || lower.endsWith('.heif')) {
    return `${file.name}: HEIC photos cannot be opened by most browsers yet. Convert it to JPG first with the free HEIC to JPG Converter on this site.`;
  }
  return null;
}

/** Luminance of one RGB pixel (0..255). */
export function luminance(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Find the document inside a photo: the background colour is sampled from
 * the image border, then the bounding box of pixels that differ from it
 * is the document. Returns null when no clear document edge exists (the
 * page then keeps the full photo) — it never guesses a bad crop.
 */
export function detectDocumentBounds(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): CropRect | null {
  if (width < 20 || height < 20 || rgba.length < width * height * 4) return null;

  // Background = median luminance of border pixels.
  const border: number[] = [];
  const step = Math.max(1, Math.floor(Math.min(width, height) / 60));
  for (let x = 0; x < width; x += step) {
    border.push(luminanceAt(rgba, width, x, 0), luminanceAt(rgba, width, x, height - 1));
  }
  for (let y = 0; y < height; y += step) {
    border.push(luminanceAt(rgba, width, 0, y), luminanceAt(rgba, width, width - 1, y));
  }
  border.sort((a, b) => a - b);
  const background = border[Math.floor(border.length / 2)];

  const rowHits = new Float64Array(height);
  const colHits = new Float64Array(width);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (Math.abs(luminanceAt(rgba, width, x, y) - background) > 34) {
        rowHits[y]++;
        colHits[x]++;
      }
    }
  }
  // A row/column belongs to the document when a real share of it differs
  // from the background — single noisy pixels do not move the crop.
  const span = (hits: Float64Array, total: number) => {
    let first = -1;
    let last = -1;
    for (let i = 0; i < hits.length; i++) {
      if (hits[i] > total * 0.02) {
        if (first < 0) first = i;
        last = i;
      }
    }
    return first < 0 ? null : { first, last };
  };
  const rows = span(rowHits, width);
  const cols = span(colHits, height);
  if (!rows || !cols) return null;

  const marginX = Math.round(width * 0.01);
  const marginY = Math.round(height * 0.01);
  const x0 = Math.max(0, cols.first - marginX);
  const y0 = Math.max(0, rows.first - marginY);
  const x1 = Math.min(width - 1, cols.last + marginX);
  const y1 = Math.min(height - 1, rows.last + marginY);
  const rect: CropRect = {
    x: x0 / width,
    y: y0 / height,
    width: (x1 - x0 + 1) / width,
    height: (y1 - y0 + 1) / height,
  };
  const area = rect.width * rect.height;
  // Too small = probably text strokes on a full-frame page; too large =
  // the document already fills the photo. Either way keep the full photo.
  if (area < 0.15 || area > 0.97) return null;
  // Inside a real document-on-table box most pixels differ from the table.
  // Inside a full-frame page only the ink strokes differ from the paper,
  // so a sparse box is text, not a document edge — refuse that crop.
  let differing = 0;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (Math.abs(luminanceAt(rgba, width, x, y) - background) > 34) differing++;
    }
  }
  if (differing / ((x1 - x0 + 1) * (y1 - y0 + 1)) < 0.35) return null;
  if (rect.width < 0.25 || rect.height < 0.25) return null;
  return rect;
}

function luminanceAt(rgba: Uint8ClampedArray, width: number, x: number, y: number): number {
  const i = (y * width + x) * 4;
  return luminance(rgba[i], rgba[i + 1], rgba[i + 2]);
}

/** Otsu threshold (0..255) separating ink from paper in a grayscale image. */
export function otsuThreshold(gray: Uint8Array): number {
  const histogram = new Float64Array(256);
  for (const value of gray) histogram[value]++;
  const total = gray.length;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * histogram[i];
  let sumBackground = 0;
  let weightBackground = 0;
  let best = 0;
  let threshold = 127;
  for (let i = 0; i < 256; i++) {
    weightBackground += histogram[i];
    if (weightBackground === 0) continue;
    const weightForeground = total - weightBackground;
    if (weightForeground === 0) break;
    sumBackground += i * histogram[i];
    const meanBackground = sumBackground / weightBackground;
    const meanForeground = (sum - sumBackground) / weightForeground;
    const between = weightBackground * weightForeground * (meanBackground - meanForeground) ** 2;
    if (between > best) {
      best = between;
      threshold = i;
    }
  }
  return threshold;
}

/**
 * Apply a scan filter to RGBA pixels in place.
 * - enhance: white-balance by stretching each channel's 1st–99th
 *   percentile to full range — shadowed paper goes white, ink goes dark,
 *   colours stay.
 * - grayscale: luminance only.
 * - bw: pure black/white via the Otsu threshold — smallest, sharpest text.
 * - original: untouched.
 */
export function applyScanFilter(rgba: Uint8ClampedArray, filter: ScanFilter): void {
  if (filter === 'original' || rgba.length === 0) return;
  const pixels = rgba.length / 4;

  if (filter === 'enhance') {
    for (let channel = 0; channel < 3; channel++) {
      const histogram = new Float64Array(256);
      for (let p = 0; p < pixels; p++) histogram[rgba[p * 4 + channel]]++;
      const low = percentile(histogram, pixels, 0.01);
      const high = percentile(histogram, pixels, 0.99);
      if (high - low < 24) continue; // already full-range; do not blow it out
      const scale = 255 / (high - low);
      for (let p = 0; p < pixels; p++) {
        const i = p * 4 + channel;
        rgba[i] = (rgba[i] - low) * scale;
      }
    }
    return;
  }

  const gray = new Uint8Array(pixels);
  for (let p = 0; p < pixels; p++) {
    gray[p] = Math.round(luminance(rgba[p * 4], rgba[p * 4 + 1], rgba[p * 4 + 2]));
  }
  if (filter === 'grayscale') {
    // Gentle contrast stretch so gray paper reads as white.
    const histogram = new Float64Array(256);
    for (const value of gray) histogram[value]++;
    const low = percentile(histogram, pixels, 0.01);
    const high = percentile(histogram, pixels, 0.99);
    const scale = high - low >= 24 ? 255 / (high - low) : 1;
    for (let p = 0; p < pixels; p++) {
      const value = scale === 1 ? gray[p] : (gray[p] - low) * scale;
      rgba[p * 4] = value;
      rgba[p * 4 + 1] = value;
      rgba[p * 4 + 2] = value;
    }
    return;
  }
  // bw
  const threshold = otsuThreshold(gray);
  for (let p = 0; p < pixels; p++) {
    const value = gray[p] > threshold ? 255 : 0;
    rgba[p * 4] = value;
    rgba[p * 4 + 1] = value;
    rgba[p * 4 + 2] = value;
  }
}

function percentile(histogram: Float64Array, total: number, fraction: number): number {
  const target = total * fraction;
  let seen = 0;
  for (let i = 0; i < 256; i++) {
    seen += histogram[i];
    if (seen >= target) return i;
  }
  return 255;
}

/** Fit a w×h image inside a box, centred. Returns the drawn rectangle. */
export function fitRect(
  imageWidth: number,
  imageHeight: number,
  boxX: number,
  boxY: number,
  boxWidth: number,
  boxHeight: number,
): { x: number; y: number; width: number; height: number } {
  const scale = Math.min(boxWidth / imageWidth, boxHeight / imageHeight);
  const width = imageWidth * scale;
  const height = imageHeight * scale;
  return {
    x: boxX + (boxWidth - width) / 2,
    y: boxY + (boxHeight - height) / 2,
    width,
    height,
  };
}

export interface ScanPageImage {
  /** JPEG bytes of the processed page. */
  jpeg: Uint8Array;
  width: number;
  height: number;
}

const A4 = { width: 595.28, height: 841.89 };
const MARGIN = 36; // 0.5 inch

/**
 * Assemble processed pages into a PDF.
 * Document mode: one scan per A4 page (landscape scans get landscape pages).
 * ID-card mode: front and back paired on one A4 page, front on top.
 */
export async function buildScanPdf(pages: ScanPageImage[], mode: ScanMode): Promise<Uint8Array> {
  if (pages.length === 0) throw new Error('Add at least one page before downloading.');
  if (pages.length > SCAN_MAX_PAGES) {
    throw new Error(`One scan can hold up to ${SCAN_MAX_PAGES} pages.`);
  }
  const pdf = await PDFDocument.create();
  pdf.setTitle(mode === 'id-card' ? 'ID card scan' : 'Scanned document');
  pdf.setProducer('ToolsCresta Scan to PDF');

  if (mode === 'id-card') {
    for (let i = 0; i < pages.length; i += 2) {
      const page = pdf.addPage([A4.width, A4.height]);
      const halfHeight = (A4.height - MARGIN * 3) / 2;
      const front = await pdf.embedJpg(pages[i].jpeg);
      const frontRect = fitRect(pages[i].width, pages[i].height,
        MARGIN, MARGIN * 2 + halfHeight, A4.width - MARGIN * 2, halfHeight);
      page.drawImage(front, frontRect);
      if (pages[i + 1]) {
        const back = await pdf.embedJpg(pages[i + 1].jpeg);
        const backRect = fitRect(pages[i + 1].width, pages[i + 1].height,
          MARGIN, MARGIN, A4.width - MARGIN * 2, halfHeight);
        page.drawImage(back, backRect);
      }
    }
  } else {
    for (const item of pages) {
      const landscape = item.width > item.height;
      const size = landscape
        ? { width: A4.height, height: A4.width }
        : A4;
      const page = pdf.addPage([size.width, size.height]);
      const image = await pdf.embedJpg(item.jpeg);
      const rect = fitRect(item.width, item.height,
        MARGIN, MARGIN, size.width - MARGIN * 2, size.height - MARGIN * 2);
      page.drawImage(image, rect);
    }
  }
  return pdf.save();
}
