import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HEIC_MAX_FILE_BYTES, heicBrandFromHeader, isHeicName, uniqueOutputNames, validateHeicFile,
} from './heicToJpg';

function ftyp(major: string, compatible: string[] = []): Uint8Array {
  const size = 16 + compatible.length * 4;
  const bytes = new Uint8Array(size);
  bytes[3] = size;
  const put = (text: string, offset: number) => {
    for (let i = 0; i < 4; i++) bytes[offset + i] = text.charCodeAt(i);
  };
  put('ftyp', 4);
  put(major, 8);
  compatible.forEach((brand, i) => put(brand, 16 + i * 4));
  return bytes;
}

test('heicBrandFromHeader recognises real HEIF brands', () => {
  assert.equal(heicBrandFromHeader(ftyp('heic', ['mif1', 'heic'])), 'heic');
  assert.equal(heicBrandFromHeader(ftyp('mif1', ['heic'])), 'mif1');
  assert.equal(heicBrandFromHeader(ftyp('msf1')), 'msf1');
  // Major brand unknown but a compatible brand is HEIF.
  assert.equal(heicBrandFromHeader(ftyp('xxxx', ['mif1'])), 'mif1');
});

test('heicBrandFromHeader rejects JPG, PNG and truncated headers', () => {
  assert.equal(heicBrandFromHeader(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1, 1, 0, 0, 1])), null);
  assert.equal(heicBrandFromHeader(ftyp('avif', ['avis'])), null);
  assert.equal(heicBrandFromHeader(new Uint8Array([0, 0, 0, 24, 102, 116])), null);
  assert.equal(heicBrandFromHeader(new Uint8Array(0)), null);
});

test('isHeicName matches HEIC/HEIF extensions only', () => {
  assert.equal(isHeicName('IMG_4021.HEIC'), true);
  assert.equal(isHeicName('photo.heif'), true);
  assert.equal(isHeicName('photo.hif'), true);
  assert.equal(isHeicName('photo.jpg'), false);
  assert.equal(isHeicName('heic-photo.png'), false);
});

test('validateHeicFile refuses empty, oversize, wrong type and renamed files', () => {
  assert.match(validateHeicFile({ name: 'a.heic', size: 0, type: 'image/heic' }) || '', /empty/);
  assert.equal(HEIC_MAX_FILE_BYTES, 50 * 1024 * 1024);
  assert.equal(validateHeicFile({ name: 'a.heic', size: 49 * 1024 * 1024, type: 'image/heic' }), null);
  assert.match(validateHeicFile({ name: 'a.heic', size: 51 * 1024 * 1024, type: 'image/heic' }) || '', /50 MB/);
  assert.match(validateHeicFile({ name: 'a.jpg', size: 100, type: 'image/jpeg' }) || '', /only HEIC or HEIF/);
  const jpgHeader = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1, 1, 0, 0, 1]);
  assert.match(
    validateHeicFile({ name: 'a.heic', size: 100, type: 'image/heic' }, jpgHeader) || '',
    /not HEIC\/HEIF/,
  );
  assert.equal(
    validateHeicFile({ name: 'a.heic', size: 100, type: 'image/heic' }, ftyp('heic')),
    null,
  );
});

test('uniqueOutputNames de-duplicates batch download names', () => {
  assert.deepEqual(
    uniqueOutputNames(['IMG_1.jpg', 'IMG_2.jpg', 'IMG_1.jpg', 'img_1.JPG']),
    ['IMG_1.jpg', 'IMG_2.jpg', 'IMG_1-2.jpg', 'img_1-3.JPG'],
  );
});
