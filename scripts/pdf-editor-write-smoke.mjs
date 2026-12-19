/**
 * End-to-end PDF Writer smoke test for the static GitHub Pages build.
 * Run from the repository root after building the selected Pages base path.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { chromium } from 'playwright';

const url = 'http://127.0.0.1:4173' + (process.env.PAGES_BASE_PATH || '/RankNova/') + 'edit-pdf/';
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], {
  stdio: ['ignore', 'pipe', 'pipe']
});
let serverLogs = '';
server.stdout.on('data', data => { serverLogs += String(data); });
server.stderr.on('data', data => { serverLogs += String(data); });
let browser;
try {
  let ready = false;
  for (let tries = 0; tries < 60; tries++) {
    try {
      const res = await fetch(url);
      if (res.ok) { ready = true; break; }
    } catch { /* preview starting */ }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  assert.ok(ready, 'Vite preview was not ready: ' + serverLogs);
  browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ acceptDownloads: true, viewport: { width: 1440, height: 1000 } });
  const javascriptErrors = [];
  page.on('pageerror', error => javascriptErrors.push(error.message));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: /Free PDF Editor & Signer/i }).waitFor();
  const essentialOnly = page.getByRole('button', { name: 'Essential Only' });
  if (await essentialOnly.isVisible().catch(() => false)) await essentialOnly.click();

  const document = await PDFDocument.create();
  const sample = document.addPage([500, 700]);
  sample.drawText('Original Content', { x: 60, y: 610, size: 16 });
  const boldFont = await document.embedFont(StandardFonts.HelveticaBold);
  sample.drawText('BOLD FORM VALUE', { x: 60, y: 570, size: 12, font: boldFont });
  const originalBytes = await document.save();

  await page.locator('input[type="file"][accept*="application/pdf"]').setInputFiles({
    name: 'sample.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(originalBytes)
  });

  // Replacing bold document text must keep the bold weight and size.
  await page.getByRole('button', { name: 'Edit Existing Page Text (Visual)' }).click();
  const boldHit = page.getByRole('button', { name: /Visually replace: BOLD FORM VALUE/ });
  await boldHit.waitFor({ timeout: 20000 });
  await boldHit.click();
  const boldEditor = page.getByRole('textbox', { name: 'Edit PDF replacement text' });
  await boldEditor.waitFor();
  await boldEditor.fill('NEW BOLD VALUE');
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  const fontSelect = page.locator('select').filter({ has: page.locator('option[value="HelveticaBold"]') }).first();
  assert.equal(await fontSelect.inputValue(), 'HelveticaBold', 'Replaced bold text must stay bold');
  assert.equal(await page.getByRole('button', { name: 'B', exact: true }).getAttribute('aria-pressed'), 'true', 'Bold toggle must show on');
  await page.getByText(/Matched the original style: bold/).waitFor();

  const addText = page.getByRole('button', { name: 'Add Words / Text' });
  await addText.waitFor();
  await addText.click();
  const editor = page.getByRole('textbox', { name: 'Edit PDF replacement text' });
  await editor.waitFor({ timeout: 20000 });
  await editor.fill('RankNova Write Test');
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  assert.ok(await page.getByTestId('pdf-editor-page').getByText('RankNova Write Test').isVisible(), 'Typed words should appear on PDF');

  await page.getByRole('button', { name: 'Write Anywhere (Click PDF)' }).click();
  await page.getByTestId('pdf-editor-page').click({ position: { x: 35, y: 145 } });
  await editor.waitFor();
  await editor.fill('Placed second line');
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  assert.ok(await page.getByTestId('pdf-editor-page').getByText('Placed second line').isVisible(), 'Click-to-write words should appear');

  // Urdu/emoji text must export (placed as a crisp image), not fail.
  await addText.click();
  await editor.waitFor();
  await editor.fill('السلام علیکم 🎉');
  await page.getByRole('button', { name: 'Done', exact: true }).click();

  // Page-only zoom: the PDF page grows, toolbar controls keep their size.
  const pageBoxBefore = await page.getByTestId('pdf-editor-page').boundingBox();
  const toolbarBefore = await page.getByRole('button', { name: 'Add Blank Page' }).boundingBox();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await page.waitForTimeout(600);
  const pageBoxAfter = await page.getByTestId('pdf-editor-page').boundingBox();
  const toolbarAfter = await page.getByRole('button', { name: 'Add Blank Page' }).boundingBox();
  assert.ok(pageBoxAfter.width > pageBoxBefore.width * 1.3, 'Zoom must enlarge the PDF page itself');
  assert.ok(Math.abs(toolbarAfter.width - toolbarBefore.width) < 2, 'Zoom must not enlarge toolbar controls');
  await page.getByRole('button', { name: 'Fit', exact: true }).click();

  // Highlight: add, border control, corner-handle resize, delete.
  await page.getByRole('button', { name: 'Highlight Text' }).click();
  await page.getByLabel('Border thickness').waitFor();
  await page.getByLabel('Highlight strength').waitFor();
  const handle = page.getByRole('button', { name: /Resize — drag/ });
  await handle.waitFor();
  const handleBox = await handle.boundingBox();
  await page.mouse.move(handleBox.x + 5, handleBox.y + 5);
  await page.mouse.down();
  await page.mouse.move(handleBox.x + 90, handleBox.y + 45, { steps: 8 });
  await page.mouse.up();

  // Clean date stamp: no coloured box behind the date text.
  await page.getByRole('button', { name: 'Add Stamp' }).click();
  await page.getByRole('button', { name: /Today's Date/ }).click();
  const dateBg = await page.evaluate(() => {
    const els = [...document.querySelectorAll('[data-testid="pdf-editor-page"] div')];
    const dateEl = els.find(el => /, 20\d\d$/.test((el.textContent || '').trim()));
    return dateEl ? getComputedStyle(dateEl).backgroundColor : 'not-found';
  });
  assert.ok(dateBg === 'rgba(0, 0, 0, 0)' || dateBg === 'transparent', 'Date must have no background box, got ' + dateBg);

  // Margin lines + current time tools exist and add clean elements.
  await page.getByRole('button', { name: 'Margin Lines' }).click();
  await page.getByRole('button', { name: 'Add Stamp' }).click();
  await page.getByRole('button', { name: 'Current Time' }).click();

  // Blank page insertion + undo/redo.
  await page.getByRole('button', { name: 'Add Blank Page' }).click();
  await page.getByText('Editing Page 2 of 2').waitFor();
  await page.waitForTimeout(900); // let the debounced history snapshot land
  await page.getByRole('button', { name: /Undo/ }).click();
  await page.getByText('Editing Page 1 of 1').waitFor();
  await page.getByRole('button', { name: /Redo/ }).click();
  await page.getByText('Editing Page 2 of 2').waitFor();
  // Delete the blank page again with the explicit button, then re-add for export count.
  await page.getByRole('button', { name: 'Delete Current Page' }).click();
  await page.getByText('Editing Page 1 of 1').waitFor();
  await page.getByRole('button', { name: 'Add Blank Page' }).click();
  await page.getByText('Editing Page 2 of 2').waitFor();

  await page.getByRole('button', { name: /Save & Export PDF/i }).click();
  await page.getByText('Edited PDF Ready for Download!').waitFor({ timeout: 20000 });
  const downloadPromise = page.waitForEvent('download', { timeout: 20000 });
  await page.getByRole('button', { name: /Download.*\.pdf/ }).click();
  const download = await downloadPromise;
  assert.match(download.suggestedFilename(), /\.pdf$/);
  const savedPath = await download.path();
  assert.ok(savedPath);
  const bytes = readFileSync(savedPath);
  assert.equal(bytes.toString('ascii', 0, 5), '%PDF-', 'Must download a real PDF file');
  const result = await PDFDocument.load(bytes);
  assert.equal(result.getPageCount(), 2, 'Original page plus inserted blank page');
  // Export as Word: edited text must land in a real .docx.
  await page.getByRole('button', { name: /Export as Word/ }).click();
  await page.getByText('Word Document Ready for Download!').waitFor({ timeout: 20000 });
  const wordDownloadPromise = page.waitForEvent('download', { timeout: 20000 });
  await page.getByRole('button', { name: /Download.*\.docx/ }).click();
  const wordDownload = await wordDownloadPromise;
  assert.match(wordDownload.suggestedFilename(), /\.docx$/);
  const wordPath = await wordDownload.path();
  assert.ok(wordPath);
  const wordXml = execFileSync('unzip', ['-p', wordPath, 'word/document.xml'], { encoding: 'utf8' });
  assert.ok(wordXml.includes('NEW BOLD VALUE'), 'Word export must contain the replaced text');
  assert.ok(wordXml.includes('RankNova Write Test'), 'Word export must contain added text');
  assert.equal(javascriptErrors.length, 0, 'Unexpected JS errors: ' + javascriptErrors.join(' | '));
  // Zero-page PDF gets a clear error, not a broken editor.
  await page.getByRole('button', { name: 'Close PDF' }).click();
  const zeroDoc = await PDFDocument.create();
  const zeroBytes = await zeroDoc.save({ addDefaultPage: false });
  await page.locator('input[type="file"][accept*="application/pdf"]').setInputFiles({
    name: 'zero.pdf', mimeType: 'application/pdf', buffer: Buffer.from(zeroBytes)
  });
  await page.getByText(/has no pages/).waitFor();

  console.log('PASS: upload PDF, Add Text, Write Anywhere, Urdu text, blank page, undo/redo, export PDF + Word, download valid edited files, zero-page error');
} finally {
  if (browser) await browser.close();
  server.kill('SIGTERM');
}
