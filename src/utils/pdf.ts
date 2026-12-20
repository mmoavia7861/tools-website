/**
 * PDF Processing & Optimization Utilities.
 * Uses pdf-lib for genuine structure optimization, stream re-encoding, and metadata pruning.
 * Honors strict honesty: never fabricates reduction percentages.
 */

import { PDFArray, PDFDocument, PDFName, PDFNumber, PDFRawStream, decodePDFRawStream } from 'pdf-lib';

export type CompressionPreset = 'light' | 'balanced' | 'strong';

export interface PDFValidationResult {
  valid: boolean;
  error?: string;
  fileSize: number;
}

export interface CompressionResult {
  success: boolean;
  originalSize: number;
  compressedSize: number;
  reductionPercentage: number;
  outputData: Uint8Array;
  method: 'on-device';
  message: string;
  isReduced: boolean;
  imagesRecompressed: number;
  imagesSkipped: number;
}

/**
 * Validates PDF file header signature and size constraints.
 * Magic bytes for standard PDF: %PDF- (0x25 0x50 0x44 0x46 0x2D)
 */
export function validatePdfBytes(buffer: Uint8Array, maxBytes = 25 * 1024 * 1024): PDFValidationResult {
  const fileSize = buffer.byteLength;

  if (fileSize === 0) {
    return { valid: false, error: 'The uploaded file is empty.', fileSize };
  }

  if (fileSize > maxBytes) {
    return {
      valid: false,
      error: `File exceeds maximum allowed size of ${(maxBytes / (1024 * 1024)).toFixed(0)}MB.`,
      fileSize
    };
  }

  // Check header magic bytes
  if (fileSize < 5) {
    return { valid: false, error: 'File is too small to be a valid PDF.', fileSize };
  }

  // The PDF header may legally appear anywhere in the first 1024 bytes
  // (some generators prepend junk); searching only offset 0 rejects those.
  const head = String.fromCharCode(...buffer.slice(0, Math.min(1024, fileSize)));
  if (!head.includes('%PDF-')) {
    return { valid: false, error: 'Invalid file signature: Not a valid PDF document.', fileSize };
  }

  return { valid: true, fileSize };
}

/**
 * Formats bytes to human-readable string.
 */
export function formatBytes(bytes: number, decimals = 2): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

/** Honest percent label: a real saving under 0.1% must not read "0%". */
export function formatReduction(reductionPercentage: number, isReduced: boolean): string {
  if (!isReduced) return 'Already Optimized';
  return reductionPercentage > 0 ? `-${reductionPercentage}%` : '<0.1%';
}

/**
 * Calculates genuine percentage reduction.
 * Negative or zero means no reduction.
 */
export function calculateReduction(originalSize: number, newSize: number): number {
  if (originalSize <= 0) return 0;
  const reduction = ((originalSize - newSize) / originalSize) * 100;
  return Math.max(0, Math.round(reduction * 10) / 10);
}

/**
 * Real per-preset image settings. The presets genuinely differ: each one
 * downscales embedded images to a different maximum dimension and re-encodes
 * them as JPEG at a different quality. Text, fonts, links and vector content
 * are never rasterized, so selectable text stays selectable.
 */
export const COMPRESSION_PRESETS: Record<CompressionPreset, { maxDimension: number; jpegQuality: number }> = {
  light: { maxDimension: 2000, jpegQuality: 0.85 },
  balanced: { maxDimension: 1500, jpegQuality: 0.75 },
  strong: { maxDimension: 1000, jpegQuality: 0.6 }
};

// Images smaller than this rarely repay recompression; leave them untouched.
const MIN_IMAGE_STREAM_BYTES = 50 * 1024;
// Only replace an image when the re-encode actually saves space (at least
// 3%), so already well-compressed images do not lose quality for nothing.
const MIN_SAVING_RATIO = 0.97;
// A small compressed stream can declare enormous dimensions (a solid
// 16000x16000 image is ~250 KB). Decoding hundreds of megapixels freezes
// or crashes the tab, especially on mobile, so such images are left
// unchanged and counted honestly instead.
const MAX_IMAGE_PIXELS = 50_000_000;

/**
 * Parse an image /Decode array into per-channel [min, max] pairs.
 * Returns null when absent (default mapping). Non-default mappings (for
 * example [1 0 1 0 1 0], inverted) MUST be applied or colours flip.
 */
export function parseDecodeArray(values: number[] | null): [number, number][] | null {
  if (!values || values.length < 2 || values.length % 2 !== 0) return null;
  const pairs: [number, number][] = [];
  for (let i = 0; i < values.length; i += 2) pairs.push([values[i], values[i + 1]]);
  const isDefault = pairs.every(([min, max]) => min === 0 && max === 1);
  return isDefault ? null : pairs;
}

function applyDecode(sample: number, pair: [number, number] | undefined): number {
  if (!pair) return sample;
  const [min, max] = pair;
  return Math.max(0, Math.min(255, Math.round((min + (sample / 255) * (max - min)) * 255)));
}

async function encodeCanvasJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('JPEG encode failed'))), 'image/jpeg', quality));
  return new Uint8Array(await blob.arrayBuffer());
}

function scaledSize(width: number, height: number, maxDimension: number): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= maxDimension) return { width, height };
  const scale = maxDimension / longest;
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/**
 * Decode one embedded image XObject to a canvas at the target size.
 * Returns null for image types the browser cannot faithfully decode
 * (JPX/CCITT/JBIG2, indexed or non-8-bit pixels, alpha-masked images) —
 * those are left exactly as they are.
 */
async function decodeImageToCanvas(
  stream: PDFRawStream, width: number, height: number, maxDimension: number
): Promise<HTMLCanvasElement | null> {
  const dict = stream.dict;
  const filter = dict.get(PDFName.of('Filter'))?.toString() ?? '';
  const colorSpace = dict.get(PDFName.of('ColorSpace'))?.toString() ?? '';
  const bitsPerComponent = (dict.get(PDFName.of('BitsPerComponent')) as PDFNumber | undefined)?.asNumber() ?? 8;
  if (dict.get(PDFName.of('SMask'))) return null; // alpha would be lost in JPEG
  // Colour-key masks stop matching after JPEG re-encode (exact colours
  // shift), leaving a visible box; image masks are 1-bit stencils.
  if (dict.get(PDFName.of('Mask'))) return null;
  if (dict.get(PDFName.of('ImageMask'))?.toString() === 'true') return null;
  if (bitsPerComponent !== 8) return null;
  if (width * height > MAX_IMAGE_PIXELS) return null;
  const decodeObj = dict.get(PDFName.of('Decode'));
  const decodeValues = decodeObj instanceof PDFArray
    ? decodeObj.asArray().map(v => (v as PDFNumber).asNumber?.() ?? NaN)
    : null;
  const decodePairs = parseDecodeArray(decodeValues && decodeValues.every(Number.isFinite) ? decodeValues : null);

  const target = scaledSize(width, height, maxDimension);
  const canvas = document.createElement('canvas');
  canvas.width = target.width;
  canvas.height = target.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  // JPEG has no transparency; paint white first so any transparent pixels
  // in the source do not turn black.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, target.width, target.height);

  if (filter.includes('DCTDecode')) {
    // The stream bytes are a JPEG file. CMYK JPEGs are inverted in PDFs and
    // browsers render them wrong, so only handle RGB/gray here.
    if (colorSpace.includes('CMYK')) return null;
    // A browser JPEG decode ignores the PDF /Decode mapping; a non-default
    // one would flip colours, so leave such images unchanged.
    if (decodePairs) return null;
    const bitmap = await createImageBitmap(new Blob([stream.getContents() as BlobPart], { type: 'image/jpeg' }));
    ctx.drawImage(bitmap, 0, 0, target.width, target.height);
    bitmap.close();
    return canvas;
  }

  if (filter.includes('FlateDecode') || filter === '') {
    const channels = colorSpace.includes('DeviceGray') ? 1
      : colorSpace.includes('DeviceCMYK') ? 4
      : colorSpace.includes('DeviceRGB') || colorSpace.includes('ICCBased') ? 3
      : 0;
    if (!channels) return null;
    const pixels = decodePDFRawStream(stream).decode();
    if (pixels.length < width * height * channels) return null;
    const source = document.createElement('canvas');
    source.width = width;
    source.height = height;
    const sourceCtx = source.getContext('2d');
    if (!sourceCtx) return null;
    const imageData = sourceCtx.createImageData(width, height);
    const out = imageData.data;
    for (let i = 0, j = 0; i < width * height; i++, j += channels) {
      const o = i * 4;
      if (channels === 1) {
        out[o] = out[o + 1] = out[o + 2] = applyDecode(pixels[j], decodePairs?.[0]);
      } else if (channels === 3) {
        out[o] = applyDecode(pixels[j], decodePairs?.[0]);
        out[o + 1] = applyDecode(pixels[j + 1], decodePairs?.[1]);
        out[o + 2] = applyDecode(pixels[j + 2], decodePairs?.[2]);
      } else {
        const c = applyDecode(pixels[j], decodePairs?.[0]);
        const m = applyDecode(pixels[j + 1], decodePairs?.[1]);
        const y = applyDecode(pixels[j + 2], decodePairs?.[2]);
        const k = applyDecode(pixels[j + 3], decodePairs?.[3]);
        out[o] = 255 - Math.min(255, c + k);
        out[o + 1] = 255 - Math.min(255, m + k);
        out[o + 2] = 255 - Math.min(255, y + k);
      }
      out[o + 3] = 255;
    }
    sourceCtx.putImageData(imageData, 0, 0);
    ctx.drawImage(source, 0, 0, target.width, target.height);
    return canvas;
  }

  return null;
}

/**
 * Performs on-device PDF compression:
 * - Recompresses embedded images (downscale + JPEG re-encode per preset)
 * - Compacts cross-reference tables and object streams
 * - Reports real measured sizes; if the result is not smaller, the original
 *   bytes are returned unchanged instead of a larger "compressed" file.
 */
export async function optimizePdfLocally(
  data: Uint8Array,
  preset: CompressionPreset = 'balanced',
  onProgress?: (imagesDone: number, imagesTotal: number) => void
): Promise<CompressionResult> {
  const originalSize = data.byteLength;
  const validation = validatePdfBytes(data);
  if (!validation.valid) {
    throw new Error(validation.error || 'Invalid PDF file');
  }

  try {
    const pdfDoc = await PDFDocument.load(data, {
      ignoreEncryption: false,
      updateMetadata: false
    });

    if (pdfDoc.isEncrypted) {
      throw new Error('This PDF is password-protected. Remove the password first, then compress it.');
    }
    // pdf-lib silently "repairs" a corrupt file into an empty document;
    // without this check garbage in produced a 414-byte "success" at -92%.
    const pageCount = pdfDoc.getPageCount();
    if (pageCount === 0) {
      throw new Error('This PDF has no pages — it appears to be damaged or empty, so there is nothing to compress.');
    }

    const { maxDimension, jpegQuality } = COMPRESSION_PRESETS[preset];
    const imageStreams = pdfDoc.context.enumerateIndirectObjects()
      .filter((entry): entry is [typeof entry[0], PDFRawStream] =>
        entry[1] instanceof PDFRawStream &&
        entry[1].dict.get(PDFName.of('Subtype'))?.toString() === '/Image');

    let imagesRecompressed = 0;
    let imagesSkipped = 0;
    for (let index = 0; index < imageStreams.length; index++) {
      const [ref, stream] = imageStreams[index];
      onProgress?.(index, imageStreams.length);
      const num = (key: string) =>
        (pdfDoc.context.lookup(stream.dict.get(PDFName.of(key))) as PDFNumber | undefined)?.asNumber?.() ?? 0;
      const width = num('Width');
      const height = num('Height');
      const oldBytes = stream.getContentsSize();
      if (!width || !height || oldBytes < MIN_IMAGE_STREAM_BYTES) { imagesSkipped++; continue; }
      try {
        const canvas = await decodeImageToCanvas(stream, width, height, maxDimension);
        if (!canvas) { imagesSkipped++; continue; }
        const jpegBytes = await encodeCanvasJpeg(canvas, jpegQuality);
        if (jpegBytes.length >= oldBytes * MIN_SAVING_RATIO) { imagesSkipped++; continue; }
        // Replace the stream at the SAME reference so the old image bytes do
        // not stay in the file as an orphaned object.
        const newDict = stream.dict.clone(pdfDoc.context);
        newDict.set(PDFName.of('Width'), PDFNumber.of(canvas.width));
        newDict.set(PDFName.of('Height'), PDFNumber.of(canvas.height));
        newDict.set(PDFName.of('Filter'), PDFName.of('DCTDecode'));
        newDict.set(PDFName.of('ColorSpace'), PDFName.of('DeviceRGB'));
        newDict.set(PDFName.of('BitsPerComponent'), PDFNumber.of(8));
        newDict.set(PDFName.of('Length'), PDFNumber.of(jpegBytes.length));
        newDict.delete(PDFName.of('DecodeParms'));
        newDict.delete(PDFName.of('Decode'));
        newDict.delete(PDFName.of('SMask'));
        newDict.delete(PDFName.of('Mask'));
        newDict.delete(PDFName.of('Alternates'));
        newDict.delete(PDFName.of('OPI'));
        pdfDoc.context.assign(ref, PDFRawStream.of(newDict, jpegBytes));
        imagesRecompressed++;
      } catch {
        imagesSkipped++;
      }
      onProgress?.(index + 1, imageStreams.length);
    }
    onProgress?.(imageStreams.length, imageStreams.length);

    // Producer honestly names this tool; the original Creator is kept.
    pdfDoc.setProducer('ToolsCresta PDF Compressor (on-device)');
    if (!pdfDoc.getCreator()) pdfDoc.setCreator('ToolsCresta');

    const compressedBytes = await pdfDoc.save({
      useObjectStreams: true,
      addDefaultPage: false
    });

    // Never hand back a file that does not reopen with every page intact.
    const check = await PDFDocument.load(compressedBytes, { ignoreEncryption: false, updateMetadata: false });
    if (check.getPageCount() !== pageCount) {
      throw new Error('Compression could not be verified, so no file was produced. Your original is unchanged.');
    }

    const isReduced = compressedBytes.byteLength < originalSize;
    const outputData = isReduced ? compressedBytes : data;
    const compressedSize = outputData.byteLength;
    const reductionPercentage = calculateReduction(originalSize, compressedSize);
    const imageNote = imageStreams.length
      ? ` ${imagesRecompressed} of ${imageStreams.length} embedded image${imageStreams.length === 1 ? '' : 's'} recompressed${imagesSkipped ? `, ${imagesSkipped} left unchanged` : ''}.`
      : ' This PDF contains no embedded images to recompress.';

    return {
      success: true,
      originalSize,
      compressedSize,
      reductionPercentage,
      outputData,
      method: 'on-device',
      message: isReduced
        ? `Compressed successfully. Reduced by ${reductionPercentage > 0 ? `${reductionPercentage}%` : 'less than 0.1%'} (${formatBytes(originalSize - compressedSize)} saved).${imageNote} Text and vector content were not rasterized.`
        : `No size reduction was possible, so your original file is returned unchanged.${imageNote}${preset === 'strong' ? ' This is already the strongest preset — the file is likely already well compressed.' : ' Try the Strong preset, or the file may already be well compressed.'}`,
      isReduced,
      imagesRecompressed,
      imagesSkipped
    };
  } catch (err: unknown) {
    const raw = err instanceof Error ? err.message : '';
    // Never leak raw library errors (they even suggest code changes);
    // map them to messages a user can act on.
    if (/encrypt/i.test(raw)) {
      throw new Error('This PDF is password-protected. Remove the password first, then compress it.');
    }
    if (/no pages|damaged or empty|could not be verified/.test(raw)) throw err;
    throw new Error('This PDF could not be read — it may be damaged or use features the browser cannot process. No file was produced.');
  }
}
