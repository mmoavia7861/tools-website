import assert from 'node:assert/strict';
import test from 'node:test';
import { selectBatchFiles, uniqueOutputNames } from './batchPdf';

const MB = 1024 * 1024;

test('batch selection accepts up to the file cap and names the rest', () => {
  const incoming = [
    { name: 'a.pdf', size: 1 * MB },
    { name: 'b.pdf', size: 1 * MB },
    { name: 'c.pdf', size: 1 * MB }
  ];
  const { accepted, skipped } = selectBatchFiles(incoming, [], 2, 25 * MB, 100 * MB);
  assert.deepEqual(accepted.map(f => f.name), ['a.pdf', 'b.pdf']);
  assert.equal(skipped.length, 1);
  assert.match(skipped[0], /c\.pdf.*up to 2 PDFs/);
});

test('batch selection names over-size and over-total files', () => {
  const { accepted, skipped } = selectBatchFiles(
    [
      { name: 'big.pdf', size: 30 * MB },
      { name: 'ok.pdf', size: 20 * MB },
      { name: 'extra.pdf', size: 20 * MB }
    ],
    [],
    10,
    25 * MB,
    30 * MB
  );
  assert.deepEqual(accepted.map(f => f.name), ['ok.pdf']);
  assert.match(skipped[0], /big\.pdf.*25 MB per-file/);
  assert.match(skipped[1], /extra\.pdf.*30 MB in total/);
});

test('batch selection counts files already in the batch', () => {
  const { accepted, skipped } = selectBatchFiles(
    [{ name: 'new.pdf', size: 1 * MB }],
    [{ name: 'old.pdf', size: 1 * MB }],
    1,
    25 * MB,
    100 * MB
  );
  assert.deepEqual(accepted.map(f => f.name), ['old.pdf']);
  assert.equal(skipped.length, 1);
});

test('unique output names suffix duplicates inside a ZIP', () => {
  assert.deepEqual(uniqueOutputNames(['a.pdf', 'b.pdf', 'a.pdf', 'a.pdf']), [
    'a.pdf',
    'b.pdf',
    'a-2.pdf',
    'a-3.pdf'
  ]);
});
