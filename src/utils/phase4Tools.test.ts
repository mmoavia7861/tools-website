import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  chunkForTranslation, chunksToSrt, fitWithin, formatSrtTime, maskCoverage,
  maskProblem, planTiles, upscalePlan, validateAudioFile, validateImageFile,
} from './phase4Tools';

test('image validation enforces type and size limits', () => {
  assert.equal(validateImageFile({ size: 1000, type: 'image/jpeg' }, 5_000_000), null);
  assert.match(validateImageFile({ size: 1000, type: 'application/pdf' }, 5_000_000)!, /JPG, PNG or WebP/);
  assert.match(validateImageFile({ size: 9_000_000, type: 'image/png' }, 5_000_000)!, /over the free limit/);
});

test('fitWithin shrinks to the AI input limit without enlarging', () => {
  assert.deepEqual(fitWithin(2048, 1024, 511), { w: 511, h: 256 });
  assert.deepEqual(fitWithin(300, 200, 511), { w: 300, h: 200 });
});

test('upscalePlan allows honest sizes and refuses memory blow-ups', () => {
  assert.deepEqual(upscalePlan(512, 384, 4), { outW: 2048, outH: 1536 });
  assert.deepEqual(upscalePlan(1024, 768, 2), { outW: 2048, outH: 1536 });
  assert.match((upscalePlan(2048, 2048, 4) as { error: string }).error, /Choose 2x/);
  assert.match((upscalePlan(3000, 1000, 2) as { error: string }).error, /2048 pixels/);
});

test('planTiles covers the whole image with bounded tiles', () => {
  const tiles = planTiles(700, 500, 256, 16);
  assert.ok(tiles.length > 4);
  for (const t of tiles) {
    assert.ok(t.w <= 256 && t.h <= 256);
    assert.ok(t.x + t.w <= 700 && t.y + t.h <= 500);
  }
  assert.equal(Math.max(...tiles.map(t => t.x + t.w)), 700);
  assert.equal(Math.max(...tiles.map(t => t.y + t.h)), 500);
  assert.deepEqual(planTiles(100, 80), [{ x: 0, y: 0, w: 100, h: 80 }]);
});

test('mask coverage and problems are plain', () => {
  assert.equal(maskCoverage([0, 255, 0, 255]), 0.5);
  assert.match(maskProblem(0)!, /Brush over/);
  assert.match(maskProblem(0.9)!, /most of the photo/);
  assert.equal(maskProblem(0.2), null);
});

test('SRT formatting handles timestamps, gaps and missing ends', () => {
  assert.equal(formatSrtTime(3661.5), '01:01:01,500');
  const srt = chunksToSrt([
    { timestamp: [0, 2.5], text: ' Hello world. ' },
    { timestamp: [2.5, null], text: 'Second line.' },
    { timestamp: [5, 6], text: '  ' },
  ], 7);
  assert.match(srt, /1\n00:00:00,000 --> 00:00:02,500\nHello world\./);
  assert.match(srt, /2\n00:00:02,500 --> 00:00:07,000\nSecond line\./);
});

test('audio validation enforces type and 25 MB limit', () => {
  assert.equal(validateAudioFile({ size: 1000, type: 'audio/mpeg', name: 'a.mp3' }), null);
  assert.equal(validateAudioFile({ size: 1000, type: '', name: 'clip.m4a' }), null);
  assert.match(validateAudioFile({ size: 30_000_000, type: 'audio/mpeg', name: 'a.mp3' })!, /25 MB/);
  assert.match(validateAudioFile({ size: 1000, type: 'application/pdf', name: 'a.pdf' })!, /audio or video/);
});

test('translation chunking respects limits and keeps all text', () => {
  const text = Array.from({ length: 40 }, (_, i) => `Paragraph ${i}. ` + 'word '.repeat(60)).join('\n\n');
  const chunks = chunkForTranslation(text, 4000);
  assert.ok(chunks.length > 1);
  for (const c of chunks) assert.ok(c.length <= 4000);
  assert.ok(chunks.join(' ').includes('Paragraph 39'));
  assert.deepEqual(chunkForTranslation('short'), ['short']);
  assert.deepEqual(chunkForTranslation('   '), []);
});
