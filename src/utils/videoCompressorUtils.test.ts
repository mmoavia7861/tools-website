import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateTargetDimensions,
  estimateCompressedSize,
  calculateBitrateForTargetSize,
  formatVideoDuration,
  getPresetConfig
} from './videoCompressorUtils.ts';

test('calculateTargetDimensions scales while guaranteeing even dimensions', () => {
  // 1080p scaled to 720p (maxDimension 1280)
  const dims = calculateTargetDimensions(1920, 1080, 1280);
  assert.equal(dims.width, 1280);
  assert.equal(dims.height, 720);
  assert.equal(dims.width % 2, 0, 'Width must be even');
  assert.equal(dims.height % 2, 0, 'Height must be even');

  // Portrait 1080x1920 scaled to max 854 (480p)
  const portrait = calculateTargetDimensions(1080, 1920, 854);
  assert.equal(portrait.width % 2, 0);
  assert.equal(portrait.height % 2, 0);
  assert.ok(portrait.height <= 854);

  // Smaller than maxDimension retains original with even parity
  const small = calculateTargetDimensions(640, 480, 1280);
  assert.equal(small.width, 640);
  assert.equal(small.height, 480);
});

test('estimateCompressedSize calculates expected byte size', () => {
  // 30 seconds at 1000 kbps video + 128 kbps audio
  const estimated = estimateCompressedSize(30, 1000, 128);
  assert.ok(estimated > 4_000_000 && estimated < 4_600_000, `Estimated ${estimated} within reasonable bounds`);
});

test('calculateBitrateForTargetSize computes video bitrate within bounds', () => {
  // Target 15MB in 60 seconds
  const bitrate = calculateBitrateForTargetSize(15 * 1024 * 1024, 60, 96);
  assert.ok(bitrate >= 200 && bitrate <= 12000);

  // Very short video gets clamped to max
  const shortBitrate = calculateBitrateForTargetSize(100 * 1024 * 1024, 1, 96);
  assert.equal(shortBitrate, 12000);
});

test('formatVideoDuration formats seconds properly', () => {
  assert.equal(formatVideoDuration(0), '0:00');
  assert.equal(formatVideoDuration(45), '0:45');
  assert.equal(formatVideoDuration(125), '2:05');
  assert.equal(formatVideoDuration(3665), '1:01:05');
});

test('getPresetConfig returns valid presets', () => {
  const discord = getPresetConfig('discord', 30);
  assert.ok(discord.targetBitrateKbps > 0);
  assert.equal(discord.frameRate, 30);

  const whatsapp = getPresetConfig('whatsapp', 30);
  assert.ok(whatsapp.targetBitrateKbps > 0);
  assert.equal(whatsapp.maxDimension, 854);

  const balanced = getPresetConfig('balanced', 30);
  assert.equal(balanced.maxDimension, 1280);
});

import {
  validateVideoFile,
  pickRecorderMimeType,
  outputFormatForMime,
  capBitrateToOriginal,
  fixWebmDuration,
  MAX_VIDEO_BYTES
} from './videoCompressorUtils.ts';

test('validateVideoFile rejects empty, oversized and non-video files', () => {
  assert.match(validateVideoFile({ name: 'a.mp4', type: 'video/mp4', size: 0 })!, /empty/);
  assert.match(
    validateVideoFile({ name: 'a.mp4', type: 'video/mp4', size: MAX_VIDEO_BYTES + 1 })!,
    /500 MB/
  );
  assert.match(validateVideoFile({ name: 'a.pdf', type: 'application/pdf', size: 1000 })!, /valid video/);
  assert.equal(validateVideoFile({ name: 'a.mp4', type: 'video/mp4', size: 1000 }), null);
  assert.equal(validateVideoFile({ name: 'clip.mkv', type: '', size: 1000 }), null);
});

test('pickRecorderMimeType prefers MP4 and falls back to WebM', () => {
  assert.match(pickRecorderMimeType(() => true)!, /video\/mp4/);
  assert.equal(
    pickRecorderMimeType((m) => m.includes('vp9')),
    'video/webm;codecs=vp9,opus'
  );
  assert.equal(pickRecorderMimeType(() => false), null);
  assert.deepEqual(outputFormatForMime('video/mp4;codecs=avc1'), {
    extension: 'mp4',
    label: 'MP4'
  });
  assert.equal(outputFormatForMime('video/webm;codecs=vp9,opus').extension, 'webm');
});

test('capBitrateToOriginal never inflates a small efficient file', () => {
  // 2.3 MB over 6 s ≈ 3.1 Mbps total; balanced 1500 kbps stays.
  assert.equal(capBitrateToOriginal(1500, 2_317_810, 6, 128), 1500);
  // 1 MB over 60 s ≈ 133 kbps total; a 1500 kbps preset must be capped hard.
  const capped = capBitrateToOriginal(1500, 1_000_000, 60, 64);
  assert.ok(capped <= 100, `capped to ${capped}`);
});

function minimalWebm(): Uint8Array {
  // EBML header (empty) + Segment(unknown size) + Info(TimecodeScale=1000000)
  const bytes = [
    0x1a, 0x45, 0xdf, 0xa3, 0x80, // EBML, size 0
    0x18, 0x53, 0x80, 0x67, 0xff, // Segment, unknown size
    0x15, 0x49, 0xa9, 0x66, 0x87, // Info, size 7
    0x2a, 0xd7, 0xb1, 0x83, 0x0f, 0x42, 0x40 // TimecodeScale = 1000000
  ];
  return new Uint8Array(bytes);
}

test('fixWebmDuration injects a Duration element into Info', () => {
  const fixed = fixWebmDuration(minimalWebm(), 6000);
  assert.equal(fixed.length, minimalWebm().length + 11);
  // Duration element ID present
  let found = -1;
  for (let i = 0; i + 1 < fixed.length; i += 1) {
    if (fixed[i] === 0x44 && fixed[i + 1] === 0x89) found = i;
  }
  assert.ok(found > 0, 'duration element inserted');
  assert.equal(fixed[found + 2], 0x88);
  const value = new DataView(fixed.buffer, fixed.byteOffset).getFloat64(found + 3);
  assert.equal(value, 6000);
  // Info size grew from 7 to 18
  assert.equal(fixed[14], 0x80 | 18);
});

test('fixWebmDuration leaves non-WebM bytes untouched', () => {
  const mp4 = new Uint8Array([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70]);
  assert.deepEqual(fixWebmDuration(mp4, 6000), mp4);
});
