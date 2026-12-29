/**
 * Browser-side image compressor / resizer / format converter core.
 *
 * Everything runs on the visitor's device with Canvas: the selected file is
 * decoded locally, redrawn at the requested size and re-encoded. Nothing is
 * uploaded. The pure helpers (dimensions, names, target-size search) are
 * unit-tested; the Canvas parts are exercised with real files in the
 * pages smoke test, where outputs are reopened and measured.
 */

export type ImageOutputFormat = 'jpg' | 'png' | 'webp';

export const IMAGE_FORMAT_MIME: Record<ImageOutputFormat, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

export const IMAGE_MAX_FILE_BYTES = 25 * 1024 * 1024;
export const IMAGE_MAX_FILES = 20;
export const IMAGE_MAX_DIMENSION = 12000;
export const IMAGE_MAX_PIXELS = 60_000_000;

export interface ImageJobResult {
  name: string;
  blob: Blob;
  width: number;
  height: number;
  format: ImageOutputFormat;
  originalSize: number;
  originalWidth: number;
  originalHeight: number;
  /** True when a target size was requested but could not be reached. */
  targetMissed?: boolean;
}

export function formatFromName(name: string): ImageOutputFormat | null {
  const ext = name.toLowerCase().split('.').pop() || '';
  if (ext === 'jpg' || ext === 'jpeg') return 'jpg';
  if (ext === 'png') return 'png';
  if (ext === 'webp') return 'webp';
  return null;
}

export function outputName(originalName: string, format: ImageOutputFormat, suffix: string): string {
  const base = originalName.replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '') || 'image';
  return `${base}${suffix}.${format}`;
}

/** Dimensions after scaling by a percentage (1-400). Never below 1px. */
export function percentDimensions(width: number, height: number, percent: number): { width: number; height: number } {
  const scale = Math.min(4, Math.max(0.01, percent / 100));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Dimensions for explicit width/height inputs. With the aspect lock on, a
 * single given side drives the other; both sides given means exact size
 * (the image is stretched, which the UI warns about).
 */
export function explicitDimensions(
  width: number,
  height: number,
  targetWidth: number | null,
  targetHeight: number | null,
  lockAspect: boolean,
): { width: number; height: number } {
  const clamp = (v: number) => Math.min(IMAGE_MAX_DIMENSION, Math.max(1, Math.round(v)));
  if (lockAspect) {
    if (targetWidth && targetHeight) {
      // Fit inside the box, keep the shape.
      const scale = Math.min(targetWidth / width, targetHeight / height);
      return { width: clamp(width * scale), height: clamp(height * scale) };
    }
    if (targetWidth) return { width: clamp(targetWidth), height: clamp((height * targetWidth) / width) };
    if (targetHeight) return { width: clamp((width * targetHeight) / height), height: clamp(targetHeight) };
    return { width, height };
  }
  return {
    width: targetWidth ? clamp(targetWidth) : width,
    height: targetHeight ? clamp(targetHeight) : height,
  };
}

/** Fit inside a preset box (e.g. 1080x1080) without cropping or stretching. */
export function fitDimensions(width: number, height: number, boxWidth: number, boxHeight: number): { width: number; height: number } {
  const scale = Math.min(boxWidth / width, boxHeight / height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export interface EncodeAttempt { size: number; quality: number; scale: number }

/**
 * Find encoder settings that get an image at or under a target byte size.
 * `encode(quality, scale)` must return the encoded byte size. Quality is
 * searched first; only if the lowest quality is still too big do we shrink
 * the dimensions in steps. Returns the best attempt found — `met` says
 * honestly whether the target was reached.
 */
export async function searchTargetSize(
  encode: (quality: number, scale: number) => Promise<number>,
  targetBytes: number,
): Promise<EncodeAttempt & { met: boolean }> {
  let best: EncodeAttempt | null = null;
  const consider = (attempt: EncodeAttempt) => {
    if (!best || attempt.size < best.size) best = attempt;
    return attempt;
  };

  for (const scale of [1, 0.85, 0.7, 0.55, 0.4, 0.3, 0.2]) {
    // Highest quality first: if even that fits, we are done with no loss
    // beyond re-encoding.
    const top = consider({ size: await encode(0.92, scale), quality: 0.92, scale });
    if (top.size <= targetBytes) return { ...top, met: true };
    const low = consider({ size: await encode(0.3, scale), quality: 0.3, scale });
    if (low.size > targetBytes) continue; // need smaller dimensions
    // Binary-search the best quality that still fits at this scale.
    let lo = 0.3;
    let hi = 0.92;
    let fitting: EncodeAttempt = low;
    for (let i = 0; i < 6; i++) {
      const mid = (lo + hi) / 2;
      const attempt = consider({ size: await encode(mid, scale), quality: mid, scale });
      if (attempt.size <= targetBytes) {
        fitting = attempt;
        lo = mid;
      } else {
        hi = mid;
      }
    }
    return { ...fitting, met: true };
  }
  // best is always set: the loop encodes at least once.
  return { ...(best as unknown as EncodeAttempt), met: false };
}

export function validateImageFile(file: { name: string; size: number; type: string }): string | null {
  if (file.size === 0) return `${file.name}: the file is empty.`;
  if (file.size > IMAGE_MAX_FILE_BYTES) {
    return `${file.name}: ${(file.size / 1024 / 1024).toFixed(1)} MB is over the 25 MB limit. The limit exists because processing happens in your browser's memory, not on a server.`;
  }
  const okType = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || formatFromName(file.name) !== null;
  if (!okType) return `${file.name}: only JPG, PNG and WebP images are supported here.`;
  return null;
}

async function decode(file: File): Promise<ImageBitmap> {
  let bitmap: ImageBitmap;
  try {
    // `from-image` applies EXIF orientation so phone photos are not sideways.
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    bitmap = await createImageBitmap(file);
  }
  if (bitmap.width > IMAGE_MAX_DIMENSION || bitmap.height > IMAGE_MAX_DIMENSION ||
      bitmap.width * bitmap.height > IMAGE_MAX_PIXELS) {
    bitmap.close();
    throw new Error(`${file.name}: this image is too large for browser processing (over ${IMAGE_MAX_DIMENSION}px on a side or 60 megapixels). Resize it in smaller steps or use a desktop editor.`);
  }
  return bitmap;
}

function encodeCanvas(
  bitmap: ImageBitmap,
  width: number,
  height: number,
  format: ImageOutputFormat,
  quality: number,
  background: string,
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.reject(new Error('Canvas is not available in this browser.'));
  if (format === 'jpg') {
    // JPG has no transparency: flatten onto the chosen background instead of
    // letting transparent pixels turn black.
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, width, height);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      blob => {
        if (!blob) return reject(new Error('This browser could not encode the image. Try a different output format.'));
        if (blob.type !== IMAGE_FORMAT_MIME[format]) {
          return reject(new Error(`This browser cannot write ${format.toUpperCase()} files. Choose JPG or PNG instead.`));
        }
        resolve(blob);
      },
      IMAGE_FORMAT_MIME[format],
      format === 'png' ? undefined : quality,
    );
  });
}

export interface ProcessOptions {
  format: ImageOutputFormat;
  quality: number; // 0.1 - 1, ignored for PNG
  width: number;
  height: number;
  background?: string;
  suffix: string;
}

/** Re-encode one image at the given size/format. File never leaves the device. */
export async function processImage(file: File, options: ProcessOptions): Promise<ImageJobResult> {
  const problem = validateImageFile(file);
  if (problem) throw new Error(problem);
  const bitmap = await decode(file);
  try {
    const blob = await encodeCanvas(
      bitmap, options.width, options.height, options.format, options.quality, options.background || '#ffffff',
    );
    return {
      name: outputName(file.name, options.format, options.suffix),
      blob,
      width: options.width,
      height: options.height,
      format: options.format,
      originalSize: file.size,
      originalWidth: bitmap.width,
      originalHeight: bitmap.height,
    };
  } finally {
    bitmap.close();
  }
}

/**
 * Compress one image toward a target byte size (e.g. under 100 KB for a
 * form upload). Quality is lowered first, dimensions only if needed.
 * PNG cannot shrink by quality, so a target-size job re-encodes as JPG
 * unless the caller forces WebP.
 */
export async function compressToTarget(
  file: File,
  targetBytes: number,
  format: 'jpg' | 'webp',
  background = '#ffffff',
): Promise<ImageJobResult> {
  const problem = validateImageFile(file);
  if (problem) throw new Error(problem);
  const bitmap = await decode(file);
  try {
    const cache = new Map<string, Blob>();
    const encode = async (quality: number, scale: number): Promise<number> => {
      const key = `${quality.toFixed(3)}:${scale}`;
      if (!cache.has(key)) {
        const w = Math.max(1, Math.round(bitmap.width * scale));
        const h = Math.max(1, Math.round(bitmap.height * scale));
        cache.set(key, await encodeCanvas(bitmap, w, h, format, quality, background));
      }
      return cache.get(key)!.size;
    };
    const found = await searchTargetSize(encode, targetBytes);
    const width = Math.max(1, Math.round(bitmap.width * found.scale));
    const height = Math.max(1, Math.round(bitmap.height * found.scale));
    const blob = cache.get(`${found.quality.toFixed(3)}:${found.scale}`)!;
    return {
      name: outputName(file.name, format, '-compressed'),
      blob,
      width,
      height,
      format,
      originalSize: file.size,
      originalWidth: bitmap.width,
      originalHeight: bitmap.height,
      targetMissed: !found.met,
    };
  } finally {
    bitmap.close();
  }
}

/** Read an image's real pixel dimensions without uploading it anywhere. */
export async function readImageInfo(file: File): Promise<{ width: number; height: number }> {
  const problem = validateImageFile(file);
  if (problem) throw new Error(problem);
  const bitmap = await decode(file);
  const info = { width: bitmap.width, height: bitmap.height };
  bitmap.close();
  return info;
}
