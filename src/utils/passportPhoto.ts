/**
 * Passport Photo Maker (plan 5.3): verified size presets, crop maths,
 * 300 DPI JPEG tagging and 4x6 inch print-sheet layout. Canvas work is
 * in the view; everything testable lives here.
 */

export const PASSPORT_MAX_BYTES = 25 * 1024 * 1024;
export const PRINT_SHEET = { widthIn: 4, heightIn: 6, dpi: 300, widthPx: 1200, heightPx: 1800 };

export interface PassportPreset {
  id: string;
  label: string;
  /** Physical print size; for the online preset this is the 35x45 frame. */
  widthMm: number;
  heightMm: number;
  /** Exact output pixels of the single-photo download. */
  widthPx: number;
  heightPx: number;
  detail: string;
}

/**
 * Dimensions checked 2027-01-02 against published requirements:
 * Pakistan passport/CNIC 35x45 mm (413x531 px at 300 DPI), DGIP online
 * upload exactly 350x467 px, US visa and India passport 2x2 inch
 * (51x51 mm, 600x600 px at 300 DPI), UK/EU 35x45 mm.
 */
export const PASSPORT_PRESETS: PassportPreset[] = [
  { id: 'pk-35x45', label: 'Pakistan Passport / CNIC — 35x45 mm', widthMm: 35, heightMm: 45, widthPx: 413, heightPx: 531, detail: '35x45 mm print, 413x531 px at 300 DPI, plain white background' },
  { id: 'pk-online', label: 'Pakistan Online Upload — 350x467 px', widthMm: 35, heightMm: 45, widthPx: 350, heightPx: 467, detail: 'Exactly 350x467 px JPEG for the DGIP online portal' },
  { id: 'us-2x2', label: 'US Visa / Passport — 2x2 inch', widthMm: 50.8, heightMm: 50.8, widthPx: 600, heightPx: 600, detail: '2x2 inch (51x51 mm), 600x600 px at 300 DPI' },
  { id: 'uk-eu', label: 'UK / EU — 35x45 mm', widthMm: 35, heightMm: 45, widthPx: 413, heightPx: 531, detail: '35x45 mm, 413x531 px at 300 DPI, light grey or cream background' },
  { id: 'india-2x2', label: 'India Passport — 2x2 inch', widthMm: 50.8, heightMm: 50.8, widthPx: 600, heightPx: 600, detail: '2x2 inch (51x51 mm), 600x600 px at 300 DPI, white background' },
];

export const PASSPORT_BACKGROUNDS = [
  { id: 'white', label: 'White', value: '#ffffff' },
  { id: 'blue', label: 'Light blue', value: '#dbeafe' },
  { id: 'grey', label: 'Light grey', value: '#e5e7eb' },
] as const;

export function validatePassportPhoto(file: { name: string; size: number; type: string }): string | null {
  if (!file || file.size <= 0) return 'That file is empty (0 bytes). Please choose a real photo.';
  if (file.size > PASSPORT_MAX_BYTES) {
    return `That photo is ${(file.size / (1024 * 1024)).toFixed(0)} MB. Passport Photo Maker accepts up to 25 MB — compress the photo first, then try again.`;
  }
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) && !/\.(jpe?g|png|webp)$/i.test(file.name)) {
    return 'Please choose a JPG, PNG or WebP photo. For an iPhone HEIC photo, convert it first with the HEIC to JPG tool.';
  }
  return null;
}

export interface CropTransform { scale: number; offsetX: number; offsetY: number }

/**
 * Source rectangle for drawing the photo into the preset frame.
 * `zoom` 1 = photo just covers the frame; offsets are fractions of the
 * frame (-0.5..0.5) the user dragged. The rectangle is clamped inside
 * the photo so no empty edge can appear.
 */
export function cropRect(
  photoWidth: number, photoHeight: number,
  frameWidth: number, frameHeight: number,
  zoom: number, offsetX: number, offsetY: number,
): { sx: number; sy: number; sw: number; sh: number } {
  const frameAspect = frameWidth / frameHeight;
  const photoAspect = photoWidth / photoHeight;
  let sw = photoAspect > frameAspect ? photoHeight * frameAspect : photoWidth;
  let sh = photoAspect > frameAspect ? photoHeight : photoWidth / frameAspect;
  const z = Math.max(1, Math.min(4, zoom));
  sw /= z;
  sh /= z;
  const cx = photoWidth / 2 - offsetX * sw;
  const cy = photoHeight / 2 - offsetY * sh;
  const sx = Math.max(0, Math.min(photoWidth - sw, cx - sw / 2));
  const sy = Math.max(0, Math.min(photoHeight - sh, cy - sh / 2));
  return { sx, sy, sw, sh };
}

/** Copies of this preset that fit a 4x6 sheet at true physical size. */
export function printSheetCapacity(preset: PassportPreset): number {
  const cols = Math.floor((PRINT_SHEET.widthIn * 25.4) / preset.widthMm + 1e-6);
  const rows = Math.floor((PRINT_SHEET.heightIn * 25.4) / preset.heightMm + 1e-6);
  return Math.max(0, cols * rows);
}

export interface SheetSlot { x: number; y: number; width: number; height: number }

/**
 * Slot positions (pixels on the 1200x1800 sheet) for `copies` photos at
 * true size, centred as a grid. Returns null when that many copies
 * cannot fit at true size — the UI then only offers counts that fit.
 */
export function printSheetLayout(preset: PassportPreset, copies: number): SheetSlot[] | null {
  const copyW = Math.round((preset.widthMm / 25.4) * PRINT_SHEET.dpi);
  const copyH = Math.round((preset.heightMm / 25.4) * PRINT_SHEET.dpi);
  const maxCols = Math.floor(PRINT_SHEET.widthPx / copyW);
  const maxRows = Math.floor(PRINT_SHEET.heightPx / copyH);
  if (copies < 1 || copies > maxCols * maxRows) return null;
  const cols = Math.min(maxCols, copies);
  const rows = Math.ceil(copies / cols);
  const gapX = Math.floor((PRINT_SHEET.widthPx - cols * copyW) / (cols + 1));
  const gapY = Math.floor((PRINT_SHEET.heightPx - rows * copyH) / (rows + 1));
  const slots: SheetSlot[] = [];
  for (let i = 0; i < copies; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    slots.push({
      x: gapX + col * (copyW + gapX),
      y: gapY + row * (copyH + gapY),
      width: copyW,
      height: copyH,
    });
  }
  return slots;
}

/** Copy counts the UI may offer for a preset (subset of 4/6/8 that fits). */
export function offeredCopyCounts(preset: PassportPreset): number[] {
  const capacity = printSheetCapacity(preset);
  const counts = [4, 6, 8].filter(n => n <= capacity);
  return counts.length ? counts : [capacity].filter(n => n > 0);
}

/**
 * Write a JFIF APP0 density of `dpi` into JPEG bytes so printers and
 * photo shops read the file at true physical size. Inserts the segment
 * after SOI when the encoder did not write one.
 */
export function setJpegDpi(input: Uint8Array, dpi = 300): Uint8Array {
  if (input.length < 4 || input[0] !== 0xff || input[1] !== 0xd8) return input;
  const density = Math.max(1, Math.min(65535, Math.round(dpi)));
  // Existing APP0 JFIF segment right after SOI?
  if (input[2] === 0xff && input[3] === 0xe0 && input.length >= 18 &&
      input[6] === 0x4a && input[7] === 0x46 && input[8] === 0x49 && input[9] === 0x46) {
    const out = input.slice();
    out[13] = 1; // density unit: dots per inch
    out[14] = (density >> 8) & 0xff;
    out[15] = density & 0xff;
    out[16] = (density >> 8) & 0xff;
    out[17] = density & 0xff;
    return out;
  }
  const app0 = new Uint8Array([
    0xff, 0xe0, 0x00, 0x10, // APP0, length 16
    0x4a, 0x46, 0x49, 0x46, 0x00, // "JFIF\0"
    0x01, 0x01, // version 1.1
    0x01, // density unit: dpi
    (density >> 8) & 0xff, density & 0xff,
    (density >> 8) & 0xff, density & 0xff,
    0x00, 0x00, // no thumbnail
  ]);
  const out = new Uint8Array(input.length + app0.length);
  out.set(input.subarray(0, 2), 0);
  out.set(app0, 2);
  out.set(input.subarray(2), 2 + app0.length);
  return out;
}

export const passportSingleName = (preset: PassportPreset) =>
  `passport-photo-${preset.widthPx}x${preset.heightPx}.jpg`;
export const passportSheetName = (preset: PassportPreset, copies: number) =>
  `passport-photo-print-sheet-4x6-${copies}-copies.jpg`;
