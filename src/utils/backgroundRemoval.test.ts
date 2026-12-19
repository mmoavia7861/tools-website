import test from 'node:test';
import assert from 'node:assert';
import {
  calculateColorDistance,
  sampleBackgroundPalette,
  removeBackgroundFromImageData
} from './backgroundRemoval.ts';

test('calculateColorDistance correctly measures identical and distant colors', () => {
  const distIdentical = calculateColorDistance(255, 255, 255, 255, 255, 255);
  assert.strictEqual(distIdentical, 0);

  const distBlackWhite = calculateColorDistance(0, 0, 0, 255, 255, 255);
  assert.ok(distBlackWhite > 200, `Expected distance > 200, got ${distBlackWhite}`);
});

test('sampleBackgroundPalette identifies dominant border colors', () => {
  const width = 20;
  const height = 20;
  const data = new Uint8ClampedArray(width * height * 4);

  // Fill entire image with white background (255, 255, 255, 255)
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = 255;
    data[i * 4 + 1] = 255;
    data[i * 4 + 2] = 255;
    data[i * 4 + 3] = 255;
  }

  // Draw a red subject in the center (10, 10)
  for (let y = 8; y <= 12; y++) {
    for (let x = 8; x <= 12; x++) {
      const idx = (y * width + x) * 4;
      data[idx] = 255; // Red
      data[idx + 1] = 0;
      data[idx + 2] = 0;
    }
  }

  const palette = sampleBackgroundPalette(data, width, height, 4);
  assert.ok(palette.length > 0);
  assert.strictEqual(palette[0].r, 255);
  assert.strictEqual(palette[0].g, 255);
  assert.strictEqual(palette[0].b, 255);
});

test('removeBackgroundFromImageData erases white background while preserving subject', () => {
  const width = 20;
  const height = 20;
  const data = new Uint8ClampedArray(width * height * 4);

  // Background is white
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = 255;
    data[i * 4 + 1] = 255;
    data[i * 4 + 2] = 255;
    data[i * 4 + 3] = 255;
  }

  // Draw a black subject in the center
  for (let y = 8; y <= 12; y++) {
    for (let x = 8; x <= 12; x++) {
      const idx = (y * width + x) * 4;
      data[idx] = 0;
      data[idx + 1] = 0;
      data[idx + 2] = 0;
    }
  }

  const result = removeBackgroundFromImageData(
    { data, width, height },
    { tolerance: 30, featherRadius: 0, protectCenter: true }
  );

  assert.ok(result.removedPixelsCount > 200, 'Expected most white background pixels to be removed');

  // Verify corner pixel (0,0) is now transparent
  assert.strictEqual(data[3], 0, 'Corner alpha should be 0');

  // Verify center pixel (10,10) is still opaque black
  const centerIdx = (10 * width + 10) * 4;
  assert.strictEqual(data[centerIdx + 3], 255, 'Center subject alpha should remain 255');
  assert.strictEqual(data[centerIdx], 0);
});

import { aiModelPublicPath, createDownloadProgressTracker, AI_MODEL_DOWNLOAD_MB } from './backgroundRemoval.ts';

test('aiModelPublicPath points at same-origin self-hosted model files', () => {
  assert.strictEqual(aiModelPublicPath('/', 'https://toolscresta.com'), 'https://toolscresta.com/assets/bg-model/');
  assert.strictEqual(aiModelPublicPath('/tools-website/', 'https://example.github.io'), 'https://example.github.io/tools-website/assets/bg-model/');
  assert.strictEqual(aiModelPublicPath('/tools-website', 'https://example.github.io'), 'https://example.github.io/tools-website/assets/bg-model/');
  assert.ok(AI_MODEL_DOWNLOAD_MB >= 50 && AI_MODEL_DOWNLOAD_MB <= 60);
});

test('download progress accumulates across model and wasm resources', () => {
  const track = createDownloadProgressTracker();
  const modelTotal = 42 * 1048576;
  const wasmTotal = 11 * 1048576;
  const first = track('fetch:/models/isnet_quint8', modelTotal / 2, modelTotal);
  assert.ok(first.percent >= 5 && first.percent <= 90);
  assert.match(first.stage, /Downloading AI model/);
  const second = track('fetch:/onnxruntime-web/ort-wasm-simd-threaded.wasm', wasmTotal, wasmTotal);
  assert.ok(second.percent > first.percent, 'percent must not reset per resource');
  const done = track('fetch:/models/isnet_quint8', modelTotal, modelTotal);
  assert.strictEqual(done.percent, 90);
  const inference = track('compute:inference', 0, 0);
  assert.strictEqual(inference.percent, 92);
});
