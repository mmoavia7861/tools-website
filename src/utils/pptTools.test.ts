import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPptx, slideParagraphs, orderedSlideNames, unzipPackage } from './pptTools';

const tinyJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0xff, 0xd9]);

test('buildPptx makes a package with one slide and image per page', async () => {
  const pptx = buildPptx([
    { image: tinyJpeg, width: 800, height: 600, text: 'Hello <World>\nSecond line' },
    { image: tinyJpeg, width: 600, height: 800, text: '' }
  ], true);
  assert.equal(pptx[0], 0x50); assert.equal(pptx[1], 0x4b); // PK zip
  const files = await unzipPackage(pptx, 'test.pptx', 'PowerPoint .pptx');
  assert.ok(files.has('ppt/presentation.xml'));
  assert.ok(files.has('ppt/slides/slide1.xml'));
  assert.ok(files.has('ppt/slides/slide2.xml'));
  assert.ok(files.has('ppt/media/image1.jpeg'));
  const slide1 = new TextDecoder().decode(files.get('ppt/slides/slide1.xml'));
  assert.match(slide1, /Hello &lt;World&gt;/);
  assert.deepEqual(orderedSlideNames(files), ['ppt/slides/slide1.xml', 'ppt/slides/slide2.xml']);
});

test('buildPptx without text has no text box', async () => {
  const pptx = buildPptx([{ image: tinyJpeg, width: 800, height: 600, text: 'Hidden' }], false);
  const files = await unzipPackage(pptx, 'test.pptx', 'PowerPoint .pptx');
  const slide1 = new TextDecoder().decode(files.get('ppt/slides/slide1.xml'));
  assert.doesNotMatch(slide1, /Hidden/);
});

test('slideParagraphs reads runs and unescapes', () => {
  const xml = '<p:sld><a:p><a:r><a:t>Title &amp; One</a:t></a:r></a:p><a:p><a:r><a:t>Body </a:t></a:r><a:r><a:t>text</a:t></a:r></a:p><a:p></a:p></p:sld>';
  assert.deepEqual(slideParagraphs(xml), ['Title & One', 'Body text']);
});

test('unzipPackage rejects non-zip', async () => {
  await assert.rejects(() => unzipPackage(new Uint8Array([1, 2, 3]), 'x.pptx', 'PowerPoint .pptx'), /not a PowerPoint/);
});
