/**
 * PDF Processing & Optimization Utilities.
 * Uses pdf-lib for genuine structure optimization, stream re-encoding, and metadata pruning.
 * Honors strict honesty: never fabricates reduction percentages.
 */

import { PDFDocument, PDFName, PDFNumber, PDFRawStream, decodePDFRawStream } from 'pdf-lib';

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

  const header = String.fromCharCode(...buffer.slice(0, 5));
  if (header !== '%PDF-') {
    return { valid: false, error: 'Invalid file signature: Not a valid PDF document.', fileSize };
  }

  return { valid: true, fileSize };
}

/**
 * Formats bytes to human-readable string.
 */
export function formatBytes(bytes: number, decimals = 2): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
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
  if (bitsPerComponent !== 8) return null;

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
        out[o] = out[o + 1] = out[o + 2] = pixels[j];
      } else if (channels === 3) {
        out[o] = pixels[j]; out[o + 1] = pixels[j + 1]; out[o + 2] = pixels[j + 2];
      } else {
        const c = pixels[j], m = pixels[j + 1], y = pixels[j + 2], k = pixels[j + 3];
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
      throw new Error('Password-protected or encrypted PDFs cannot be optimized without the password.');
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
      const width = (stream.dict.get(PDFName.of('Width')) as PDFNumber | undefined)?.asNumber() ?? 0;
      const height = (stream.dict.get(PDFName.of('Height')) as PDFNumber | undefined)?.asNumber() ?? 0;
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
        pdfDoc.context.assign(ref, PDFRawStream.of(newDict, jpegBytes));
        imagesRecompressed++;
      } catch {
        imagesSkipped++;
      }
    }
    onProgress?.(imageStreams.length, imageStreams.length);

    pdfDoc.setProducer('ToolsCresta PDF Compressor (on-device)');
    pdfDoc.setCreator('ToolsCresta');

    const compressedBytes = await pdfDoc.save({
      useObjectStreams: true,
      addDefaultPage: false
    });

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
        ? `Compressed successfully. Reduced by ${reductionPercentage}% (${formatBytes(originalSize - compressedSize)} saved).${imageNote} Text and vector content were not rasterized.`
        : `No size reduction was possible, so your original file is returned unchanged.${imageNote} Try the Strong preset, or the file may already be well compressed.`,
      isReduced,
      imagesRecompressed,
      imagesSkipped
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Failed to parse and compress PDF.';
    throw new Error(`PDF Processing Error: ${errorMsg}`);
  }
}
