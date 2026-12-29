import test from 'node:test';
import assert from 'node:assert/strict';
import {
  explicitDimensions, fitDimensions, formatFromName, outputName,
  percentDimensions, searchTargetSize, validateImageFile,
} from './imageTools';

test('percentDimensions scales both sides and never drops below 1px', () => {
  assert.deepEqual(percentDimensions(4000, 3000, 50), { width: 2000, height: 1500 });
  assert.deepEqual(percentDimensions(3, 2, 10), { width: 1, height: 1 });
  assert.deepEqual(percentDimensions(100, 100, 200), { width: 200, height: 200 });
});

test('explicitDimensions keeps aspect ratio from one side when locked', () => {
  assert.deepEqual(explicitDimensions(4000, 3000, 1000, null, true), { width: 1000, height: 750 });
  assert.deepEqual(explicitDimensions(4000, 3000, null, 600, true), { width: 800, height: 600 });
  // Both sides + lock = fit inside the box, shape preserved.
  assert.deepEqual(explicitDimensions(4000, 3000, 1080, 1080, true), { width: 1080, height: 810 });
  // Unlocked = exact size.
  assert.deepEqual(explicitDimensions(4000, 3000, 1080, 1080, false), { width: 1080, height: 1080 });
});

test('fitDimensions fits a preset box without stretching', () => {
  assert.deepEqual(fitDimensions(1920, 1080, 1080, 1080), { width: 1080, height: 608 });
  assert.deepEqual(fitDimensions(800, 1200, 1280, 720), { width: 480, height: 720 });
});

test('outputName swaps the extension and keeps a safe base name', () => {
  assert.equal(outputName('My Photo (1).PNG', 'jpg', '-compressed'), 'My-Photo-1-compressed.jpg');
  assert.equal(outputName('scan.jpeg', 'webp', ''), 'scan.webp');
  assert.equal(outputName('.png', 'jpg', '-resized'), 'image-resized.jpg');
});

test('formatFromName recognises only the supported formats', () => {
  assert.equal(formatFromName('a.JPG'), 'jpg');
  assert.equal(formatFromName('a.jpeg'), 'jpg');
  assert.equal(formatFromName('a.webp'), 'webp');
  assert.equal(formatFromName('a.gif'), null);
  assert.equal(formatFromName('a.pdf'), null);
});

test('validateImageFile rejects empty, oversized and unsupported files', () => {
  assert.match(validateImageFile({ name: 'a.jpg', size: 0, type: 'image/jpeg' }) || '', /empty/);
  assert.match(validateImageFile({ name: 'a.jpg', size: 26 * 1024 * 1024, type: 'image/jpeg' }) || '', /25 MB/);
  assert.match(validateImageFile({ name: 'a.gif', size: 100, type: 'image/gif' }) || '', /only JPG, PNG and WebP/);
  assert.equal(validateImageFile({ name: 'a.png', size: 100, type: 'image/png' }), null);
});

test('searchTargetSize lowers quality before shrinking dimensions', async () => {
  // Fake encoder: size grows with quality and with the square of scale.
  const encode = async (quality: number, scale: number) =>
    Math.round(300_000 * quality * scale * scale);
  const found = await searchTargetSize(encode, 100_000);
  assert.equal(found.met, true);
  assert.equal(found.scale, 1); // quality alone was enough
  assert.ok(found.size <= 100_000);
  assert.ok(found.quality > 0.2 && found.quality < 0.3 + 0.2);
});

test('searchTargetSize shrinks dimensions when quality is not enough', async () => {
  const encode = async (quality: number, scale: number) =>
    Math.round(2_000_000 * (0.5 + quality) * scale * scale);
  const found = await searchTargetSize(encode, 100_000);
  assert.equal(found.met, true);
  assert.ok(found.scale < 1);
  assert.ok(found.size <= 100_000);
});

test('searchTargetSize reports honestly when the target cannot be met', async () => {
  const encode = async () => 500_000; // encoder that never shrinks
  const found = await searchTargetSize(encode, 100_000);
  assert.equal(found.met, false);
  assert.equal(found.size, 500_000);
});
