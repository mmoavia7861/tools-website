/**
 * Image to PDF Conversion Utility.
 * Converts PNG and JPEG images into a consolidated PDF document on-device using pdf-lib.
 * 100% private: no remote uploading required.
 */

import { PDFDocument, degrees, rgb, StandardFonts } from 'pdf-lib';

export type PageSizeOption = 'fit' | 'a4' | 'letter';
export type PageOrientationOption = 'auto' | 'portrait' | 'landscape';
export type PageMarginOption = 'none' | 'small' | 'big';

/** Per-image upload limit enforced by the UI (bytes). */
export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
/** Decompression-bomb guard: images above this pixel count are rejected. */
export const MAX_IMAGE_PIXELS = 100_000_000;
/** Maximum number of pages (images) in one PDF. */
export const MAX_IMAGE_COUNT = 100;
/** Canvas-processed images (WebP/GIF/EXIF/grayscale) are capped to this dimension. */
export const MAX_CANVAS_DIMENSION = 4096;

export interface ImageInputItem {
  id: string;
  name: string;
  data: Uint8Array;
  format: 'png' | 'jpeg';
  width?: number;
  height?: number;
  previewUrl: string;
  size: number;
  rotation?: number; // 0, 90, 180, 270 degrees
  grayscale?: boolean;
  /** Untouched original, kept so the B&W filter can be undone exactly. */
  originalData?: Uint8Array;
  originalFormat?: 'png' | 'jpeg';
  originalPreviewUrl?: string;
  /** True when a canvas step resized the image to MAX_CANVAS_DIMENSION. */
  resized?: boolean;
}

export interface ConvertOptions {
  pageSize?: PageSizeOption;
  orientation?: PageOrientationOption;
  margin?: PageMarginOption;
  addPageNumbers?: boolean;
  pageNumberPosition?: 'bottom-center' | 'bottom-right';
  watermarkText?: string;
  watermarkOpacity?: number;
  /**
   * Pre-rendered transparent PNG of the watermark text. Required when the
   * text cannot be encoded by the standard Helvetica font (Urdu, Arabic,
   * emoji, CJK...); the view renders it with the browser's own fonts.
   */
  watermarkImagePng?: Uint8Array;
  onProgress?: (pagesDone: number, pagesTotal: number) => void;
}

// Standard dimensions in points (72 points = 1 inch)
const SIZES: Record<'a4' | 'letter', { width: number; height: number }> = {
  a4: { width: 595.28, height: 841.89 },
  letter: { width: 612.0, height: 792.0 }
};

const MARGINS: Record<PageMarginOption, number> = {
  none: 0,
  small: 20,
  big: 40
};

/**
 * Reads the EXIF orientation tag (0x0112) from JPEG bytes.
 * Returns 1 (normal) when there is no EXIF block or it cannot be parsed.
 * Values 5-8 mean the stored pixels are sideways relative to how the
 * photo should be displayed (typical phone photos use 6 or 8).
 */
export function parseExifOrientation(buffer: Uint8Array): number {
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) return 1;
  let offset = 2;
  while (offset + 4 <= buffer.length) {
    if (buffer[offset] !== 0xff) return 1;
    const marker = buffer[offset + 1];
    // SOS / EOI: metadata is over
    if (marker === 0xda || marker === 0xd9) return 1;
    const segmentLength = (buffer[offset + 2] << 8) | buffer[offset + 3];
    if (segmentLength < 2) return 1;
    if (marker === 0xe1 && offset + 10 <= buffer.length) {
      // "Exif\0\0"
      const isExif =
        buffer[offset + 4] === 0x45 && buffer[offset + 5] === 0x78 &&
        buffer[offset + 6] === 0x69 && buffer[offset + 7] === 0x66 &&
        buffer[offset + 8] === 0x00 && buffer[offset + 9] === 0x00;
      if (isExif) {
        const tiff = offset + 10;
        if (tiff + 8 > buffer.length) return 1;
        const littleEndian = buffer[tiff] === 0x49 && buffer[tiff + 1] === 0x49;
        const bigEndian = buffer[tiff] === 0x4d && buffer[tiff + 1] === 0x4d;
        if (!littleEndian && !bigEndian) return 1;
        const u16 = (at: number) =>
          littleEndian ? buffer[at] | (buffer[at + 1] << 8) : (buffer[at] << 8) | buffer[at + 1];
        const u32 = (at: number) =>
          littleEndian
            ? (buffer[at] | (buffer[at + 1] << 8) | (buffer[at + 2] << 16) | (buffer[at + 3] << 24)) >>> 0
            : ((buffer[at] << 24) | (buffer[at + 1] << 16) | (buffer[at + 2] << 8) | buffer[at + 3]) >>> 0;
        if (u16(tiff + 2) !== 42) return 1;
        const ifdOffset = tiff + u32(tiff + 4);
        if (ifdOffset + 2 > buffer.length) return 1;
        const entries = u16(ifdOffset);
        for (let i = 0; i < entries; i++) {
          const entry = ifdOffset + 2 + i * 12;
          if (entry + 12 > buffer.length) return 1;
          if (u16(entry) === 0x0112) {
            const value = u16(entry + 8);
            return value >= 1 && value <= 8 ? value : 1;
          }
        }
        return 1;
      }
    }
    offset += 2 + segmentLength;
  }
  return 1;
}


/**
 * Reads pixel dimensions from the image header without decoding it, so a
 * decompression-bomb image (tiny file, enormous canvas) can be rejected
 * before the browser tries to decode hundreds of megapixels.
 * Returns null when the header does not carry readable dimensions.
 */
export function parseImageDimensions(
  buffer: Uint8Array,
  format: 'png' | 'jpeg' | 'webp' | 'gif'
): { width: number; height: number } | null {
  const u32be = (at: number) =>
    ((buffer[at] << 24) | (buffer[at + 1] << 16) | (buffer[at + 2] << 8) | buffer[at + 3]) >>> 0;
  const u16le = (at: number) => buffer[at] | (buffer[at + 1] << 8);
  const u16be = (at: number) => (buffer[at] << 8) | buffer[at + 1];

  if (format === 'png') {
    // IHDR is the first chunk: width/height are big-endian u32 at 16/20.
    if (buffer.length < 24) return null;
    // First chunk must be IHDR, otherwise the header is garbage and the
    // "dimensions" would be nonsense numbers from random bytes.
    if (
      buffer[12] !== 0x49 || buffer[13] !== 0x48 ||
      buffer[14] !== 0x44 || buffer[15] !== 0x52
    ) return null;
    const width = u32be(16);
    const height = u32be(20);
    if (width === 0 || height === 0 || width > 100000 || height > 100000) return null;
    return { width, height };
  }
  if (format === 'gif') {
    if (buffer.length < 10) return null;
    return { width: u16le(6), height: u16le(8) };
  }
  if (format === 'webp') {
    if (buffer.length < 30) return null;
    const chunk = String.fromCharCode(buffer[12], buffer[13], buffer[14], buffer[15]);
    if (chunk === 'VP8X') {
      const width = 1 + (buffer[24] | (buffer[25] << 8) | (buffer[26] << 16));
      const height = 1 + (buffer[27] | (buffer[28] << 8) | (buffer[29] << 16));
      return { width, height };
    }
    if (chunk === 'VP8 ') {
      // Lossy keyframe: 14-bit dimensions after the frame tag + magic.
      if (buffer.length < 30) return null;
      return { width: u16le(26) & 0x3fff, height: u16le(28) & 0x3fff };
    }
    if (chunk === 'VP8L') {
      const bits =
        buffer[21] | (buffer[22] << 8) | (buffer[23] << 16) | (buffer[24] << 24);
      return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) };
    }
    return null;
  }
  // JPEG: walk segments to a Start-Of-Frame marker.
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 9 <= buffer.length) {
    if (buffer[offset] !== 0xff) return null;
    const marker = buffer[offset + 1];
    if (marker === 0xda || marker === 0xd9) return null;
    const segmentLength = u16be(offset + 2);
    const isSof =
      marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isSof) {
      return { width: u16be(offset + 7), height: u16be(offset + 5) };
    }
    if (segmentLength < 2) return null;
    offset += 2 + segmentLength;
  }
  return null;
}

/** True when every character can be encoded by pdf-lib's Helvetica (WinAnsi). */
export function isWinAnsiSafe(text: string): boolean {
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (code <= 0x7e || (code >= 0xa0 && code <= 0xff)) continue;
    // Common WinAnsi punctuation above U+00FF
    if ([0x2013, 0x2014, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2026, 0x20ac].includes(code)) continue;
    return false;
  }
  return true;
}

/** Makes a user-typed document name safe to download as `<name>.pdf`. */
export function sanitizePdfFileName(name: string): string {
  const cleaned = name
    .trim()
    .replace(/\.pdf$/i, '')
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/^[.\-\s]+|[.\-\s]+$/g, '');
  return cleaned || 'toolscresta-converted-document';
}

/**
 * Creates a PDF from an array of image buffers.
 * Images are fitted inside the page keeping their aspect ratio:
 * never cropped and never stretched.
 */
export async function convertImagesToPdf(
  images: Array<{ data: Uint8Array; format: 'png' | 'jpeg'; rotation?: number; name?: string }>,
  options: ConvertOptions = {}
): Promise<Uint8Array> {
  if (!images || images.length === 0) {
    throw new Error('At least one image is required to generate a PDF.');
  }
  if (images.length > MAX_IMAGE_COUNT) {
    throw new Error(`Too many images: the maximum is ${MAX_IMAGE_COUNT} pages per PDF.`);
  }

  const {
    pageSize = 'fit',
    orientation = 'auto',
    margin = 'none',
    addPageNumbers = false,
    pageNumberPosition = 'bottom-center',
    watermarkText = '',
    watermarkOpacity = 0.2,
    watermarkImagePng,
    onProgress
  } = options;

  const trimmedWatermark = watermarkText.trim();
  if (trimmedWatermark && !watermarkImagePng && !isWinAnsiSafe(trimmedWatermark)) {
    throw new Error(
      'This watermark text uses characters the PDF font cannot draw. Please use Latin letters, or try again so it can be rendered as an image.'
    );
  }

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setProducer('ToolsCresta Image to PDF Converter');
  pdfDoc.setCreator('ToolsCresta');

  const font = (addPageNumbers || (trimmedWatermark && !watermarkImagePng))
    ? await pdfDoc.embedFont(StandardFonts.Helvetica)
    : null;
  const watermarkImage = watermarkImagePng
    ? await pdfDoc.embedPng(watermarkImagePng)
    : null;

  const marginPt = MARGINS[margin];
  const totalPages = images.length;

  for (let i = 0; i < images.length; i++) {
    const imgItem = images[i];
    let embeddedImage;
    try {
      embeddedImage = imgItem.format === 'png'
        ? await pdfDoc.embedPng(imgItem.data)
        : await pdfDoc.embedJpg(imgItem.data);
    } catch {
      const label = imgItem.name ? `"${imgItem.name}"` : `image ${i + 1}`;
      throw new Error(
        `Page ${i + 1} (${label}) could not be read — the file looks damaged. Remove it and try again.`
      );
    }

    const { width: rawW, height: rawH } = embeddedImage;
    const rot = (((imgItem.rotation || 0) % 360) + 360) % 360;
    const isSideways = rot === 90 || rot === 270;

    // Effective image width/height after rotation
    const imgW = isSideways ? rawH : rawW;
    const imgH = isSideways ? rawW : rawH;

    let targetPageW = imgW;
    let targetPageH = imgH;

    if (pageSize === 'fit') {
      targetPageW = imgW + marginPt * 2;
      targetPageH = imgH + marginPt * 2;
    } else {
      const baseSize = SIZES[pageSize];
      let isLandscape = false;

      if (orientation === 'landscape') {
        isLandscape = true;
      } else if (orientation === 'portrait') {
        isLandscape = false;
      } else {
        isLandscape = imgW > imgH;
      }

      targetPageW = isLandscape ? Math.max(baseSize.width, baseSize.height) : Math.min(baseSize.width, baseSize.height);
      targetPageH = isLandscape ? Math.min(baseSize.width, baseSize.height) : Math.max(baseSize.width, baseSize.height);
    }

    const page = pdfDoc.addPage([targetPageW, targetPageH]);

    // Calculate image fitting with margins (aspect ratio preserved)
    const availableW = Math.max(1, targetPageW - marginPt * 2);
    const availableH = Math.max(1, targetPageH - marginPt * 2);

    const scale = Math.min(availableW / imgW, availableH / imgH);
    const drawW = rawW * scale;
    const drawH = rawH * scale;

    // Center image on page
    const centerX = targetPageW / 2;
    const centerY = targetPageH / 2;

    page.drawImage(embeddedImage, {
      x: centerX - (isSideways ? (rot === 90 ? -drawH / 2 : drawH / 2) : drawW / 2),
      y: centerY - (isSideways ? (rot === 90 ? drawW / 2 : -drawW / 2) : drawH / 2),
      width: drawW,
      height: drawH,
      rotate: degrees(rot)
    });

    // Optional Watermark: rendered image for non-Latin text, plain text otherwise
    if (watermarkImage) {
      const maxW = targetPageW * 0.8;
      const wmScale = Math.min(1, maxW / watermarkImage.width);
      const wmW = watermarkImage.width * wmScale;
      const wmH = watermarkImage.height * wmScale;
      // pdf-lib rotates around the (x, y) origin, so offset the origin
      // such that the rotated image stays centred on the page.
      const cos45 = Math.cos(Math.PI / 4);
      const sin45 = Math.sin(Math.PI / 4);
      page.drawImage(watermarkImage, {
        x: centerX - (wmW * cos45 - wmH * sin45) / 2,
        y: centerY - (wmW * sin45 + wmH * cos45) / 2,
        width: wmW,
        height: wmH,
        opacity: watermarkOpacity,
        rotate: degrees(45)
      });
    } else if (trimmedWatermark && font) {
      const textWidth = font.widthOfTextAtSize(trimmedWatermark, 36);
      const cos45 = Math.cos(Math.PI / 4);
      const sin45 = Math.sin(Math.PI / 4);
      page.drawText(trimmedWatermark, {
        x: centerX - (textWidth * cos45) / 2,
        y: centerY - (textWidth * sin45) / 2,
        size: 36,
        font,
        color: rgb(0.5, 0.5, 0.5),
        opacity: watermarkOpacity,
        rotate: degrees(45)
      });
    }

    // Optional Page Numbers
    if (addPageNumbers && font) {
      const pageText = `${i + 1} / ${totalPages}`;
      const textSize = 9;
      const textWidth = font.widthOfTextAtSize(pageText, textSize);

      let textX = targetPageW / 2 - textWidth / 2;
      if (pageNumberPosition === 'bottom-right') {
        textX = targetPageW - textWidth - 24;
      }

      page.drawText(pageText, {
        x: textX,
        y: 14,
        size: textSize,
        font,
        color: rgb(0.35, 0.35, 0.35)
      });
    }

    onProgress?.(i + 1, totalPages);
    // Yield so the progress bar can paint between pages on large batches.
    if (typeof window !== 'undefined' && i + 1 < totalPages) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  return await pdfDoc.save();
}
