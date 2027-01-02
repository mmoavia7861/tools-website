/**
 * Phase 2 video tools (plan 5.1, 5.2): pure validation, time handling and
 * FFmpeg argument builders. The actual FFmpeg.wasm run lives in
 * ffmpegRunner.ts and is lazy-loaded only when the user starts a job.
 */

export const VIDEO_MAX_BYTES = 200 * 1024 * 1024;
export const GIF_MAX_CLIP_SECONDS = 15;
export const VIDEO_ACCEPT = 'video/mp4,video/webm,video/quicktime,video/x-matroska,video/x-m4v,video/x-msvideo,.mp4,.webm,.mov,.mkv,.m4v,.avi';

const VIDEO_EXT = /\.(mp4|webm|mov|mkv|m4v|avi)$/i;

export function validatePhase2Video(file: { name: string; size: number; type: string }): string | null {
  if (!file || file.size <= 0) return 'That file is empty (0 bytes). Please choose a real video file.';
  if (file.size > VIDEO_MAX_BYTES) {
    return `That video is ${(file.size / (1024 * 1024)).toFixed(0)} MB. These in-browser video tools accept up to 200 MB because processing runs in your device memory. Trim or compress the video first, then try again.`;
  }
  if (!file.type.startsWith('video/') && !VIDEO_EXT.test(file.name)) {
    return 'Please select a valid video file (MP4, WebM, MOV, MKV, M4V or AVI).';
  }
  return null;
}

/** Extension FFmpeg should use for the input inside its virtual file system. */
export function inputExtension(name: string): string {
  const match = name.toLowerCase().match(/\.(mp4|webm|mov|mkv|m4v|avi)$/);
  return match ? match[1] : 'mp4';
}

const baseName = (name: string) =>
  name.replace(/\.[^.]+$/, '').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'video';

export const mp3Name = (name: string) => `${baseName(name)}.mp3`;
export const trimmedName = (name: string) => `${baseName(name)}-trimmed.mp4`;
export const resizedName = (name: string) => `${baseName(name)}-resized.mp4`;
export const gifName = (name: string) => `${baseName(name)}.gif`;

/** Seconds -> "1:23" or "1:02:03" for display. */
export function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** Parse "90", "1:30" or "1:02:03.5" into seconds; NaN when invalid. */
export function parseClock(value: string): number {
  const raw = value.trim();
  if (!raw) return NaN;
  if (/^\d+(\.\d+)?$/.test(raw)) return Number(raw);
  const parts = raw.split(':');
  if (parts.length < 2 || parts.length > 3) return NaN;
  let total = 0;
  for (const [index, part] of parts.entries()) {
    const last = index === parts.length - 1;
    if (!(last ? /^\d+(\.\d+)?$/ : /^\d+$/).test(part)) return NaN;
    const n = Number(part);
    if (index > 0 && n >= 60) return NaN;
    total = total * 60 + n;
  }
  return total;
}

export interface ClipRange { start: number; end: number; duration: number }

/** Validate a clip range against the real video duration. */
export function checkClipRange(
  start: number, end: number, duration: number, maxClip = Infinity,
): { range: ClipRange } | { error: string } {
  if (!Number.isFinite(start) || !Number.isFinite(end)) {
    return { error: 'Enter start and end times like 0:05 and 0:20, or plain seconds.' };
  }
  if (start < 0) return { error: 'The start time cannot be before 0:00.' };
  if (end <= start) return { error: 'The end time must be after the start time.' };
  if (Number.isFinite(duration) && duration > 0 && end > duration + 0.05) {
    return { error: `The end time is past the end of this video (${formatClock(duration)}).` };
  }
  if (end - start > maxClip) {
    return { error: `GIF clips can be up to ${maxClip} seconds so the file stays shareable. This clip is ${(end - start).toFixed(1)} seconds — shorten it, or trim a longer piece first with Trim Video.` };
  }
  return { range: { start, end, duration: end - start } };
}

export type Mp3Bitrate = 128 | 192 | 320;

export function mp3Args(input: string, output: string, bitrate: Mp3Bitrate): string[] {
  return ['-i', input, '-vn', '-codec:a', 'libmp3lame', '-b:a', `${bitrate}k`, output];
}

export function trimArgs(
  input: string, output: string, range: ClipRange, mode: 'fast' | 'accurate',
): string[] {
  if (mode === 'fast') {
    // Stream copy: no re-encode, cuts at the nearest keyframe.
    return ['-ss', range.start.toFixed(3), '-i', input, '-t', range.duration.toFixed(3),
      '-c', 'copy', '-movflags', '+faststart', output];
  }
  return ['-ss', range.start.toFixed(3), '-i', input, '-t', range.duration.toFixed(3),
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20',
    '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', output];
}

export type ResizePreset = '1080p' | '720p' | '480p' | '360p' | '9:16' | '1:1' | 'custom';

export const RESIZE_PRESETS: { value: ResizePreset; label: string; detail: string }[] = [
  { value: '1080p', label: '1080p', detail: 'Long side 1920 px' },
  { value: '720p', label: '720p', detail: 'Long side 1280 px' },
  { value: '480p', label: '480p', detail: 'Long side 854 px' },
  { value: '360p', label: '360p', detail: 'Long side 640 px' },
  { value: '9:16', label: '9:16 vertical', detail: 'Centre crop 720x1280' },
  { value: '1:1', label: '1:1 square', detail: 'Centre crop 720x720' },
  { value: 'custom', label: 'Custom size', detail: 'Your width and height' },
];

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

/** Output dimensions a preset/custom choice will produce (even pixels). */
export function resizeDimensions(
  preset: ResizePreset, sourceWidth: number, sourceHeight: number,
  customWidth = 0, customHeight = 0, aspectLock = true,
): { width: number; height: number } | { error: string } {
  if (preset === '9:16') return { width: 720, height: 1280 };
  if (preset === '1:1') return { width: 720, height: 720 };
  if (preset === 'custom') {
    if (!Number.isFinite(customWidth) || customWidth < 16 || customWidth > 7680) {
      return { error: 'Enter a custom width between 16 and 7680 pixels.' };
    }
    if (aspectLock) {
      if (!(sourceWidth > 0 && sourceHeight > 0)) {
        return { error: 'This video size could not be read, so turn the aspect lock off and type both sides.' };
      }
      return { width: even(customWidth), height: even(customWidth * sourceHeight / sourceWidth) };
    }
    if (!Number.isFinite(customHeight) || customHeight < 16 || customHeight > 7680) {
      return { error: 'Enter a custom height between 16 and 7680 pixels.' };
    }
    return { width: even(customWidth), height: even(customHeight) };
  }
  const longSide = { '1080p': 1920, '720p': 1280, '480p': 854, '360p': 640 }[preset];
  if (!(sourceWidth > 0 && sourceHeight > 0)) {
    // Unknown source size: scale filter still works; report the long side.
    return { width: longSide, height: even(longSide * 9 / 16) };
  }
  const scale = longSide / Math.max(sourceWidth, sourceHeight);
  return { width: even(sourceWidth * scale), height: even(sourceHeight * scale) };
}

export function resizeArgs(
  input: string, output: string, preset: ResizePreset,
  dims: { width: number; height: number },
): string[] {
  const filter = preset === '9:16' || preset === '1:1'
    ? `crop='min(iw,ih*${dims.width}/${dims.height})':'min(ih,iw*${dims.height}/${dims.width})',scale=${dims.width}:${dims.height}`
    : `scale=${dims.width}:${dims.height}`;
  return ['-i', input, '-vf', filter,
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20',
    '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', output];
}

export type GifWidth = 320 | 480 | 640;
export type GifFps = 10 | 15 | 24;

/** Rough GIF size estimate so users pick shareable settings (plan 5.2). */
export function estimateGifBytes(clipSeconds: number, width: GifWidth, fps: GifFps): number {
  // ~0.11 bytes per pixel-frame after palette compression for typical video.
  const height = width * 9 / 16;
  return Math.round(clipSeconds * fps * width * height * 0.11);
}

export function gifArgs(
  input: string, output: string, range: ClipRange, width: GifWidth, fps: GifFps,
): string[] {
  return ['-ss', range.start.toFixed(3), '-t', range.duration.toFixed(3), '-i', input,
    '-vf', `fps=${fps},scale=${width}:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse`,
    '-loop', '0', output];
}

/** Detect the classic FFmpeg failures and word them honestly. */
export function friendlyFfmpegError(logTail: string, fallback: string): string {
  const log = logTail.toLowerCase();
  if (/matches no streams|does not contain any stream|stream map.*matches no|output file #0 does not contain/.test(log)) {
    return 'This video has no audio track to extract, so there is nothing to save as MP3. Check the original video plays with sound first.';
  }
  if (/invalid data found|moov atom not found|error opening input|invalid argument/.test(log)) {
    return 'This file could not be read as a video. It may be damaged, or use a codec the browser converter cannot open. Try an MP4 copy of the video.';
  }
  if (/out of memory|cannot allocate|memory/.test(log)) {
    return 'Your device ran out of memory during conversion. Try a shorter or smaller video, close other tabs, or use a computer for this file.';
  }
  return fallback;
}
