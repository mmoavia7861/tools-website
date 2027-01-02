/**
 * Image to Text (OCR) for a single image (plan 5.4): Tesseract.js in
 * the browser, same self-hosted engine and language data as OCR PDF.
 * English loads first; Urdu data downloads only when chosen.
 */

export const IMAGE_OCR_MAX_BYTES = 25 * 1024 * 1024;
export type ImageOcrLanguage = 'eng' | 'urd' | 'eng+urd';

export interface ImageOcrProgress { stage: string; percent: number }
export interface ImageOcrResult { text: string; confidence: number; lowConfidence: boolean }

export function validateOcrImage(file: { name: string; size: number; type: string }): string | null {
  if (!file || file.size <= 0) return 'That file is empty (0 bytes). Please choose a real image.';
  if (file.size > IMAGE_OCR_MAX_BYTES) {
    return `That image is ${(file.size / (1024 * 1024)).toFixed(0)} MB. Image to Text accepts up to 25 MB — compress the image first, then try again.`;
  }
  if (!/^image\/(jpeg|png|webp|bmp|gif)$/.test(file.type) && !/\.(jpe?g|png|webp|bmp|gif)$/i.test(file.name)) {
    return 'Please choose an image file (JPG, PNG, WebP, BMP or GIF). For a PDF, use the OCR PDF tool instead.';
  }
  return null;
}

export const imageOcrTxtName = (name: string) =>
  `${name.replace(/\.[^.]+$/, '').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'image'}-text.txt`;

/** Confidence below this earns the honest "check the words" warning. */
export const LOW_CONFIDENCE = 70;
export const isLowConfidence = (confidence: number) => confidence < LOW_CONFIDENCE;

/**
 * Grayscale + contrast stretch on raw pixels (the optional preprocessing
 * toggle). Pure so it can be unit-tested without a canvas.
 */
export function enhancePixels(data: Uint8ClampedArray): Uint8ClampedArray {
  const out = new Uint8ClampedArray(data.length);
  for (let i = 0; i < data.length; i += 4) {
    const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    // Contrast stretch around mid-grey, clamped.
    const boosted = Math.max(0, Math.min(255, (gray - 128) * 1.45 + 128));
    out[i] = boosted;
    out[i + 1] = boosted;
    out[i + 2] = boosted;
    out[i + 3] = data[i + 3];
  }
  return out;
}

function ocrAssetBase(): string {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
  return `${window.location.origin}${base}assets/ocr/`;
}

async function loadBitmap(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === 'function') {
    try { return await createImageBitmap(file); } catch { /* fall through */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('This image could not be opened. It may be damaged or in a format the browser cannot display.'));
      img.src = url;
    });
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
}

export interface ImageOcrHandle { promise: Promise<ImageOcrResult>; cancel: () => void }

export function ocrImageFile(
  file: File,
  language: ImageOcrLanguage,
  enhance: boolean,
  onProgress?: (p: ImageOcrProgress) => void,
): ImageOcrHandle {
  let cancelled = false;
  let worker: { terminate: () => Promise<unknown> } | null = null;
  const cancel = () => {
    cancelled = true;
    if (worker) void worker.terminate().catch(() => undefined);
  };

  const promise = (async (): Promise<ImageOcrResult> => {
    const invalid = validateOcrImage(file);
    if (invalid) throw new Error(invalid);
    onProgress?.({ stage: 'Preparing the image…', percent: 3 });
    const bitmap = await loadBitmap(file);
    const width = 'width' in bitmap ? bitmap.width : 0;
    const height = 'height' in bitmap ? bitmap.height : 0;
    if (!width || !height) throw new Error('This image could not be opened. It may be damaged.');
    if (width * height > 60_000_000) {
      throw new Error('This image is very large in pixels. Resize it smaller first, then run OCR — text stays readable at a smaller size.');
    }
    // Upscale small screenshots a little: Tesseract reads ~300 DPI best.
    const scale = Math.min(2, Math.max(1, 1600 / Math.max(width, 1)));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Your browser could not create an image canvas for OCR.');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap as CanvasImageSource, 0, 0, canvas.width, canvas.height);
    if (enhance) {
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      imageData.data.set(enhancePixels(imageData.data));
      ctx.putImageData(imageData, 0, 0);
    }
    if (cancelled) throw new Error('OCR cancelled.');

    onProgress?.({
      stage: language === 'eng'
        ? 'Loading OCR engine (first use downloads about 6 MB, then it is cached)…'
        : 'Loading OCR engine and Urdu language data (first use only, then cached)…',
      percent: 6,
    });
    const Tesseract = await import('tesseract.js');
    const assets = ocrAssetBase();
    let created;
    try {
      created = await Tesseract.createWorker(language, Tesseract.OEM.LSTM_ONLY, {
        workerPath: `${assets}worker.min.js`,
        corePath: assets.replace(/\/$/, ''),
        langPath: `${assets}lang`,
        workerBlobURL: false,
        logger: (m: { status: string; progress: number }) => {
          if (cancelled) return;
          if (m.status === 'recognizing text') {
            onProgress?.({ stage: 'Reading the text in your image…', percent: Math.min(97, 10 + Math.round(m.progress * 87)) });
          } else if (m.status.includes('loading') || m.status.includes('initializing')) {
            onProgress?.({ stage: 'Loading OCR engine and language data…', percent: 8 });
          }
        },
      });
    } catch {
      throw new Error('The OCR engine could not be loaded. Check your connection, then press Extract text again to retry — your image has not been uploaded anywhere.');
    }
    worker = created as unknown as { terminate: () => Promise<unknown> };
    try {
      if (cancelled) throw new Error('OCR cancelled.');
      const { data } = await created.recognize(canvas);
      if (cancelled) throw new Error('OCR cancelled.');
      const text = (data.text || '').trim();
      if (!text) {
        throw new Error('No readable text was found in this image. OCR works best on clear, straight, high-contrast text — try a sharper image, the contrast boost, or check the language matches the writing. Handwriting is not recognised.');
      }
      const confidence = typeof data.confidence === 'number' ? data.confidence : 0;
      onProgress?.({ stage: 'Done', percent: 100 });
      return { text: text + '\n', confidence, lowConfidence: isLowConfidence(confidence) };
    } finally {
      await created.terminate().catch(() => undefined);
      worker = null;
    }
  })();

  return { promise, cancel };
}
