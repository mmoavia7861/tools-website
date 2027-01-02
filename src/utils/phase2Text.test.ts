import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import {
  groupMarkdownLines, bodyFontSize, headingLevel, linesToMarkdown,
  convertPdfToMarkdownWith, pdfMarkdownName, type MdLine, type MdTextItem,
} from './pdfToMarkdown';
import { validateOcrImage, enhancePixels, isLowConfidence, imageOcrTxtName } from './imageToText';
import { splitSentences, sortVoices, hasUrduVoice, containsUrduScript, checkTtsText, TTS_MAX_CHARS } from './textToSpeech';

const item = (str: string, x: number, y: number, height = 11): MdTextItem =>
  ({ str, transform: [height, 0, 0, height, x, y], width: str.length * height * 0.5, height });

test('markdown lines keep font size and reading order', () => {
  const lines = groupMarkdownLines([
    item('Body text here', 40, 650),
    item('Big Title', 40, 700, 24),
    item('More body', 40, 630),
  ], 1);
  assert.deepEqual(lines.map(l => l.text), ['Big Title', 'Body text here', 'More body']);
  assert.equal(lines[0].size, 24);
});

test('heading levels come from font size versus body size', () => {
  const lines: MdLine[] = [
    { text: 'Title', size: 24, x: 40, y: 700, page: 1 },
    { text: 'Section', size: 16, x: 40, y: 660, page: 1 },
    { text: 'Sub section', size: 13.5, x: 40, y: 630, page: 1 },
    { text: 'Body words that carry most of the characters in this document page.', size: 11, x: 40, y: 600, page: 1 },
    { text: 'More body words so the body size wins the character count easily here.', size: 11, x: 40, y: 580, page: 1 },
  ];
  assert.equal(bodyFontSize(lines), 11);
  assert.equal(headingLevel(24, 11, 'Title'), 1);
  assert.equal(headingLevel(16, 11, 'Section'), 2);
  assert.equal(headingLevel(13.5, 11, 'Sub'), 3);
  assert.equal(headingLevel(11, 11, 'Body'), 0);
  const { markdown, headingCount } = linesToMarkdown(lines);
  assert.match(markdown, /^# Title/m);
  assert.match(markdown, /^## Section/m);
  assert.match(markdown, /^### Sub section/m);
  assert.equal(headingCount, 3);
});

test('lists, wrapped paragraphs and page markers survive', () => {
  const lines: MdLine[] = [
    { text: 'Intro line that wraps', size: 11, x: 40, y: 700, page: 1 },
    { text: 'onto the next line.', size: 11, x: 40, y: 685, page: 1 },
    { text: '• First point', size: 11, x: 55, y: 650, page: 1 },
    { text: '• Second point', size: 11, x: 55, y: 632, page: 1 },
    { text: '1. Numbered step', size: 11, x: 55, y: 600, page: 1 },
    { text: 'Page two text.', size: 11, x: 40, y: 700, page: 2 },
  ];
  const { markdown, listItemCount } = linesToMarkdown(lines);
  assert.match(markdown, /Intro line that wraps onto the next line\./);
  assert.match(markdown, /- First point\n- Second point/);
  assert.match(markdown, /1\. Numbered step/);
  assert.match(markdown, /<!-- Page 2 -->/);
  assert.equal(listItemCount, 3);
  assert.equal(pdfMarkdownName('My Notes.pdf'), 'My-Notes.md');
});

test('real PDF converts with headings; scanned PDF is honest', async () => {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([612, 792]);
  page.drawText('Quarterly Report', { x: 50, y: 720, size: 22, font });
  page.drawText('Revenue grew this quarter across every region we serve today.', { x: 50, y: 680, size: 11, font });
  page.drawText('Costs stayed flat while the team shipped the new release on time.', { x: 50, y: 660, size: 11, font });
  const bytes = await doc.save();
  // Minimal pdf.js stand-in over pdf-lib is not possible; use real pdf.js.
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const result = await convertPdfToMarkdownWith(pdfjs as never, 'report.pdf', bytes);
  assert.equal(result.scanned, false);
  assert.match(result.markdown, /# Quarterly Report/);
  assert.match(result.markdown, /Revenue grew/);

  const blank = await PDFDocument.create();
  blank.addPage([612, 792]);
  const scanned = await convertPdfToMarkdownWith(pdfjs as never, 'scan.pdf', await blank.save());
  assert.equal(scanned.scanned, true);
  assert.equal(scanned.markdown, '');
});

test('image OCR validation, enhancement and confidence warning', () => {
  assert.equal(validateOcrImage({ name: 'shot.png', size: 1000, type: 'image/png' }), null);
  assert.match(validateOcrImage({ name: 'doc.pdf', size: 1000, type: 'application/pdf' }) || '', /OCR PDF/);
  assert.match(validateOcrImage({ name: 'big.png', size: 26 * 1024 * 1024, type: 'image/png' }) || '', /25 MB/);
  const pixels = new Uint8ClampedArray([200, 200, 200, 255, 60, 60, 60, 255]);
  const enhanced = enhancePixels(pixels);
  assert.ok(enhanced[0] > 200 && enhanced[4] < 60);
  assert.equal(isLowConfidence(55), true);
  assert.equal(isLowConfidence(92), false);
  assert.equal(imageOcrTxtName('board photo.jpg'), 'board-photo-text.txt');
});

test('tts sentence splitting, voices and limits', () => {
  assert.deepEqual(splitSentences('Hello world. How are you? Fine!'),
    ['Hello world.', 'How are you?', 'Fine!']);
  assert.deepEqual(splitSentences(''), []);
  const long = splitSentences('word '.repeat(120).trim() + '.');
  assert.ok(long.length > 1 && long.every(s => s.length <= 230));
  const voices = sortVoices([
    { name: 'Urdu Voice', lang: 'ur-PK' },
    { name: 'French Voice', lang: 'fr-FR' },
    { name: 'English Voice', lang: 'en-US' },
  ]);
  assert.deepEqual(voices.map(v => v.lang), ['en-US', 'ur-PK', 'fr-FR']);
  assert.equal(hasUrduVoice(voices), true);
  assert.equal(containsUrduScript('یہ اردو ہے'), true);
  assert.equal(containsUrduScript('plain english'), false);
  assert.match(checkTtsText('') || '', /paste some text/);
  assert.match(checkTtsText('a'.repeat(TTS_MAX_CHARS + 1)) || '', /5,000 characters/);
  assert.equal(checkTtsText('Hello.'), null);
});
