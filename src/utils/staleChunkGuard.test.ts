import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  extractEntryAsset,
  isStaleChunkError,
  shouldReloadForStaleChunk,
} from './staleChunkGuard.ts';

test('isStaleChunkError recognises deleted-chunk load failures', () => {
  assert.equal(
    isStaleChunkError(new TypeError('Failed to fetch dynamically imported module: https://toolscresta.com/assets/pdfToWord-old.js')),
    true,
  );
  assert.equal(isStaleChunkError(new Error('Importing a module script failed.')), true);
  assert.equal(isStaleChunkError(new Error('ChunkLoadError: Loading chunk 42 failed')), true);
  assert.equal(isStaleChunkError('error loading dynamically imported module'), true);
});

test('isStaleChunkError ignores ordinary errors', () => {
  assert.equal(isStaleChunkError(new Error('No selectable text found.')), false);
  assert.equal(isStaleChunkError(new Error('Network request failed')), false);
  assert.equal(isStaleChunkError(null), false);
  assert.equal(isStaleChunkError(undefined), false);
});

test('shouldReloadForStaleChunk allows one reload, then blocks loops', () => {
  const now = 1_000_000;
  assert.equal(shouldReloadForStaleChunk(now, null), true);
  assert.equal(shouldReloadForStaleChunk(now, now - 1_000), false);
  assert.equal(shouldReloadForStaleChunk(now, now - 5 * 60 * 1000), true);
  assert.equal(shouldReloadForStaleChunk(now, Number.NaN), true);
});

test('extractEntryAsset finds the hashed entry bundle in HTML', () => {
  assert.equal(
    extractEntryAsset('<script type="module" src="/assets/index-Cusx9MxX.js"></script>'),
    'index-Cusx9MxX.js',
  );
  assert.equal(
    extractEntryAsset('<script src="/tools-website/assets/index-j3ZadXTf.js">'),
    'index-j3ZadXTf.js',
  );
  assert.equal(extractEntryAsset('<script src="/src/main.tsx">'), null);
});
