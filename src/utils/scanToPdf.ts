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
export async function buildScanPdf(pages: ScanPageImage[], mode: ScanMode, title?: string): Promise<Uint8Array> {
  if (pages.length === 0) throw new Error('Add at least one page before downloading.');
  if (pages.length > SCAN_MAX_PAGES) {
    throw new Error(`One scan can hold up to ${SCAN_MAX_PAGES} pages.`);
  }
  const pdf = await PDFDocument.create();
  pdf.setTitle(title?.trim() || (mode === 'id-card' ? 'ID card scan' : 'Scanned document'));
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

/** One document corner in normalized 0..1 image coordinates. */
export interface ScanCorner { x: number; y: number }
/** Corners in order: top-left, top-right, bottom-right, bottom-left. */
export type ScanCorners = [ScanCorner, ScanCorner, ScanCorner, ScanCorner];

export const FULL_CORNERS: ScanCorners = [
  { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 },
];

export function cornersFromCrop(crop: CropRect): ScanCorners {
  return [
    { x: crop.x, y: crop.y },
    { x: crop.x + crop.width, y: crop.y },
    { x: crop.x + crop.width, y: crop.y + crop.height },
    { x: crop.x, y: crop.y + crop.height },
  ];
}

export function clampCorner(corner: ScanCorner): ScanCorner {
  const clamp = (v: number) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));
  return { x: clamp(corner.x), y: clamp(corner.y) };
}

/** Signed area of the quad; near-zero or self-crossing quads are rejected. */
export function quadArea(corners: ScanCorners): number {
  let area = 0;
  for (let i = 0; i < 4; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % 4];
    area += a.x * b.y - b.x * a.y;
  }
  return area / 2;
}

export function isUsableQuad(corners: ScanCorners): boolean {
  return Math.abs(quadArea(corners)) > 0.02;
}

/** Output size for a warped page, from the longer of each pair of edges. */
export function warpedSize(
  corners: ScanCorners, sourceWidth: number, sourceHeight: number, maxDimension: number,
): { width: number; height: number } {
  const dist = (a: ScanCorner, b: ScanCorner) =>
    Math.hypot((a.x - b.x) * sourceWidth, (a.y - b.y) * sourceHeight);
  const w = Math.max(dist(corners[0], corners[1]), dist(corners[3], corners[2]));
  const h = Math.max(dist(corners[0], corners[3]), dist(corners[1], corners[2]));
  const scale = Math.min(1, maxDimension / Math.max(w, h, 1));
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
  };
}

// Solve the 8x8 linear system for the homography mapping the unit square
// (0,0),(1,0),(1,1),(0,1) onto the four corners, via Gaussian elimination.
function homography(corners: ScanCorners): number[] | null {
  const src = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const rows: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const [u, v] = src[i];
    const { x, y } = corners[i];
    rows.push([u, v, 1, 0, 0, 0, -u * x, -v * x, x]);
    rows.push([0, 0, 0, u, v, 1, -u * y, -v * y, y]);
  }
  for (let col = 0; col < 8; col++) {
    let pivot = col;
    for (let r = col + 1; r < 8; r++) {
      if (Math.abs(rows[r][col]) > Math.abs(rows[pivot][col])) pivot = r;
    }
    if (Math.abs(rows[pivot][col]) < 1e-12) return null;
    [rows[col], rows[pivot]] = [rows[pivot], rows[col]];
    const div = rows[col][col];
    for (let c = col; c < 9; c++) rows[col][c] /= div;
    for (let r = 0; r < 8; r++) {
      if (r === col) continue;
      const factor = rows[r][col];
      for (let c = col; c < 9; c++) rows[r][c] -= factor * rows[col][c];
    }
  }
  return rows.map(row => row[8]);
}

/**
 * Perspective correction: warp the quad inside the source photo into a
 * straight rectangle (bilinear sampling). A tedhi (angled) page becomes a
 * flat rectangle; pixels outside the source stay white. Pure pixel maths,
 * unit-tested — the view feeds it canvas pixels.
 */
export function warpPerspective(
  rgba: Uint8ClampedArray, width: number, height: number,
  corners: ScanCorners, outWidth: number, outHeight: number,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(outWidth * outHeight * 4);
  for (let i = 0; i < out.length; i += 4) {
    out[i] = 255; out[i + 1] = 255; out[i + 2] = 255; out[i + 3] = 255;
  }
  const h = homography(corners.map(clampCorner) as ScanCorners);
  if (!h) return out;
  for (let oy = 0; oy < outHeight; oy++) {
    const v = outHeight === 1 ? 0 : oy / (outHeight - 1);
    for (let ox = 0; ox < outWidth; ox++) {
      const u = outWidth === 1 ? 0 : ox / (outWidth - 1);
      const denom = h[6] * u + h[7] * v + 1;
      if (Math.abs(denom) < 1e-12) continue;
      const sx = ((h[0] * u + h[1] * v + h[2]) / denom) * (width - 1);
      const sy = ((h[3] * u + h[4] * v + h[5]) / denom) * (height - 1);
      if (sx < 0 || sy < 0 || sx > width - 1 || sy > height - 1) continue;
      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const x1 = Math.min(width - 1, x0 + 1);
      const y1 = Math.min(height - 1, y0 + 1);
      const fx = sx - x0;
      const fy = sy - y0;
      const dst = (oy * outWidth + ox) * 4;
      for (let channel = 0; channel < 3; channel++) {
        const top = rgba[(y0 * width + x0) * 4 + channel] * (1 - fx)
          + rgba[(y0 * width + x1) * 4 + channel] * fx;
        const bottom = rgba[(y1 * width + x0) * 4 + channel] * (1 - fx)
          + rgba[(y1 * width + x1) * 4 + channel] * fx;
        out[dst + channel] = top * (1 - fy) + bottom * fy;
      }
    }
  }
  return out;
}

/**
 * Brightness (-100..100, additive) and contrast (-100..100, around mid
 * gray) applied in place after the chosen filter.
 */
export function applyBrightnessContrast(
  rgba: Uint8ClampedArray, brightness: number, contrast: number,
): void {
  if (!brightness && !contrast) return;
  const b = Math.max(-100, Math.min(100, brightness)) * 1.28;
  const c = Math.max(-100, Math.min(100, contrast));
  const factor = (259 * (c * 1.28 + 255)) / (255 * (259 - c * 1.28));
  for (let i = 0; i < rgba.length; i += 4) {
    for (let channel = 0; channel < 3; channel++) {
      rgba[i + channel] = factor * (rgba[i + channel] + b - 128) + 128;
    }
  }
}

/** Safe download base name from the user's document name. */
export function sanitizeDocumentName(name: string, fallback = 'scanned-document'): string {
  const cleaned = name.replace(/\.pdf$/i, '').trim()
    .replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '-')
    .replace(/-+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
  return cleaned || fallback;
}

export function scanPageJpgName(documentName: string, pageIndex: number): string {
  return `${sanitizeDocumentName(documentName)}-page-${pageIndex + 1}.jpg`;
}
