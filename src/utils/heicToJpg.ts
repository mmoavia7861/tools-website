/**
 * HEIC/HEIF to JPG conversion, entirely in the visitor's browser.
 *
 * iPhone photos are HEIC (HEIF container, HEVC picture), which Windows,
 * Android and most browsers cannot open. The decoder (heic-to, which
 * bundles libheif) is loaded lazily — only when a visitor actually
 * converts — so the ~3 MB decoder never weighs down the rest of the
 * site. The CSP build is used because the site's Content-Security-Policy
 * does not allow unsafe-eval. Nothing is uploaded: the file is decoded
 * on the device and re-encoded as JPG with Canvas, which also means
 * EXIF/GPS metadata is not copied into the JPG.
 */
import {
  IMAGE_MAX_DIMENSION, IMAGE_MAX_FILES, IMAGE_MAX_PIXELS,
  outputName, type ImageJobResult,
} from './imageTools';

export const HEIC_MAX_FILES = IMAGE_MAX_FILES;
/** Plan limit (PDF 4.1): 50 MB per photo, browser-memory guard only. */
export const HEIC_MAX_FILE_BYTES = 50 * 1024 * 1024;
export type HeicOutputFormat = 'jpg' | 'png';

/** HEIF major/compatible brands this tool accepts. */
const HEIF_BRANDS = new Set([
  'heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs',
  'mif1', 'mif2', 'msf1', 'heif', 'hif1',
]);

/**
 * Read the brand from an ISOBMFF `ftyp` box. Returns the HEIF brand when
 * the header really is HEIC/HEIF, otherwise null — so a JPG renamed to
 * .heic is refused plainly instead of failing inside the decoder.
 */
export function heicBrandFromHeader(bytes: Uint8Array): string | null {
  if (bytes.length < 16) return null;
  const text = (from: number, to: number) =>
    String.fromCharCode(...bytes.subarray(from, to));
  if (text(4, 8) !== 'ftyp') return null;
  const boxSize = Math.min(
    bytes.length,
    (bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3],
  );
  const major = text(8, 12).toLowerCase();
  if (HEIF_BRANDS.has(major)) return major;
  // Compatible brands follow major + minor version, 4 bytes each.
  for (let offset = 16; offset + 4 <= boxSize; offset += 4) {
    const brand = text(offset, offset + 4).toLowerCase();
    if (HEIF_BRANDS.has(brand)) return brand;
  }
  return null;
}

export function isHeicName(name: string): boolean {
  return /\.(heic|heif|hif)$/i.test(name);
}

/** Plain-language refusal, or null when the file may be converted. */
export function validateHeicFile(
  file: { name: string; size: number; type: string },
  header?: Uint8Array,
): string | null {
  if (file.size === 0) return `${file.name}: the file is empty.`;
  if (file.size > HEIC_MAX_FILE_BYTES) {
    return `${file.name}: ${(file.size / 1024 / 1024).toFixed(1)} MB is over the 50 MB limit. The limit exists because decoding happens in your browser's memory, not on a server.`;
  }
  const namedHeic = isHeicName(file.name) ||
    file.type === 'image/heic' || file.type === 'image/heif';
  if (!namedHeic) {
    return `${file.name}: only HEIC or HEIF photos (the iPhone photo format) are supported here. For JPG, PNG or WebP, use the JPG PNG WebP Converter.`;
  }
  if (header && !heicBrandFromHeader(header)) {
    return `${file.name}: this file is named like a HEIC photo but its contents are not HEIC/HEIF, so it cannot be converted here. It may already be a JPG with the wrong extension — try renaming it to .jpg.`;
  }
  return null;
}

/** Make download names unique inside one batch/ZIP (IMG_1.jpg, IMG_1-2.jpg…). */
export function uniqueOutputNames(names: string[]): string[] {
  const seen = new Map<string, number>();
  return names.map(name => {
    const count = (seen.get(name.toLowerCase()) || 0) + 1;
    seen.set(name.toLowerCase(), count);
    if (count === 1) return name;
    const dot = name.lastIndexOf('.');
    return dot > 0 ? `${name.slice(0, dot)}-${count}${name.slice(dot)}` : `${name}-${count}`;
  });
}

async function decodeHeic(file: File): Promise<ImageBitmap> {
  // Lazy: the decoder chunk downloads only on first conversion.
  const { heicTo } = await import('heic-to/csp');
  try {
    return await heicTo({ blob: file, type: 'bitmap' });
  } catch {
    throw new Error(
      `${file.name}: this HEIC photo could not be decoded. It may be corrupt, a Live Photo sequence, or a newer iPhone variant this free decoder cannot read yet. Try exporting it as JPG from the Photos app instead.`,
    );
  }
}

/**
 * Convert one HEIC/HEIF photo to JPG or PNG at the same pixel dimensions.
 * Quality is 0.1–1 (JPG only; PNG is lossless). The file never leaves
 * the device.
 */
export async function convertHeic(
  file: File, format: HeicOutputFormat, quality: number,
): Promise<ImageJobResult> {
  const header = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  const problem = validateHeicFile(file, header);
  if (problem) throw new Error(problem);

  const bitmap = await decodeHeic(file);
  try {
    if (bitmap.width > IMAGE_MAX_DIMENSION || bitmap.height > IMAGE_MAX_DIMENSION ||
        bitmap.width * bitmap.height > IMAGE_MAX_PIXELS) {
      throw new Error(`${file.name}: this photo is too large for browser processing (over ${IMAGE_MAX_DIMENSION}px on a side or 60 megapixels). Resize it on the phone first or use a desktop editor.`);
    }
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas is not available in this browser.');
    // JPG has no transparency: flatten onto white, never black.
    if (format === 'jpg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(bitmap, 0, 0);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        result => {
          const expected = format === 'jpg' ? 'image/jpeg' : 'image/png';
          if (!result || result.type !== expected) {
            reject(new Error(`This browser could not write the ${format.toUpperCase()} file.`));
            return;
          }
          resolve(result);
        },
        format === 'jpg' ? 'image/jpeg' : 'image/png',
        Math.min(1, Math.max(0.1, quality)),
      );
    });
    return {
      name: outputName(file.name, format, ''),
      blob,
      width: bitmap.width,
      height: bitmap.height,
      format,
      originalSize: file.size,
      originalWidth: bitmap.width,
      originalHeight: bitmap.height,
    };
  } finally {
    bitmap.close();
  }
}

/** Back-compatible JPG wrapper. */
export async function convertHeicToJpg(file: File, quality: number): Promise<ImageJobResult> {
  return convertHeic(file, 'jpg', quality);
}
