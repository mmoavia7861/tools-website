import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePdfBytes, formatBytes, calculateReduction, COMPRESSION_PRESETS } from './pdf';

test('validatePdfBytes detects valid PDF magic bytes %PDF-', () => {
  // Create mock valid PDF buffer with %PDF- header
  const validHeader = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF');
  const result = validatePdfBytes(validHeader);
  assert.equal(result.valid, true);
  assert.equal(result.fileSize, validHeader.byteLength);
});

test('validatePdfBytes rejects non-PDF file headers', () => {
  const invalidHeader = new TextEncoder().encode('<html><body>Not a PDF</body></html>');
  const result = validatePdfBytes(invalidHeader);
  assert.equal(result.valid, false);
  assert.ok(result.error?.includes('Invalid file signature'));
});

test('validatePdfBytes rejects empty buffer', () => {
  const empty = new Uint8Array(0);
  const result = validatePdfBytes(empty);
  assert.equal(result.valid, false);
  assert.ok(result.error?.includes('empty'));
});

test('validatePdfBytes enforces max size limits', () => {
  const smallLimit = 50; // 50 bytes limit
  const buffer = new TextEncoder().encode('%PDF-1.7 and some extra trailing bytes that exceed fifty characters total in length');
  const result = validatePdfBytes(buffer, smallLimit);
  assert.equal(result.valid, false);
  assert.ok(result.error?.includes('exceeds maximum allowed size'));
});

test('formatBytes correctly formats various byte ranges', () => {
  assert.equal(formatBytes(0), '0 Bytes');
  assert.equal(formatBytes(1024), '1 KB');
  assert.equal(formatBytes(1048576), '1 MB');
  assert.equal(formatBytes(5242880), '5 MB');
});

test('calculateReduction calculates genuine percentages and floors at 0 for larger files', () => {
  assert.equal(calculateReduction(1000, 500), 50);
  assert.equal(calculateReduction(1000, 750), 25);
  assert.equal(calculateReduction(1000, 1000), 0);
  assert.equal(calculateReduction(1000, 1200), 0); // No negative fabrication
});

test('compression presets genuinely differ in image settings', () => {
  assert.ok(COMPRESSION_PRESETS.light.maxDimension > COMPRESSION_PRESETS.balanced.maxDimension);
  assert.ok(COMPRESSION_PRESETS.balanced.maxDimension > COMPRESSION_PRESETS.strong.maxDimension);
  assert.ok(COMPRESSION_PRESETS.light.jpegQuality > COMPRESSION_PRESETS.balanced.jpegQuality);
  assert.ok(COMPRESSION_PRESETS.balanced.jpegQuality > COMPRESSION_PRESETS.strong.jpegQuality);
});

import { formatReduction, parseDecodeArray } from './pdf';

test('validatePdfBytes accepts a header within the first 1024 bytes', () => {
  const junk = new TextEncoder().encode('JUNKJUNK\n%PDF-1.7\n%%EOF');
  assert.equal(validatePdfBytes(junk).valid, true);
  const late = new Uint8Array(2000).fill(0x41);
  late.set(new TextEncoder().encode('%PDF-'), 1500);
  assert.equal(validatePdfBytes(late).valid, false);
});

test('formatReduction never calls a real saving 0% or Already Optimized', () => {
  assert.equal(formatReduction(0, true), '<0.1%');
  assert.equal(formatReduction(41.4, true), '-41.4%');
  assert.equal(formatReduction(0, false), 'Already Optimized');
});

test('formatBytes survives negative and huge values', () => {
  assert.equal(formatBytes(-5), '0 Bytes');
  assert.equal(formatBytes(5 * 1024 ** 4), '5 TB');
});

test('parseDecodeArray detects inverted mappings and ignores defaults', () => {
  assert.deepEqual(parseDecodeArray([1, 0, 1, 0, 1, 0]), [[1, 0], [1, 0], [1, 0]]);
  assert.equal(parseDecodeArray([0, 1, 0, 1, 0, 1]), null);
  assert.equal(parseDecodeArray(null), null);
  assert.equal(parseDecodeArray([1]), null);
});
