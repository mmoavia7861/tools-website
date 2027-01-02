/**
 * Phase 4 shared pure helpers (plan 7.3-7.7): limits, tiling, SRT,
 * translation chunking and mask maths. Kept free of DOM/model code so
 * every rule the pages promise is unit-tested.
 */
export const MAGIC_ERASER_DAILY_LIMIT = 3;
export const MAGIC_ERASER_MAX_BYTES = 5 * 1024 * 1024;
export const MAGIC_ERASER_MAX_PIXELS = 2048;
export const UPSCALER_MAX_BYTES = 10 * 1024 * 1024;
export const UPSCALER_MAX_PIXELS = 2048;
export const UPSCALER_MAX_OUTPUT_PIXELS = 16_000_000;
export const UPSCALER_MODEL_URL =
  'https://huggingface.co/skillsafe-ai/realesr-general-x4v3/resolve/main/model.onnx';
export const AI_TEXT_MAX_CHARS = 2000;
export const AI_TEXT_DAILY_LIMIT = 10;
export const TRANSCRIBE_MAX_BYTES = 25 * 1024 * 1024;
export const TRANSCRIBE_MAX_SECONDS = 30 * 60;
export const TRANSCRIBE_MODEL = 'Xenova/whisper-tiny';
export const TRANSLATE_PDF_DAILY_LIMIT = 2;
export const TRANSLATE_PDF_MAX_PAGES = 10;
export const TRANSLATE_PDF_MAX_CHARS = 20000;

export function validateImageFile(
  file: { size: number; type: string }, maxBytes: number,
): string | null {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
    return 'Please choose a JPG, PNG or WebP photo.';
  }
  if (file.size > maxBytes) {
    return `That photo is over the free limit of ${Math.round(maxBytes / 1024 / 1024)} MB. Compress it first, then try again.`;
  }
  if (file.size === 0) return 'That file is empty. Please choose another photo.';
  return null;
}

/** Fit w x h inside maxSide, preserving aspect; never enlarges. */
export function fitWithin(w: number, h: number, maxSide: number): { w: number; h: number } {
  const scale = Math.min(1, maxSide / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) };
}

/** Output size for a 2x/4x upscale, or a plain refusal reason. */
export function upscalePlan(
  w: number, h: number, scale: 2 | 4,
): { outW: number; outH: number } | { error: string } {
  if (w < 8 || h < 8) return { error: 'That image is too small to upscale. Please choose a larger photo.' };
  if (Math.max(w, h) > UPSCALER_MAX_PIXELS) {
    return { error: `That photo is over the free limit of ${UPSCALER_MAX_PIXELS} pixels on the longest side. Resize it first, then upscale.` };
  }
  const outW = w * scale;
  const outH = h * scale;
  if (outW * outH > UPSCALER_MAX_OUTPUT_PIXELS) {
    return {
      error: scale === 4
        ? 'A 4x result from this photo would be too large for browser memory. Choose 2x, or resize the photo smaller first.'
        : 'That result would be too large for browser memory. Resize the photo smaller first, then upscale.',
    };
  }
  return { outW, outH };
}

export interface Tile { x: number; y: number; w: number; h: number; }
/**
 * Overlapping tiles covering w x h. Each tile is at most tileSize, and
 * neighbouring tiles share `overlap` pixels so the model sees context
 * across seams; the caller pastes only each tile's non-overlap core.
 */
export function planTiles(w: number, h: number, tileSize = 256, overlap = 16): Tile[] {
  const step = tileSize - overlap;
  const starts = (length: number): number[] => {
    if (length <= tileSize) return [0];
    const out: number[] = [];
    for (let s = 0; s + tileSize < length; s += step) out.push(s);
    const last = length - tileSize;
    if (out[out.length - 1] !== last) out.push(last);
    return out;
  };
  const tiles: Tile[] = [];
  for (const y of starts(h)) {
    for (const x of starts(w)) {
      tiles.push({ x, y, w: Math.min(tileSize, w - x), h: Math.min(tileSize, h - y) });
    }
  }
  return tiles;
}

/** Fraction of mask pixels painted (alpha > 0), 0..1. */
export function maskCoverage(alpha: Uint8ClampedArray | number[]): number {
  if (!alpha.length) return 0;
  let painted = 0;
  for (let i = 0; i < alpha.length; i++) if (alpha[i] > 0) painted++;
  return painted / alpha.length;
}

export function maskProblem(coverage: number): string | null {
  if (coverage <= 0) return 'Brush over the object you want to remove first.';
  if (coverage > 0.6) {
    return 'That covers most of the photo — the AI has too little background left to copy from. Erase a smaller area at a time.';
  }
  return null;
}

export interface TranscriptChunk { timestamp: [number, number | null]; text: string; }

export function formatSrtTime(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  const total = Math.floor(safe) + (ms === 1000 ? 1 : 0);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms === 1000 ? 0 : ms, 3)}`;
}

/** SRT subtitles from Whisper chunks; empty chunks dropped, ends fixed. */
export function chunksToSrt(chunks: TranscriptChunk[], durationSeconds = 0): string {
  const clean = chunks
    .map(c => ({ start: c.timestamp?.[0] ?? 0, end: c.timestamp?.[1] ?? null, text: (c.text || '').trim() }))
    .filter(c => c.text);
  return clean.map((c, i) => {
    const next = clean[i + 1]?.start;
    let end = c.end ?? next ?? (durationSeconds > c.start ? durationSeconds : c.start + 2);
    if (end <= c.start) end = c.start + 1;
    return `${i + 1}\n${formatSrtTime(c.start)} --> ${formatSrtTime(end)}\n${c.text}\n`;
  }).join('\n');
}

export function validateAudioFile(
  file: { size: number; type: string; name: string },
): string | null {
  const okType = /^(audio|video)\//.test(file.type)
    || /\.(mp3|wav|m4a|aac|ogg|opus|flac|mp4|webm|mov|mkv)$/i.test(file.name);
  if (!okType) return 'Please choose an audio or video file (MP3, WAV, M4A, MP4, WebM…).';
  if (file.size > TRANSCRIBE_MAX_BYTES) {
    return 'That file is over the free limit of 25 MB. Trim it or extract the audio first, then try again.';
  }
  if (file.size === 0) return 'That file is empty. Please choose another file.';
  return null;
}

/**
 * Split document text into translation sections on paragraph/sentence
 * boundaries, each at most maxChars, preserving page markers.
 */
export function chunkForTranslation(text: string, maxChars = 4000): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.length <= maxChars) return [trimmed];
  const chunks: string[] = [];
  let rest = trimmed;
  while (rest.length > maxChars) {
    const window = rest.slice(0, maxChars);
    let cut = Math.max(
      window.lastIndexOf('\n\n'),
      window.lastIndexOf('. '),
      window.lastIndexOf('۔ '),
      window.lastIndexOf('\n'),
      window.lastIndexOf(' '),
    );
    if (cut < maxChars * 0.4) cut = maxChars;
    else cut += 1;
    chunks.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) chunks.push(rest);
  return chunks.filter(Boolean);
}

export const TRANSLATE_LANGUAGES = [
  { value: 'urdu', label: 'Urdu' },
  { value: 'english', label: 'English' },
  { value: 'arabic', label: 'Arabic' },
  { value: 'hindi', label: 'Hindi' },
  { value: 'spanish', label: 'Spanish' },
  { value: 'french', label: 'French' },
  { value: 'german', label: 'German' },
  { value: 'chinese', label: 'Chinese (Simplified)' },
] as const;
