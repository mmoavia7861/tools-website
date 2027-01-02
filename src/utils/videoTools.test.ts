import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validatePhase2Video, inputExtension, mp3Name, trimmedName, resizedName, gifName,
  formatClock, parseClock, checkClipRange, mp3Args, trimArgs, resizeDimensions,
  resizeArgs, estimateGifBytes, gifArgs, friendlyFfmpegError, VIDEO_MAX_BYTES,
} from './videoTools';

test('video validation enforces the honest 200 MB limit', () => {
  assert.equal(validatePhase2Video({ name: 'clip.mp4', size: 1024, type: 'video/mp4' }), null);
  assert.match(validatePhase2Video({ name: 'big.mp4', size: VIDEO_MAX_BYTES + 1, type: 'video/mp4' }) || '', /200 MB/);
  assert.match(validatePhase2Video({ name: 'notes.pdf', size: 1024, type: 'application/pdf' }) || '', /valid video/);
  assert.match(validatePhase2Video({ name: 'empty.mp4', size: 0, type: 'video/mp4' }) || '', /empty/);
  assert.equal(inputExtension('Movie.MKV'), 'mkv');
  assert.equal(inputExtension('noext'), 'mp4');
  assert.equal(mp3Name('My Lecture.mp4'), 'My-Lecture.mp3');
  assert.equal(trimmedName('a b.mov'), 'a-b-trimmed.mp4');
  assert.equal(resizedName('a.webm'), 'a-resized.mp4');
  assert.equal(gifName('fun clip.mp4'), 'fun-clip.gif');
});

test('clock parse and format round-trip', () => {
  assert.equal(parseClock('90'), 90);
  assert.equal(parseClock('1:30'), 90);
  assert.equal(parseClock('1:02:03.5'), 3723.5);
  assert.ok(Number.isNaN(parseClock('1:75')));
  assert.ok(Number.isNaN(parseClock('abc')));
  assert.equal(formatClock(90), '1:30');
  assert.equal(formatClock(3723), '1:02:03');
  assert.equal(formatClock(-1), '0:00');
});

test('clip range checks end, duration and the 15 second GIF cap', () => {
  const ok = checkClipRange(5, 20, 60, 15);
  assert.deepEqual('range' in ok && ok.range, { start: 5, end: 20, duration: 15 });
  const long = checkClipRange(0, 20, 60, 15);
  assert.match('error' in long ? long.error : '', /up to 15 seconds/);
  const backwards = checkClipRange(20, 5, 60);
  assert.match('error' in backwards ? backwards.error : '', /after the start/);
  const past = checkClipRange(0, 61, 60);
  assert.match('error' in past ? past.error : '', /past the end/);
});

test('ffmpeg argument builders match the plan methods', () => {
  assert.deepEqual(mp3Args('in.mp4', 'out.mp3', 192),
    ['-i', 'in.mp4', '-vn', '-codec:a', 'libmp3lame', '-b:a', '192k', 'out.mp3']);
  const range = { start: 2, end: 7, duration: 5 };
  assert.ok(trimArgs('in.mp4', 'out.mp4', range, 'fast').includes('copy'));
  const accurate = trimArgs('in.mp4', 'out.mp4', range, 'accurate');
  assert.ok(accurate.includes('libx264') && accurate.includes('aac'));
  const gif = gifArgs('in.mp4', 'out.gif', range, 480, 15);
  assert.ok(gif.some(arg => arg.includes('palettegen') && arg.includes('fps=15') && arg.includes('scale=480')));
  const resize = resizeArgs('in.mp4', 'out.mp4', '720p', { width: 1280, height: 720 });
  assert.ok(resize.includes('scale=1280:720'));
  const crop = resizeArgs('in.mp4', 'out.mp4', '9:16', { width: 720, height: 1280 });
  assert.ok(crop.some(arg => arg.startsWith('crop=')));
});

test('resize dimensions keep shape and even pixels', () => {
  assert.deepEqual(resizeDimensions('720p', 1920, 1080), { width: 1280, height: 720 });
  assert.deepEqual(resizeDimensions('480p', 1080, 1920), { width: 480, height: 854 });
  assert.deepEqual(resizeDimensions('9:16', 1920, 1080), { width: 720, height: 1280 });
  assert.deepEqual(resizeDimensions('custom', 1920, 1080, 1000, 0, true), { width: 1000, height: 562 });
  assert.deepEqual(resizeDimensions('custom', 1920, 1080, 1001, 501, false), { width: 1002, height: 502 });
  const bad = resizeDimensions('custom', 1920, 1080, 4, 0, true);
  assert.match('error' in bad ? bad.error : '', /between 16 and 7680/);
});

test('gif estimate grows with width, fps and length', () => {
  const small = estimateGifBytes(5, 320, 10);
  const big = estimateGifBytes(15, 640, 24);
  assert.ok(small > 100_000 && big > small * 10);
});

test('ffmpeg errors are worded honestly', () => {
  assert.match(friendlyFfmpegError('Stream map matches no streams', 'x'), /no audio track/);
  assert.match(friendlyFfmpegError('Invalid data found when processing input', 'x'), /could not be read/);
  assert.equal(friendlyFfmpegError('something else', 'fallback message'), 'fallback message');
});
