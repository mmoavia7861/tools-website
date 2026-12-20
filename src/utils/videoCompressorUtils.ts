/**
 * Pure utility functions for video compression calculations,
 * bitrate estimation, aspect ratio preserving dimension scaling,
 * and duration formatting.
 */

export interface VideoDimensions {
  width: number;
  height: number;
}

export type CompressionPreset = 'discord' | 'whatsapp' | 'balanced' | 'extreme' | 'custom';

export interface PresetConfig {
  name: string;
  description: string;
  maxDimension: number; // e.g. 1280 (720p)
  targetBitrateKbps: number; // video bitrate in kbps
  frameRate: number; // fps
  audioBitrateKbps: number;
}

/**
 * Calculates aspect-ratio preserving dimensions with even pixel counts.
 * Encoders (H.264, VP8, VP9) require width and height to be divisible by 2.
 */
export function calculateTargetDimensions(
  originalWidth: number,
  originalHeight: number,
  maxDimension: number
): VideoDimensions {
  if (originalWidth <= 0 || originalHeight <= 0) {
    return { width: 1280, height: 720 };
  }

  const largest = Math.max(originalWidth, originalHeight);
  if (largest <= maxDimension) {
    // Keep original but ensure even numbers
    return {
      width: originalWidth - (originalWidth % 2),
      height: originalHeight - (originalHeight % 2)
    };
  }

  const scale = maxDimension / largest;
  let scaledW = Math.round(originalWidth * scale);
  let scaledH = Math.round(originalHeight * scale);

  // Ensure divisible by 2
  scaledW = scaledW - (scaledW % 2);
  scaledH = scaledH - (scaledH % 2);

  // Guarantee minimum of 2
  return {
    width: Math.max(2, scaledW),
    height: Math.max(2, scaledH)
  };
}

/**
 * Estimates the final file size in bytes based on duration and bitrate.
 * Total bits = (videoBitrateKbps + audioBitrateKbps) * 1000 * durationSeconds.
 * Bytes = bits / 8.
 */
export function estimateCompressedSize(
  durationSeconds: number,
  videoBitrateKbps: number,
  audioBitrateKbps = 128
): number {
  if (durationSeconds <= 0) return 0;
  const totalBitrateBps = (videoBitrateKbps + audioBitrateKbps) * 1000;
  const estimatedBytes = Math.round((totalBitrateBps * durationSeconds) / 8);
  // Add ~3% overhead for container metadata (MP4/WebM headers)
  return Math.round(estimatedBytes * 1.03);
}

/**
 * Calculates the required video bitrate (in kbps) to fit within a target file size.
 */
export function calculateBitrateForTargetSize(
  targetBytes: number,
  durationSeconds: number,
  audioBitrateKbps = 96
): number {
  if (durationSeconds <= 0 || targetBytes <= 0) return 800;
  // Available bits excluding container overhead (~3%)
  const availableBits = (targetBytes * 0.97 * 8);
  const totalBitrateKbps = (availableBits / durationSeconds) / 1000;
  const videoBitrateKbps = totalBitrateKbps - audioBitrateKbps;

  // Clamp between 200 kbps and 12,000 kbps
  return Math.max(200, Math.min(12000, Math.round(videoBitrateKbps)));
}

/**
 * Formats duration in seconds to "MM:SS" or "HH:MM:SS".
 */
export function formatVideoDuration(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '0:00';
  const totalSecs = Math.floor(seconds);
  const hrs = Math.floor(totalSecs / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);
  const secs = totalSecs % 60;

  const paddedSecs = secs.toString().padStart(2, '0');

  if (hrs > 0) {
    const paddedMins = mins.toString().padStart(2, '0');
    return `${hrs}:${paddedMins}:${paddedSecs}`;
  }

  return `${mins}:${paddedSecs}`;
}

/**
 * Returns preset settings based on user selection and original video details.
 */
export function getPresetConfig(
  preset: CompressionPreset,
  durationSeconds = 30
): PresetConfig {
  switch (preset) {
    case 'discord':
      // Target under 24MB (with margin for 25MB Discord limit)
      return {
        name: 'Discord / Email (Under 25 MB)',
        description: 'Optimized to fit within Discord and email attachment limits.',
        maxDimension: 1280,
        targetBitrateKbps: calculateBitrateForTargetSize(24 * 1024 * 1024, durationSeconds, 96),
        frameRate: 30,
        audioBitrateKbps: 96
      };
    case 'whatsapp':
      // Target under 15MB (WhatsApp limit is 16MB)
      return {
        name: 'WhatsApp / Chat (Under 16 MB)',
        description: 'Formatted for rapid messaging and quick mobile playback.',
        maxDimension: 854, // 480p
        targetBitrateKbps: calculateBitrateForTargetSize(14.5 * 1024 * 1024, durationSeconds, 64),
        frameRate: 25,
        audioBitrateKbps: 64
      };
    case 'extreme':
      return {
        name: 'Maximum Compression (-70% to -85%)',
        description: 'Downscale to 480p with efficient bitrate for archival.',
        maxDimension: 854,
        targetBitrateKbps: 600,
        frameRate: 24,
        audioBitrateKbps: 64
      };
    case 'balanced':
    default:
      return {
        name: 'Balanced 720p (-40% to -60%)',
        description: 'Sharp visual clarity with significant file size savings.',
        maxDimension: 1280,
        targetBitrateKbps: 1500,
        frameRate: 30,
        audioBitrateKbps: 128
      };
  }
}

/** Largest input we accept: encoding happens in browser memory in real time. */
export const MAX_VIDEO_BYTES = 500 * 1024 * 1024;
/** Above this we warn that real-time encoding will take a while. */
export const LARGE_VIDEO_BYTES = 100 * 1024 * 1024;

export interface VideoFileLike {
  name: string;
  type: string;
  size: number;
}

/** Returns a user-facing error, or null when the file is acceptable. */
export function validateVideoFile(file: VideoFileLike): string | null {
  if (!file || file.size <= 0) {
    return 'That file is empty (0 bytes). Please choose a real video file.';
  }
  if (file.size > MAX_VIDEO_BYTES) {
    return `That video is ${(file.size / (1024 * 1024)).toFixed(0)} MB. The in-browser compressor accepts up to 500 MB because encoding runs in your device memory. Trim or split the video first.`;
  }
  const looksVideo =
    file.type.startsWith('video/') || /\.(mp4|webm|mov|mkv|m4v)$/i.test(file.name);
  if (!looksVideo) {
    return 'Please select a valid video file (MP4, WebM, MOV, or MKV).';
  }
  return null;
}

/**
 * Picks the best MediaRecorder MIME type. An MP4 container is preferred
 * because it plays everywhere (WhatsApp, phones, editors); WebM is the
 * fallback for browsers without an MP4 recorder.
 */
export function pickRecorderMimeType(
  isTypeSupported: (mimeType: string) => boolean
): string | null {
  const candidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1,mp4a',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm'
  ];
  for (const candidate of candidates) {
    try {
      if (isTypeSupported(candidate)) return candidate;
    } catch {
      // keep trying the next candidate
    }
  }
  return null;
}

export interface OutputFormat {
  extension: string;
  label: string;
}

export function outputFormatForMime(mimeType: string): OutputFormat {
  if (mimeType.includes('mp4')) {
    return { extension: 'mp4', label: 'MP4' };
  }
  if (mimeType.includes('vp9')) {
    return { extension: 'webm', label: 'WebM (VP9 + Opus)' };
  }
  if (mimeType.includes('vp8')) {
    return { extension: 'webm', label: 'WebM (VP8 + Opus)' };
  }
  return { extension: 'webm', label: 'WebM' };
}

/**
 * Caps the target video bitrate so a preset never re-encodes a small,
 * already-efficient file into a bigger one.
 */
export function capBitrateToOriginal(
  targetBitrateKbps: number,
  originalBytes: number,
  durationSeconds: number,
  audioBitrateKbps: number
): number {
  if (originalBytes <= 0 || durationSeconds <= 0) return targetBitrateKbps;
  const originalTotalKbps = (originalBytes * 8) / durationSeconds / 1000;
  const originalVideoKbps = Math.max(100, originalTotalKbps - audioBitrateKbps);
  return Math.max(100, Math.min(targetBitrateKbps, Math.round(originalVideoKbps * 0.9)));
}

// ---------------------------------------------------------------------------
// WebM duration repair
//
// MediaRecorder writes WebM without a Duration element, so players show
// 0:00 / unknown length and seeking breaks. We inject the real duration
// into the EBML Info element after recording.
// ---------------------------------------------------------------------------

interface EbmlElement {
  id: number;
  headerStart: number;
  sizeStart: number;
  sizeWidth: number;
  size: number; // -1 when unknown-size
  contentStart: number;
  contentEnd: number; // exclusive; == bytes.length when unknown
}

function vintWidth(firstByte: number): number {
  if (firstByte === 0) return 0;
  let width = 1;
  let mask = 0x80;
  while ((firstByte & mask) === 0 && width <= 8) {
    width += 1;
    mask >>= 1;
  }
  return width <= 8 ? width : 0;
}

function readElement(bytes: Uint8Array, offset: number, limit: number): EbmlElement | null {
  if (offset >= limit) return null;
  const idWidth = vintWidth(bytes[offset]);
  if (!idWidth || offset + idWidth > limit) return null;
  let id = 0;
  for (let i = 0; i < idWidth; i += 1) id = id * 256 + bytes[offset + i];

  const sizeStart = offset + idWidth;
  if (sizeStart >= limit) return null;
  const sizeWidth = vintWidth(bytes[sizeStart]);
  if (!sizeWidth || sizeStart + sizeWidth > limit) return null;
  let size = bytes[sizeStart] & (0xff >> sizeWidth);
  let unknown = size === (0xff >> sizeWidth);
  for (let i = 1; i < sizeWidth; i += 1) {
    size = size * 256 + bytes[sizeStart + i];
    if (bytes[sizeStart + i] !== 0xff) unknown = false;
  }
  const contentStart = sizeStart + sizeWidth;
  return {
    id,
    headerStart: offset,
    sizeStart,
    sizeWidth,
    size: unknown ? -1 : size,
    contentStart,
    contentEnd: unknown ? limit : Math.min(limit, contentStart + size)
  };
}

function encodeSize(value: number, width: number): Uint8Array {
  const out = new Uint8Array(width);
  let remaining = value;
  for (let i = width - 1; i >= 0; i -= 1) {
    out[i] = remaining % 256;
    remaining = Math.floor(remaining / 256);
  }
  out[0] |= 0x80 >> (width - 1);
  return out;
}

function sizeFits(value: number, width: number): boolean {
  return value < Math.pow(2, 7 * width) - 1;
}

function minSizeWidth(value: number): number {
  let width = 1;
  while (!sizeFits(value, width) && width < 8) width += 1;
  return width;
}

/**
 * Returns WebM bytes with a correct Duration in the Info element.
 * Returns the input unchanged when the structure cannot be parsed
 * (for example MP4 input) so callers can use it unconditionally.
 */
export function fixWebmDuration(input: Uint8Array, durationMs: number): Uint8Array {
  if (!input || input.length < 8 || !(durationMs > 0)) return input;
  // EBML header magic 1A 45 DF A3
  if (input[0] !== 0x1a || input[1] !== 0x45 || input[2] !== 0xdf || input[3] !== 0xa3) {
    return input;
  }

  let offset = 0;
  let segment: EbmlElement | null = null;
  while (offset < input.length) {
    const el = readElement(input, offset, input.length);
    if (!el) return input;
    if (el.id === 0x18538067) {
      segment = el;
      break;
    }
    if (el.size < 0) return input;
    offset = el.contentEnd;
  }
  if (!segment) return input;

  let info: EbmlElement | null = null;
  offset = segment.contentStart;
  const segmentEnd = segment.contentEnd;
  while (offset < segmentEnd) {
    const el = readElement(input, offset, segmentEnd);
    if (!el) break;
    if (el.id === 0x1549a966) {
      info = el;
      break;
    }
    if (el.size < 0) break; // Cluster etc. — Info always comes before these
    offset = el.contentEnd;
  }
  if (!info || info.size < 0) return input;

  let timecodeScale = 1_000_000;
  let durationEl: EbmlElement | null = null;
  offset = info.contentStart;
  while (offset < info.contentEnd) {
    const el = readElement(input, offset, info.contentEnd);
    if (!el || el.size < 0) break;
    if (el.id === 0x2ad7b1) {
      let value = 0;
      for (let i = el.contentStart; i < el.contentEnd; i += 1) value = value * 256 + input[i];
      if (value > 0) timecodeScale = value;
    }
    if (el.id === 0x4489) durationEl = el;
    offset = el.contentEnd;
  }

  const durationValue = (durationMs * 1_000_000) / timecodeScale;

  if (durationEl && (durationEl.size === 4 || durationEl.size === 8)) {
    const out = new Uint8Array(input);
    const view = new DataView(out.buffer, out.byteOffset, out.byteLength);
    if (durationEl.size === 8) view.setFloat64(durationEl.contentStart, durationValue);
    else view.setFloat32(durationEl.contentStart, durationValue);
    return out;
  }

  // Insert a new Duration element (ID 4489, size 0x88, float64) at the
  // end of Info, growing Info (and Segment, when its size is known).
  const durationBytes = new Uint8Array(11);
  durationBytes[0] = 0x44;
  durationBytes[1] = 0x89;
  durationBytes[2] = 0x88;
  new DataView(durationBytes.buffer).setFloat64(3, durationValue);

  const newInfoSize = info.size + durationBytes.length;
  const infoSizeWidth = Math.max(info.sizeWidth, minSizeWidth(newInfoSize));
  const infoHeaderGrowth = infoSizeWidth - info.sizeWidth;

  let segmentSizeWidth = segment.sizeWidth;
  if (segment.size >= 0) {
    const newSegmentSize = segment.size + durationBytes.length + infoHeaderGrowth;
    segmentSizeWidth = Math.max(segment.sizeWidth, minSizeWidth(newSegmentSize));
  }
  const segmentHeaderGrowth = segmentSizeWidth - segment.sizeWidth;

  const totalGrowth = durationBytes.length + infoHeaderGrowth + segmentHeaderGrowth;
  const out = new Uint8Array(input.length + totalGrowth);
  let write = 0;
  const copy = (from: number, to: number) => {
    out.set(input.subarray(from, to), write);
    write += to - from;
  };

  copy(0, segment.sizeStart);
  if (segment.size >= 0) {
    const newSegmentSize = segment.size + durationBytes.length + infoHeaderGrowth;
    out.set(encodeSize(newSegmentSize, segmentSizeWidth), write);
    write += segmentSizeWidth;
  } else {
    copy(segment.sizeStart, segment.contentStart);
  }
  copy(segment.contentStart, info.sizeStart);
  out.set(encodeSize(newInfoSize, infoSizeWidth), write);
  write += infoSizeWidth;
  copy(info.contentStart, info.contentEnd);
  out.set(durationBytes, write);
  write += durationBytes.length;
  copy(info.contentEnd, input.length);
  return out;
}
