import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AI_PDF_MAX_CHARS, AI_SUMMARIZER_DAILY_LIMIT, AI_SUMMARIZER_MAX_CHARS,
  AI_SUMMARIZER_MAX_PAGES, CHAT_PDF_DAILY_LIMIT, CHAT_PDF_MAX_PAGES,
  chatExcerpts, checkAiPdfLimits, chunkPages, cleanPageText, countWords,
  questionTerms, summaryExcerpts, type AiPdfPage,
} from './aiPdf';

const pages = (n: number, fill: (p: number) => string): AiPdfPage[] =>
  Array.from({ length: n }, (_, i) => ({ page: i + 1, text: fill(i + 1) }));

test('cleanPageText collapses spaces and blank lines', () => {
  assert.equal(cleanPageText('  hello   world \n\n\n\nnext  '), 'hello world\n\nnext');
});

test('limits: size, empty and page count refused plainly', () => {
  assert.throws(() => checkAiPdfLimits('a.pdf', 26 * 1024 * 1024, 3), /larger than 25 MB/);
  assert.throws(() => checkAiPdfLimits('a.pdf', 100, 0), /no pages/);
  assert.throws(() => checkAiPdfLimits('a.pdf', 100, 101), /100 pages/);
  checkAiPdfLimits('a.pdf', 100, 100);
});

test('chunkPages keeps page numbers and splits long pages', () => {
  const chunks = chunkPages([{ page: 2, text: 'x'.repeat(7000) }, { page: 3, text: '' }]);
  assert.equal(chunks.length, 3);
  assert.ok(chunks.every(c => c.page === 2));
});

test('summary: small document sent whole with page markers', () => {
  const r = summaryExcerpts(pages(3, p => `Content of page ${p}.`));
  assert.equal(r.complete, true);
  assert.match(r.text, /\[Page 1\]/);
  assert.match(r.text, /\[Page 3\]/);
  assert.deepEqual(r.pagesUsed, [1, 2, 3]);
});

test('summary: long document sampled evenly, first and last included, cap respected', () => {
  const doc = pages(60, p => `Page${p} ` + 'word '.repeat(600)); // ~3000 chars each
  const r = summaryExcerpts(doc, 12000);
  assert.equal(r.complete, false);
  assert.ok(r.text.length <= 12000 + 200, 'excerpt text within cap: ' + r.text.length);
  assert.ok(r.pagesUsed.includes(1), 'first page included');
  assert.ok(r.pagesUsed.includes(60), 'last page included');
  assert.ok(r.pagesUsed.some(p => p > 20 && p < 40), 'middle covered');
});

test('questionTerms drops stopwords and duplicates', () => {
  assert.deepEqual(questionTerms('What is the refund policy? Tell me the refund policy'),
    ['refund', 'policy']);
});

test('chat: matching chunks chosen over unrelated ones, in document order', () => {
  const doc = pages(30, p => p === 25
    ? 'The refund policy allows returns within 30 days. ' + 'filler '.repeat(400)
    : 'General introduction text. ' + 'filler '.repeat(400));
  const r = chatExcerpts(doc, 'What is the refund policy?', 9000);
  assert.equal(r.complete, false);
  assert.ok(r.pagesUsed.includes(25), 'refund page selected');
  assert.ok(r.pagesUsed.includes(1), 'opening context included');
  assert.deepEqual(r.pagesUsed, [...r.pagesUsed].sort((a, b) => a - b));
  assert.match(r.text, /refund policy allows returns/);
});

test('chat: no match falls back to the opening, never empty', () => {
  const doc = pages(30, () => 'alpha beta gamma '.repeat(200));
  const r = chatExcerpts(doc, 'zebra xylophone quantum?', 6000);
  assert.ok(r.text.length > 0);
  assert.ok(r.pagesUsed.includes(1));
});

test('default cap is the documented free-quota guard', () => {
  assert.equal(AI_PDF_MAX_CHARS, 48000);
});

test('split tools carry the plan limits: 5 summaries, 10 questions', () => {
  assert.equal(AI_SUMMARIZER_DAILY_LIMIT, 5);
  assert.equal(CHAT_PDF_DAILY_LIMIT, 10);
  assert.equal(AI_SUMMARIZER_MAX_CHARS, 30000);
  assert.equal(AI_SUMMARIZER_MAX_PAGES, 50);
  assert.equal(CHAT_PDF_MAX_PAGES, 100);
  assert.throws(() => checkAiPdfLimits('a.pdf', 100, 51, AI_SUMMARIZER_MAX_PAGES), /50 pages/);
  checkAiPdfLimits('a.pdf', 100, 50, AI_SUMMARIZER_MAX_PAGES);
  assert.equal(countWords('one two  three\nfour'), 4);
  assert.equal(countWords('   '), 0);
});
