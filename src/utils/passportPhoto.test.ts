import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PASSPORT_PRESETS, validatePassportPhoto, cropRect, printSheetCapacity,
  printSheetLayout, offeredCopyCounts, setJpegDpi, PRINT_SHEET,
} from './passportPhoto';

const preset = (id: string) => PASSPORT_PRESETS.find(p => p.id === id)!;

test('presets carry the verified published dimensions', () => {
  assert.deepEqual([preset('pk-35x45').widthPx, preset('pk-35x45').heightPx], [413, 531]);
  assert.deepEqual([preset('pk-online').widthPx, preset('pk-online').heightPx], [350, 467]);
  assert.deepEqual([preset('us-2x2').widthPx, preset('us-2x2').heightPx], [600, 600]);
  assert.deepEqual([preset('uk-eu').widthMm, preset('uk-eu').heightMm], [35, 45]);
  assert.deepEqual([preset('india-2x2').widthMm, preset('india-2x2').heightMm], [50.8, 50.8]);
});

test('photo validation enforces type and 25 MB limit', () => {
  assert.equal(validatePassportPhoto({ name: 'me.jpg', size: 1000, type: 'image/jpeg' }), null);
  assert.match(validatePassportPhoto({ name: 'me.heic', size: 1000, type: 'image/heic' }) || '', /HEIC to JPG/);
  assert.match(validatePassportPhoto({ name: 'me.jpg', size: 26 * 1024 * 1024, type: 'image/jpeg' }) || '', /25 MB/);
});

test('crop rectangle stays inside the photo at any zoom or drag', () => {
  const centre = cropRect(2000, 1000, 413, 531, 1, 0, 0);
  assert.ok(Math.abs(centre.sw / centre.sh - 413 / 531) < 0.001);
  assert.ok(centre.sx >= 0 && centre.sx + centre.sw <= 2000);
  const zoomed = cropRect(1000, 2000, 600, 600, 4, 0.5, -0.5);
  assert.ok(zoomed.sx >= 0 && zoomed.sy >= 0);
  assert.ok(zoomed.sx + zoomed.sw <= 1000 && zoomed.sy + zoomed.sh <= 2000);
  assert.ok(zoomed.sw < 1000);
});

test('print sheet fits true-size copies and refuses impossible counts', () => {
  // 35x45 mm on 4x6 inch: 2 columns x 3 rows = 6 at true size.
  assert.equal(printSheetCapacity(preset('pk-35x45')), 6);
  assert.deepEqual(offeredCopyCounts(preset('pk-35x45')), [4, 6]);
  // 2x2 inch on 4x6 inch: 2 x 3 = 6.
  assert.equal(printSheetCapacity(preset('us-2x2')), 6);
  const slots = printSheetLayout(preset('pk-35x45'), 6)!;
  assert.equal(slots.length, 6);
  for (const slot of slots) {
    assert.equal(slot.width, Math.round(35 / 25.4 * 300));
    assert.equal(slot.height, Math.round(45 / 25.4 * 300));
    assert.ok(slot.x + slot.width <= PRINT_SHEET.widthPx);
    assert.ok(slot.y + slot.height <= PRINT_SHEET.heightPx);
  }
  assert.equal(printSheetLayout(preset('pk-35x45'), 8), null);
});

test('jpeg dpi tag is written at 300 dpi', () => {
  const bare = new Uint8Array([0xff, 0xd8, 0xff, 0xdb, 0x00, 0x43, 1, 2, 3]);
  const tagged = setJpegDpi(bare, 300);
  assert.equal(tagged[2], 0xff);
  assert.equal(tagged[3], 0xe0);
  assert.equal(String.fromCharCode(tagged[6], tagged[7], tagged[8], tagged[9]), 'JFIF');
  assert.equal(tagged[13], 1); // dpi unit
  assert.equal((tagged[14] << 8) | tagged[15], 300);
  // Existing JFIF segment is updated in place, not duplicated.
  const again = setJpegDpi(tagged, 300);
  assert.equal(again.length, tagged.length);
  assert.equal(setJpegDpi(new Uint8Array([1, 2, 3]), 300).length, 3);
});
