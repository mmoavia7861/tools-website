import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve, sep, extname } from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, HeadingLevel } from 'docx';
import { PDFDocument, StandardFonts } from 'pdf-lib';

const root = resolve('dist');
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
  '.json': 'application/json', '.woff2': 'font/woff2', '.xml': 'application/xml'
};
const base = '/tools-website/';

// Cache contract: HTML is never cached (a cached page runs the previous
// deployment's chunks), hashed /assets/* are immutable for a year. The
// detach line stops the two Cache-Control values being joined together.
const headersFile = readFileSync(resolve(root, '_headers'), 'utf8');
assert.match(headersFile, /\/\*\n(?:.*\n)*?\s+Cache-Control: no-store/,
  'dist/_headers must serve HTML with Cache-Control: no-store');
assert.match(headersFile, /\/assets\/\*\n\s+! Cache-Control\n\s+Cache-Control: public, max-age=31536000, immutable/,
  'dist/_headers must detach no-store and cache hashed assets immutably');

const server = createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url || '/', 'http://127.0.0.1').pathname);
  if (!pathname.startsWith(base)) {
    res.writeHead(404); res.end('Not on this project site'); return;
  }
  const filePath = pathname.slice(base.length) || 'index.html';
  const target = resolve(root, filePath);
  if (!target.startsWith(root + sep)) {
    res.writeHead(403); res.end(); return;
  }
  // GitHub Pages serves generated /route/index.html with HTTP 200, rather
  // than a 404 fallback that cannot be indexed by Google.
  const real = existsSync(target)
    ? (statSync(target).isDirectory() ? resolve(target, 'index.html') : target)
    : resolve(root, '404.html');
  if (!existsSync(real)) { res.writeHead(404); res.end(); return; }
  res.statusCode = existsSync(target) ? 200 : 404;
  res.setHeader('Content-Type', mime[extname(real)] || 'application/octet-stream');
  res.end(readFileSync(real));
});
await new Promise(ok => server.listen(4177, '127.0.0.1', ok));

let browser;
try {
  browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1365, height: 900 } });
  const runtimeErrors = [];
  const assetErrors = [];
  page.on('pageerror', error => runtimeErrors.push(error.message));
  page.on('response', response => {
    const url = response.url();
    if (response.status() >= 400 && url.includes('/tools-website/assets/')) {
      assetErrors.push(response.status() + ' ' + url);
    }
  });

  const rootUrl = 'http://127.0.0.1:4177/tools-website/';
  const response = await page.goto(rootUrl, { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.waitForSelector('#root header', { timeout: 25000 });
  assert.equal(response?.status(), 200, 'Project home URL returned non-200');
  assert.ok((await page.locator('#root').innerText()).includes('QR'), 'Home page did not render real React content');
  // AEO: Quick answer + facts table must be visible in React, matching the
  // static HTML/schema (same aeoContent.json source).
  await page.getByRole('heading', { name: 'Quick answer', exact: true }).waitFor({ timeout: 25000 });
  assert.ok((await page.locator('#root').innerText()).includes('Moavia Hassan'),
    'Homepage Quick answer/facts must name the founder');

  const compiledSrc = await page.locator('script[type="module"]').getAttribute('src');
  assert.match(compiledSrc || '', /^\/tools-website\/assets\/.+\.js$/, 'Bundle is not loaded from project base path');
  assert.equal(assetErrors.length, 0, 'Compiled asset 404s: ' + JSON.stringify(assetErrors));
  assert.equal(runtimeErrors.length, 0, 'Homepage JavaScript crashes: ' + JSON.stringify(runtimeErrors));

  // Final-audit fixes: homepage tool search filters the directory, and the
  // footer keeps clearance so the fixed Ask button never covers its links.
  await page.getByLabel('Search tools').fill('wedding');
  await page.waitForTimeout(300);
  const directoryLinks = await page.evaluate(() =>
    [...document.querySelectorAll('section[aria-labelledby="all-tools-heading"] a')].map(a => a.innerText));
  assert.ok(directoryLinks.some(t => t.includes('Wedding Card Maker')), 'Tool search lost the matching tool');
  assert.ok(!directoryLinks.some(t => t.includes('Video Compressor')), 'Tool search did not filter out non-matching tools');
  await page.getByLabel('Search tools').fill('');
  const footerPad = await page.evaluate(() => {
    const el = document.querySelector('footer > div');
    return el ? parseFloat(getComputedStyle(el).paddingBottom) : 0;
  });
  assert.ok(footerPad >= 100, 'Footer bottom padding must clear the fixed Ask button, got ' + footerPad);

  await page.locator('header nav button').filter({ hasText: /QR (Code )?Generator/ }).click();
  assert.equal(new URL(page.url()).pathname, '/tools-website/qr-code-generator/', 'App navigation lost project base path');
  assert.ok((await page.locator('#root').innerText()).includes('QR'), 'QR tool page did not render');
  await page.getByRole('heading', { name: 'Quick answer', exact: true }).waitFor({ timeout: 25000 });
  assert.ok((await page.locator('#root').innerText()).includes('static, so it never expires'),
    'QR Quick answer must state the static-code limit');

  // PDF to Word must be reachable from the top navbar PDF Tools dropdown
  // (mobile menu shares the same grouped lists) and open the converter page.
  await page.locator('header nav button').filter({ hasText: 'PDF Tools' }).click();
  await page.locator('header nav button').filter({ hasText: 'PDF to Word' }).click();
  assert.equal(new URL(page.url()).pathname, '/tools-website/pdf-to-word/', 'Navbar PDF to Word link opened the wrong page');
  await page.getByRole('heading', { name: 'PDF to Word Converter' }).waitFor({ timeout: 25000 });

  // Real conversion: a two-column PDF with a filled band and a rule must
  // download a layout-preserving .docx (positioned frames + overlay image).
  const smokePdf = Buffer.from(`%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F1 4 0 R/F2 5 0 R>>>>/Contents 6 0 R>>endobj
4 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold>>endobj
5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj
6 0 obj<</Length 320>>stream
0.05 0.35 0.25 rg 0 782 595 60 re f
1 1 1 rg BT /F1 20 Tf 50 805 Td (SMOKE INSTITUTE) Tj ET
0 0 0 rg BT /F2 12 Tf 50 720 Td (Left cell) Tj ET
BT /F2 12 Tf 340 720 Td (Right cell) Tj ET
0 0 0 RG 1 w 50 700 m 545 700 l S
endstream endobj
trailer<</Root 1 0 R>>
%%EOF`);
  await page.locator('#document-upload').setInputFiles({ name: 'smoke.pdf', mimeType: 'application/pdf', buffer: smokePdf });
  const wordDownloadPromise = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'Convert in browser & download' }).click();
  const wordDownload = await wordDownloadPromise;
  assert.match(wordDownload.suggestedFilename(), /\.docx$/, 'PDF to Word did not download a .docx');
  const wordPath = await wordDownload.path();
  const wordBytes = readFileSync(wordPath);
  assert.ok(wordBytes.length > 5000, 'Converted .docx is suspiciously small: ' + wordBytes.length);
  assert.equal(wordBytes.subarray(0, 2).toString(), 'PK', 'Converted file is not a zip/docx');
  assert.ok(wordBytes.includes('word/document.xml'), 'Converted .docx has no document.xml');
  assert.ok(wordBytes.includes('word/media/'), 'Converted .docx lost the drawn band/rule overlay image');

  // Scanned/image-only PDF (no selectable text) must fail fast with the
  // honest OCR message, not hang extracting images first.
  const scannedPdf = Buffer.from(`%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R>>endobj
4 0 obj<</Length 44>>stream
0.2 0.2 0.2 rg 40 40 515 762 re f
endstream endobj
trailer<</Root 1 0 R>>
%%EOF`);
  await page.locator('#document-upload').setInputFiles({ name: 'scanned.pdf', mimeType: 'application/pdf', buffer: scannedPdf });
  const scanStart = Date.now();
  await page.getByRole('button', { name: 'Convert in browser & download' }).click();
  await page.locator('[role="alert"]').filter({ hasText: 'Scanned PDFs require OCR' }).waitFor({ timeout: 10000 });
  assert.ok(Date.now() - scanStart < 10000, 'Scanned PDF did not fail fast with OCR message');

  // Word to PDF: a styled DOCX (heading, colour, table, Urdu) must download
  // a real styled PDF, not the old plain-text-only output.
  const wordToPdfResponse = await page.goto(rootUrl + 'word-to-pdf/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  assert.equal(wordToPdfResponse?.status(), 200);
  await page.getByRole('heading', { name: 'Word to PDF Converter' }).waitFor({ timeout: 25000 });
  const smokeDocx = new Document({ sections: [{ children: [
    new Paragraph({ text: 'Smoke Heading', heading: HeadingLevel.HEADING_1 }),
    new Paragraph({ children: [
      new TextRun({ text: 'Bold red ', bold: true, color: 'C00000', size: 24 }),
      new TextRun({ text: 'plain text', size: 24 }),
    ] }),
    new Table({ rows: [
      new TableRow({ children: [new TableCell({ children: [new Paragraph('Product')] }), new TableCell({ children: [new Paragraph('Units')] })] }),
      new TableRow({ children: [new TableCell({ children: [new Paragraph('Widgets')] }), new TableCell({ children: [new Paragraph('120')] })] }),
    ] }),
    new Paragraph({ children: [new TextRun({ text: 'یہ اردو متن ہے', size: 28 })] }),
  ] }] });
  const smokeDocxBytes = Buffer.from(await Packer.toBuffer(smokeDocx));
  await page.locator('#document-upload').setInputFiles({
    name: 'smoke.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    buffer: smokeDocxBytes,
  });
  const wordPdfDownloadPromise = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'Convert in browser & download' }).click();
  const wordPdfDownload = await wordPdfDownloadPromise;
  assert.match(wordPdfDownload.suggestedFilename(), /\.pdf$/, 'Word to PDF did not download a .pdf');
  const wordPdfBytes = readFileSync(await wordPdfDownload.path());
  assert.equal(wordPdfBytes.subarray(0, 5).toString(), '%PDF-', 'Word to PDF output is not a PDF');
  assert.ok(wordPdfBytes.length > 3000, 'Styled PDF suspiciously small: ' + wordPdfBytes.length);
  assert.match(wordPdfBytes.toString('latin1'), /Helvetica-Bold|Times-Bold/, 'Styled PDF lost bold formatting');

  // Image to PDF: a valid PNG converts, a corrupt PNG is named as skipped
  // (not silently dropped), an Urdu watermark renders, and the download
  // name is spelled toolscresta- (the old default missed the second s).
  const imageToPdfResponse = await page.goto(rootUrl + 'image-to-pdf/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  assert.equal(imageToPdfResponse?.status(), 200);
  await page.getByRole('heading', { name: 'JPG to PDF Converter Online Free' }).waitFor({ timeout: 25000 });
  const smokePng = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAABo0lEQVR4nO3ZvWrCUBTA8ZNoKgjRSi2mrUt1EZ/BhxBFFEEQxMFZJydnP3YHHQQHB8WnEMXNRRfdpGhRsI3UJtWkQ2gmY4Wih8L5TTe5y/mTmyxhpj4f/Gcs9gB/RQHYKAAbBWCjAGwUgI0CsFEANgrARgHYKAAbBWCjAGynAvhQyN3pPLVa7k6HDwa1m8/DobYwC4K72zU5nZce8TSz0YY1ELCFwy/JpCKKLM8/VKv75XLX72u7jMXiqlRWhcJhtbrWqMcZPoHbVGpdKimiCACKKK7LZUc6re/eFwpit/s5Gl1jxpMMAziPR5pM9EtpPOa8Xm1tTyRUSXpvty8+3RnOfokZBlQVABiOs8fj6EdfZxjwNZtZ/H790uL3y9MpAKiKMo9EWKvVFotdY8DfGAZs6vW7XI7leQBgef4um93UagAAh4Oy3b7m845M5ubnUCEy/Ap99HomQXhsNFRZZjjurdncDQb67n6xWBeLrnJ5Ho2qsnyVUY9j6A8NMgrARgHYKAAbBWCjAGwUgI0CsFEANgrARgHYKAAbBWCjAGwUgO0bQKhvKN0AQkgAAAAASUVORK5CYII=',
    'base64'
  );
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'smoke.png', mimeType: 'image/png', buffer: smokePng },
    { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]) },
  ]);
  await page.getByText(/1 file skipped:/).waitFor({ timeout: 25000 });
  assert.ok((await page.locator('#root').innerText()).includes('broken.png'),
    'Image to PDF must name skipped files with the reason');
  await page.locator('#pdf-watermark').fill('خفیہ');
  await page.getByRole('button', { name: /Generate & Export PDF \(1 Pages\)/ }).click();
  await page.getByText('PDF Document Ready').waitFor({ timeout: 25000 });
  const imagePdfDownloadPromise = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: /Download toolscresta-converted-document\.pdf/ }).click();
  const imagePdfDownload = await imagePdfDownloadPromise;
  assert.equal(imagePdfDownload.suggestedFilename(), 'toolscresta-converted-document.pdf',
    'Image to PDF download name must use the correct ToolsCresta spelling');
  const imagePdfBytes = readFileSync(await imagePdfDownload.path());
  assert.equal(imagePdfBytes.subarray(0, 5).toString(), '%PDF-', 'Image to PDF output is not a PDF');

  // These deep links must return actual 200 pages, not SEO-hostile 404 fallbacks.
  const qrResponse = await page.goto(rootUrl + 'qr-code-generator/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  assert.equal(qrResponse?.status(), 200);
  await page.waitForSelector('#root header', { timeout: 25000 });
  assert.ok((await page.locator('#root').innerText()).includes('QR'), 'Direct deep link did not render on static fallback');
  for (const [slug, expectedTitle] of [
    ['about', 'About ToolsCresta'],
    ['contact', 'Contact ToolsCresta'],
    ['privacy-policy', 'Privacy Policy'],
    ['terms', 'Terms of Service']
  ]) {
    const response = await page.goto(rootUrl + slug + '/', { waitUntil: 'domcontentloaded', timeout: 25000 });
    assert.equal(response?.status(), 200, slug + ' returned HTTP 404, which blocks indexing');
    await page.waitForSelector('#root header', { timeout: 25000 });
    assert.ok((await page.title()).includes(expectedTitle.split(' ')[0]), 'Missing title for ' + slug);
  }
  // SEO blog phase: the three new guides render with working internal links,
  // and About names the real person behind the site.
  const aboutText = await page.goto(rootUrl + 'about/', { waitUntil: 'domcontentloaded', timeout: 25000 })
    .then(async () => { await page.waitForSelector('#root header', { timeout: 25000 }); return page.locator('#root').innerText(); });
  assert.ok(aboutText.includes('Moavia Hassan'), 'About page must name the person behind ToolsCresta');
  const contactText = await page.goto(rootUrl + 'contact/', { waitUntil: 'domcontentloaded', timeout: 25000 })
    .then(async () => { await page.waitForSelector('#root header', { timeout: 25000 }); return page.locator('#root').innerText(); });
  assert.ok(contactText.includes('support@toolscresta.com'), 'Contact page must show the public support email');
  assert.ok(await page.locator('a[href="mailto:support@toolscresta.com"]').first().isVisible(),
    'Contact page support email must be a mailto link');
  for (const [slug, heading, linkName] of [
    ['how-to-remove-background-from-image-free', 'How to Remove Background From an Image for Free', 'background remover'],
    ['how-to-make-wedding-card-online-free-whatsapp', 'Free Wedding Invitation Maker: Make a Wedding Card Online for WhatsApp', 'wedding card maker'],
    ['how-to-convert-pdf-to-word-online-free', 'How to Convert PDF to Word Online Free (Editable DOCX)', 'PDF to Word converter'],
    ['how-to-convert-jpg-to-pdf-online-free', 'How to Convert JPG to PDF Online Free and Combine Photos Into One PDF', 'JPG to PDF converter'],
    ['how-to-make-whatsapp-qr-code-free', 'WhatsApp QR Code Generator: Let Customers Chat in One Scan', 'QR code generator'],
    ['how-to-ocr-urdu-pdf-online-free', 'OCR PDF Urdu: Turn a Scanned Urdu PDF Into Text Free', 'OCR PDF tool'],
    ['merge-pdf-without-uploading', 'Merge PDF Without Uploading: Combine Files Privately Free', 'merge PDF tool'],
    ['html-to-pdf-urdu-arabic-text', 'HTML to PDF With Urdu and Arabic Text, Free Online', 'HTML to PDF converter'],
    ['compress-image-to-100-kb-online-free', 'How to Compress an Image to 100 KB Online Free', 'free image compressor']
  ]) {
    const response = await page.goto(rootUrl + 'blog/' + slug + '/', { waitUntil: 'domcontentloaded', timeout: 25000 });
    assert.equal(response?.status(), 200, 'Blog guide ' + slug + ' must be indexable');
    await page.getByRole('heading', { name: heading, exact: true }).waitFor({ timeout: 25000 });
    assert.ok(await page.getByRole('link', { name: linkName }).first().isVisible(),
      'Blog guide ' + slug + ' must link to its tool');
    assert.ok(!(await page.locator('#root').innerText()).includes('**'),
      'Blog guide ' + slug + ' leaked raw markdown bold markers');
  }

  // Real Visiting Card Maker interactions and an actual client-side download.
  const aliasResponse = await page.goto(rootUrl + 'visiting-card-maker/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  assert.equal(aliasResponse?.status(), 200, 'Visiting-card-maker alias must not 404');
  await page.getByRole('heading', { name: 'Visiting Card Maker Online Free', exact: true }).waitFor();
  const cardResponse = await page.goto(rootUrl + 'visiting-card-generator/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  assert.equal(cardResponse?.status(), 200, 'Visiting card deep link must be indexable');
  // Current Visiting Card Maker uses tabbed controls instead of legacy input IDs.
  await page.getByRole('heading', { name: 'Visiting Card Maker Online Free', exact: true }).waitFor();
  const selectAfterLabel = (label) => page.locator('label')
    .filter({ hasText: label }).locator('xpath=following-sibling::select[1]');

  await page.getByRole('button', { name: 'Print & Layout', exact: true }).click();
  await selectAfterLabel('Standard Size').selectOption('eu');
  await selectAfterLabel('Heading Font').selectOption('serif');
  await selectAfterLabel('Orientation').selectOption('portrait');
  assert.ok((await page.locator('#root').innerText()).includes('650 × 1004'), 'Portrait layout must change canvas pixel dimensions');
  assert.ok((await page.locator('#root').innerText()).includes('85 × 55 mm'), 'International business card size did not render');

  await page.getByRole('button', { name: 'QR Code', exact: true }).click();
  await selectAfterLabel('QR Foreground Color').selectOption('#1E3A8A');
  assert.equal(await selectAfterLabel('QR Foreground Color').inputValue(), '#1E3A8A',
    'QR foreground color selection did not apply');
  await selectAfterLabel('QR Action Type').selectOption('whatsapp');
  assert.equal(await page.getByRole('switch', { name: 'Toggle QR code on card in QR setup' }).getAttribute('aria-checked'), 'true',
    'WhatsApp QR must show the master QR switch as on');
  assert.ok((await page.locator('#root').innerText()).includes('WhatsApp QR active on card'),
    'WhatsApp QR status must be explicit, not Disabled');
  const imageDownload = page.waitForEvent('download', { timeout: 15000 });
  await page.getByRole('button', { name: /Front JPG/i }).click();
  const jpg = await imageDownload;
  assert.match(jpg.suggestedFilename(), /\.jpg$/i, 'Front JPG button did not download a JPEG');
  const pdfDownload = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: /Print PDF — 300 DPI/i }).click();
  const pdf = await pdfDownload;
  assert.match(pdf.suggestedFilename(), /\.pdf$/i, '2-page PDF button did not download a PDF');
  assert.equal(runtimeErrors.length, 0, 'Browser errors after card exports: ' + JSON.stringify(runtimeErrors));

  // Wedding Card Maker free template, field parsing and real download.
  const weddingResponse = await page.goto(rootUrl + 'wedding-card-maker/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  assert.equal(weddingResponse?.status(), 200, 'Wedding card route must load directly');
  await page.getByRole('heading', { name: 'Wedding Card Maker Online Free', exact: true }).waitFor();
  assert.equal(await page.getByRole('tab', { name: /Wedding Card/ }).getAttribute('aria-selected'), 'true',
    'Wedding route should open the wedding editor');
  // No sample names: prompt and fields start empty, template adds none.
  assert.equal(await page.getByLabel('Prompt').inputValue(), '',
    'Wedding prompt must start empty, with no sample names');
  assert.equal(await page.getByLabel('Couple names').inputValue(), '',
    'Couple names must start empty for the user to write');
  await page.getByRole('button', { name: 'Create Free Template' }).click();
  assert.equal(await page.getByLabel('Couple names').inputValue(), '',
    'Create Free Template must not fill sample names');
  assert.ok((await page.locator('#root').innerText()).includes('write your own name'),
    'Empty template should hint the user to write their own name');
  // The user's own prompt still parses, and typed details survive.
  await page.getByLabel('Prompt').fill('Elegant floral wedding invitation. Date: 20 June 2028. Venue: Test Hall.');
  await page.getByLabel('Couple names').fill('Test Couple Names');
  await page.getByRole('button', { name: 'Create Free Template' }).click();
  assert.equal(await page.getByLabel('Couple names').inputValue(), 'Test Couple Names',
    'Template must keep the names the user wrote');
  assert.equal(await page.getByLabel('Event date', { exact: true }).inputValue(), '20 June 2028',
    'Wedding date from the user prompt must not be lost in parsing');
  // Animated invitation themes: at least six wedding templates with thumbnails.
  const weddingThemes = page.getByRole('group', { name: 'Invitation theme' }).getByRole('button');
  assert.ok(await weddingThemes.count() >= 6, 'Wedding invitation needs at least six themes');
  const weddingDownload = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'PDF', exact: true }).click();
  assert.match((await weddingDownload).suggestedFilename(), /wedding-card\.pdf$/i,
    'Wedding PDF should be a real browser download');

  // Browser back/forward/client navigation must not reuse stale wedding state for birthday.
  await page.evaluate(() => {
    window.history.pushState({}, '', '/tools-website/birthday-card-maker/');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await page.waitForFunction(() => [...document.querySelectorAll('[role="tab"][aria-selected="true"]')]
    .some(tab => tab.textContent?.includes('Birthday Card')));
  assert.equal(await page.getByRole('tab', { name: /Birthday Card/ }).getAttribute('aria-selected'), 'true',
    'Switching routes must reset the card kind to birthday');
  assert.equal(await page.getByLabel('Prompt').inputValue(), '',
    'Birthday prompt must start empty, with no sample names');
  await page.getByRole('button', { name: 'Create Free Template' }).click();
  assert.equal(await page.getByLabel('Birthday person').inputValue(), '',
    'Birthday template must not fill a sample name or inherit wedding names');
  const birthdayThemes = page.getByRole('group', { name: 'Invitation theme' }).getByRole('button');
  assert.ok(await birthdayThemes.count() >= 4, 'Birthday invitation needs at least four themes');
  await page.getByRole('heading', { name: 'Birthday Card Maker Online Free', exact: true }).waitFor();

  const aiResponse = await page.goto(rootUrl + 'ai-card-generator/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  assert.equal(aiResponse?.status(), 200, 'AI card route must load directly');
  await page.getByRole('heading', { name: 'AI Card Generator Online Free', exact: true }).waitFor();
  assert.equal(await page.getByRole('tab', { name: /AI Design/ }).getAttribute('aria-selected'), 'true',
    'AI route should open the AI design tab');
  // V2: AI Card Maker panel is the default view; its fields start empty.
  assert.equal(await page.getByLabel(/Describe your card/).inputValue(), '',
    'AI Card Maker prompt must start empty, with no sample names');
  assert.equal(await page.getByLabel(/Headline \(name \/ greeting\)/).inputValue(), '',
    'AI Card Maker headline must start empty');
  assert.equal(await page.getByRole('tab', { name: 'AI Card', exact: true }).getAttribute('aria-selected'), 'true',
    'AI route should open the AI Card view before Templates');
  // Template editor lives behind the Templates tab in V2.
  await page.getByRole('tab', { name: 'Templates', exact: true }).click();
  // AI Design improvements: style chips add design words only, no sample data.
  assert.equal(await page.getByLabel('Prompt').inputValue(), '',
    'AI prompt must start empty, with no sample names');
  await page.getByRole('group', { name: 'Style suggestion chips' })
    .getByRole('button', { name: 'Minimal corporate' }).click();
  const chipPrompt = await page.getByLabel('Prompt').inputValue();
  assert.ok(chipPrompt.includes('minimal corporate'), 'Style chip must add design direction to the prompt');
  assert.ok(!/Ahmed|Ayesha|Aisha|Sara|1234567/i.test(chipPrompt), 'Style chip must not add sample names');
  assert.equal(await page.getByLabel('Full name').inputValue(), '',
    'Style chip must not fill the name field');
  await page.getByRole('button', { name: 'Create Free Template' }).click();
  assert.equal(await page.getByLabel('Full name').inputValue(), '',
    'Free template from a style-only prompt must not invent a name');
  // Mood, layout and font thumbnail controls in Colors & Style.
  await page.getByRole('button', { name: 'Colors & Style' }).click();
  assert.ok(await page.getByRole('group', { name: 'Card mood' }).getByRole('button').count() >= 6,
    'AI design needs mood presets');
  await page.getByRole('group', { name: 'Card mood' }).getByRole('button', { name: /Playful/ }).click();
  assert.equal(await page.getByRole('group', { name: 'Layout style' })
    .getByRole('button', { name: /Confetti/ }).getAttribute('aria-pressed'), 'true',
    'Playful mood must apply the confetti layout');
  assert.ok(await page.getByRole('group', { name: 'Font style' }).getByRole('button').count() >= 5,
    'AI design needs font style previews');
  assert.ok((await page.locator('#root').innerText()).includes('18 visiting designs'),
    'Design gallery must offer 18 designs per card type');
  const aiDownload = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'PNG', exact: true }).click();
  assert.match((await aiDownload).suggestedFilename(), /visiting-card\.png$/i,
    'AI design PNG should be a real browser download');
  assert.equal(runtimeErrors.length, 0, 'Card maker JavaScript errors: ' + JSON.stringify(runtimeErrors));

  // PDF compressor must state its real limit and honest behaviour
  // (password/corrupt files get clear errors, never fake savings).
  const pdfResponse = await page.goto(rootUrl + 'compress-pdf/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  assert.equal(pdfResponse?.status(), 200);
  await page.waitForSelector('#root header', { timeout: 25000 });
  await page.getByRole('heading', { name: 'Compress PDF Online Free' }).waitFor({ timeout: 25000 });
  const pdfText = await page.locator('#root').innerText();
  assert.ok(pdfText.includes('25 MB'), 'PDF compressor must state its 25 MB limit');
  assert.ok(/text stays selectable/i.test(pdfText), 'PDF compressor must disclose text stays selectable');
  assert.ok(/original is returned unchanged/i.test(pdfText), 'PDF compressor must disclose the unchanged-original fallback');

  // Video compressor must state its real output format and size limit
  // before the user starts (it used to silently produce WebM).
  const videoResponse = await page.goto(rootUrl + 'compress-video/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  assert.equal(videoResponse?.status(), 200);
  await page.waitForSelector('#root header', { timeout: 25000 });
  await page.getByRole('heading', { name: 'Compress Video Online Free' }).waitFor({ timeout: 25000 });
  const videoText = await page.locator('#root').innerText();
  assert.ok(videoText.includes('500 MB'), 'Video compressor must state its 500 MB limit');
  assert.ok(/real time/i.test(videoText), 'Video compressor must disclose real-time encoding');


  // Merge PDF: two real PDFs in, reorder, one combined PDF out with the
  // verified page count; a non-PDF is named and skipped, never silent.
  const mergeResponse = await page.goto(rootUrl + 'merge-pdf/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  assert.equal(mergeResponse?.status(), 200);
  await page.waitForSelector('#root header', { timeout: 25000 });
  await page.getByRole('heading', { name: 'Merge PDF Online Free' }).waitFor({ timeout: 25000 });
  const { PDFDocument: SmokePdf, StandardFonts: SmokeFonts } = await import('pdf-lib');
  const makeSmokePdf = async (label, pages) => {
    const doc = await SmokePdf.create();
    const font = await doc.embedFont(SmokeFonts.Helvetica);
    for (let i = 0; i < pages; i++) {
      doc.addPage([300, 400]).drawText(label + ' page ' + (i + 1), { x: 40, y: 350, size: 14, font });
    }
    return Buffer.from(await doc.save());
  };
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'first.pdf', mimeType: 'application/pdf', buffer: await makeSmokePdf('First', 2) },
    { name: 'second.pdf', mimeType: 'application/pdf', buffer: await makeSmokePdf('Second', 1) },
    { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not a pdf at all') }
  ]);
  await page.getByText('Files to merge (2)').waitFor({ timeout: 25000 });
  const mergeText = await page.locator('#root').innerText();
  assert.ok(mergeText.includes('notes.txt'), 'Merge PDF must name skipped non-PDF files');
  assert.ok(mergeText.includes('3 pages'), 'Merge PDF must show the real total page count');
  await page.getByRole('button', { name: 'Move second.pdf up' }).click();
  await page.getByRole('button', { name: /Merge 2 PDFs into one/ }).click();
  await page.getByText(/Merged PDF ready/).waitFor({ timeout: 25000 });
  const mergeDownload = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'Download Merged PDF' }).click();
  const mergedFile = await mergeDownload;
  assert.equal(mergedFile.suggestedFilename(), 'toolscresta-merged.pdf');
  const mergedPath = await mergedFile.path();
  const { readFileSync: readMerged } = await import('node:fs');
  const mergedDoc = await SmokePdf.load(readMerged(mergedPath));
  assert.equal(mergedDoc.getPageCount(), 3, 'Merged PDF must contain all 3 pages');
  assert.equal(runtimeErrors.length, 0, 'Merge PDF JavaScript errors: ' + JSON.stringify(runtimeErrors));

  // Split PDF: extract pages from a real PDF, then every-page ZIP.
  const splitResponse = await page.goto(rootUrl + 'split-pdf/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  assert.equal(splitResponse?.status(), 200);
  await page.waitForSelector('#root header', { timeout: 25000 });
  await page.getByRole('heading', { name: 'Split PDF Online Free' }).waitFor({ timeout: 25000 });
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'report.pdf', mimeType: 'application/pdf', buffer: await makeSmokePdf('Report', 4) }
  ]);
  await page.getByText(/report\.pdf — 4 pages/).waitFor({ timeout: 25000 });
  await page.getByLabel('Pages to extract').fill('2-3');
  await page.getByRole('button', { name: 'Extract Selected Pages' }).click();
  await page.getByText(/Split PDF ready — 1 file, 2 pages/).waitFor({ timeout: 25000 });
  const extractDownload = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'Download Extracted PDF' }).click();
  const extractedFile = await extractDownload;
  const extractedDoc = await SmokePdf.load(readMerged(await extractedFile.path()));
  assert.equal(extractedDoc.getPageCount(), 2, 'Extracted PDF must contain the 2 chosen pages');
  await page.getByRole('radio', { name: /Every page separate/ }).click();
  await page.getByRole('button', { name: /Split Into 4 Separate PDFs/ }).click();
  await page.getByText(/Split PDF ready — 4 files, 4 pages/).waitFor({ timeout: 25000 });
  const zipDownload = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'Download ZIP of Split PDFs' }).click();
  const zipFile = await zipDownload;
  assert.equal(zipFile.suggestedFilename(), 'toolscresta-split.zip');
  const zipBytes = readMerged(await zipFile.path());
  assert.equal(zipBytes.subarray(0, 2).toString(), 'PK', 'Split download must be a real ZIP');
  assert.equal(runtimeErrors.length, 0, 'Split PDF JavaScript errors: ' + JSON.stringify(runtimeErrors));

  // Rotate PDF: turn selected pages of a real PDF and verify rotation.
  const rotateResponse = await page.goto(rootUrl + 'rotate-pdf/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  assert.equal(rotateResponse?.status(), 200);
  await page.waitForSelector('#root header', { timeout: 25000 });
  await page.getByRole('heading', { name: 'Rotate PDF Online Free' }).waitFor({ timeout: 25000 });
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'scan.pdf', mimeType: 'application/pdf', buffer: await makeSmokePdf('Scan', 3) }
  ]);
  await page.getByText(/scan\.pdf — 3 pages/).waitFor({ timeout: 25000 });
  await page.getByRole('radio', { name: /Selected pages only/ }).click();
  await page.getByLabel('Pages to rotate').fill('2');
  await page.getByRole('button', { name: /Rotate PDF 90/ }).click();
  await page.getByText(/Rotated PDF ready — 1 of 3 pages turned 90/).waitFor({ timeout: 25000 });
  const rotateDownload = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'Download Rotated PDF' }).click();
  const rotatedFile = await rotateDownload;
  assert.equal(rotatedFile.suggestedFilename(), 'scan-rotated.pdf');
  const rotatedDoc = await SmokePdf.load(readMerged(await rotatedFile.path()));
  assert.deepEqual(rotatedDoc.getPages().map(p => p.getRotation().angle), [0, 90, 0],
    'Only the selected page must be rotated');
  assert.equal(runtimeErrors.length, 0, 'Rotate PDF JavaScript errors: ' + JSON.stringify(runtimeErrors));

  // Organize PDF: reorder, delete and rotate pages of a real PDF.
  // Distinct page widths make the downloaded order verifiable.
  const organizeResponse = await page.goto(rootUrl + 'organize-pdf/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  assert.equal(organizeResponse?.status(), 200);
  await page.waitForSelector('#root header', { timeout: 25000 });
  await page.getByRole('heading', { name: 'Organize PDF Online Free' }).waitFor({ timeout: 25000 });
  const organizeSource = await (async () => {
    const doc = await SmokePdf.create();
    const font = await doc.embedFont(SmokeFonts.Helvetica);
    for (let i = 0; i < 4; i++) {
      doc.addPage([300 + i * 10, 400]).drawText('Organize page ' + (i + 1), { x: 40, y: 350, size: 14, font });
    }
    return Buffer.from(await doc.save());
  })();
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'order.pdf', mimeType: 'application/pdf', buffer: organizeSource }
  ]);
  await page.getByText(/order\.pdf — 4 pages/).waitFor({ timeout: 25000 });
  await page.getByRole('button', { name: 'Move page 3 earlier' }).click();
  await page.getByRole('button', { name: 'Move page 3 earlier' }).click();
  await page.getByRole('button', { name: 'Delete page 2' }).click();
  await page.getByRole('button', { name: 'Rotate page 1 90 degrees' }).click();
  await page.getByRole('button', { name: /Create Organized PDF \(3 pages\)/ }).click();
  await page.getByText(/Organized PDF ready — 3 pages, 1 removed/).waitFor({ timeout: 25000 });
  const organizeDownload = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'Download Organized PDF', exact: true }).click();
  const organizedFile = await organizeDownload;
  assert.equal(organizedFile.suggestedFilename(), 'order-organized.pdf');
  const organizedDoc = await SmokePdf.load(readMerged(await organizedFile.path()));
  assert.deepEqual(organizedDoc.getPages().map(pg => pg.getSize().width), [320, 300, 330],
    'Organized PDF must hold pages 3, 1, 4 in that order');
  assert.deepEqual(organizedDoc.getPages().map(pg => pg.getRotation().angle), [0, 90, 0],
    'Only page 1 must be rotated in the organized PDF');
  assert.equal(runtimeErrors.length, 0, 'Organize PDF JavaScript errors: ' + JSON.stringify(runtimeErrors));

  // PDF to Excel: convert a real table PDF and verify XLSX cells.
  const excelResponse = await page.goto(rootUrl + 'pdf-to-excel/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  assert.equal(excelResponse?.status(), 200);
  await page.waitForSelector('#root header', { timeout: 25000 });
  await page.getByRole('heading', { name: 'PDF to Excel Converter Online Free' }).waitFor({ timeout: 25000 });
  const excelSource = await (async () => {
    const doc = await SmokePdf.create();
    const font = await doc.embedFont(SmokeFonts.Helvetica);
    const pg = doc.addPage([612, 792]);
    const rows = [['Item', 'Qty', 'Price'], ['Apples', '5', '1250'], ['Pears', '3', '900']];
    rows.forEach((row, r) => row.forEach((cell, c) =>
      pg.drawText(cell, { x: 50 + c * 150, y: 700 - r * 24, size: 12, font })));
    return Buffer.from(await doc.save());
  })();
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'table.pdf', mimeType: 'application/pdf', buffer: excelSource }
  ]);
  await page.getByText(/Excel file ready — 1 sheet, 3 rows/).waitFor({ timeout: 25000 });
  const excelDownload = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: /Download Excel/ }).click();
  const excelFile = await excelDownload;
  assert.equal(excelFile.suggestedFilename(), 'table.xlsx');
  const excelBytes = readMerged(await excelFile.path());
  assert.equal(excelBytes.subarray(0, 2).toString(), 'PK', 'PDF to Excel download must be a real XLSX zip');
  assert.ok(excelBytes.includes(Buffer.from('Apples')), 'XLSX must contain the table text');
  assert.ok(excelBytes.includes(Buffer.from('<v>1250</v>')), 'XLSX must keep amounts as numeric cells');
  assert.equal(runtimeErrors.length, 0, 'PDF to Excel JavaScript errors: ' + JSON.stringify(runtimeErrors));

  // Excel to PDF: convert a real CSV and verify the PDF download.
  const excelPdfResponse = await page.goto(rootUrl + 'excel-to-pdf/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  assert.equal(excelPdfResponse?.status(), 200);
  await page.waitForSelector('#root header', { timeout: 25000 });
  await page.getByRole('heading', { name: 'Excel to PDF Converter Online Free' }).waitFor({ timeout: 25000 });
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'sales.csv', mimeType: 'text/csv', buffer: Buffer.from('Item,Qty,Price\nApples,5,1250\nPears,3,900\n') }
  ]);
  await page.getByText(/PDF ready — 1 sheet, 3 rows, 1 page/).waitFor({ timeout: 25000 });
  const excelPdfDownload = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'Download PDF', exact: true }).click();
  const excelPdfFile = await excelPdfDownload;
  assert.equal(excelPdfFile.suggestedFilename(), 'sales.pdf');
  const excelPdfDoc = await SmokePdf.load(readMerged(await excelPdfFile.path()));
  assert.equal(excelPdfDoc.getPageCount(), 1, 'Excel to PDF must produce a one-page PDF for a small sheet');
  assert.equal(runtimeErrors.length, 0, 'Excel to PDF JavaScript errors: ' + JSON.stringify(runtimeErrors));

  // Sign PDF: type a signature, place it, download signed PDF.
  const signResponse = await page.goto(rootUrl + 'sign-pdf/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  assert.equal(signResponse?.status(), 200);
  await page.waitForSelector('#root header', { timeout: 25000 });
  await page.getByRole('heading', { name: 'Sign PDF Online Free' }).waitFor({ timeout: 25000 });
  await page.locator('input[type="file"][accept*="pdf"]').setInputFiles([
    { name: 'form.pdf', mimeType: 'application/pdf', buffer: await makeSmokePdf('Form', 2) }
  ]);
  await page.getByText(/form\.pdf — 2 pages/).waitFor({ timeout: 25000 });
  await page.getByRole('button', { name: 'Type signature' }).click();
  await page.getByLabel(/Type your name/).fill('Smoke Signer');
  await page.getByRole('button', { name: /Use typed signature/ }).click();
  await page.getByAltText(/Signature placement/).waitFor({ timeout: 25000 });
  await page.getByRole('button', { name: 'Sign PDF', exact: true }).click();
  await page.getByText(/Signed PDF ready — signature on page 2 of 2/).waitFor({ timeout: 25000 });
  const signDownload = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'Download Signed PDF' }).click();
  const signFile = await signDownload;
  assert.equal(signFile.suggestedFilename(), 'form-signed.pdf');
  const signDoc = await SmokePdf.load(readMerged(await signFile.path()));
  assert.equal(signDoc.getPageCount(), 2, 'Signed PDF must keep both pages');
  assert.equal(runtimeErrors.length, 0, 'Sign PDF JavaScript errors: ' + JSON.stringify(runtimeErrors));

  // OCR PDF: a scanned (image-only, no text layer) PDF must be read by the
  // self-hosted Tesseract engine and produce a searchable PDF + text.
  const ocrPngBase64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1654; canvas.height = 600;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#000000';
    ctx.font = 'bold 92px Arial, sans-serif';
    ctx.fillText('ToolsCresta OCR Test', 80, 180);
    ctx.font = '72px Arial, sans-serif';
    ctx.fillText('Invoice Number 12345', 80, 330);
    ctx.fillText('Scanned document text', 80, 460);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  const ocrDoc = await SmokePdf.create();
  const ocrImage = await ocrDoc.embedPng(Buffer.from(ocrPngBase64, 'base64'));
  const ocrPage = ocrDoc.addPage([595, 842]);
  ocrPage.drawImage(ocrImage, { x: 20, y: 842 - 220, width: 555, height: 201 });
  const ocrResponse = await page.goto(rootUrl + 'ocr-pdf/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  assert.equal(ocrResponse?.status(), 200);
  await page.waitForSelector('#root header', { timeout: 25000 });
  await page.getByRole('heading', { name: 'OCR PDF Online Free' }).waitFor({ timeout: 25000 });
  await page.locator('input[type="file"][accept*="pdf"]').setInputFiles([
    { name: 'scan.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await ocrDoc.save()) }
  ]);
  await page.getByText(/scan\.pdf — 1 page/).waitFor({ timeout: 25000 });
  await page.getByRole('button', { name: 'Run OCR' }).click();
  await page.getByText(/Searchable PDF ready — 1 page read/).waitFor({ timeout: 180000 });
  const ocrText = await page.getByLabel('Recognised OCR text').inputValue();
  assert.match(ocrText, /ToolsCresta/i, 'OCR text must contain the scanned heading: ' + ocrText);
  assert.match(ocrText, /12345/, 'OCR text must contain the scanned number: ' + ocrText);
  const ocrDownload = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'Download Searchable PDF' }).click();
  const ocrFile = await ocrDownload;
  assert.equal(ocrFile.suggestedFilename(), 'scan-ocr.pdf');
  const ocrOut = await SmokePdf.load(readMerged(await ocrFile.path()));
  assert.equal(ocrOut.getPageCount(), 1, 'Searchable PDF must keep the scanned page');
  const ocrTxtDownload = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: /Download Text/ }).click();
  const ocrTxtFile = await ocrTxtDownload;
  assert.equal(ocrTxtFile.suggestedFilename(), 'scan-ocr.txt');
  assert.match(readMerged(await ocrTxtFile.path()).toString('utf8'), /12345/, 'OCR TXT must contain the recognised number');
  assert.equal(runtimeErrors.length, 0, 'OCR PDF JavaScript errors: ' + JSON.stringify(runtimeErrors));

  // PDF to JPG: convert a real PDF and verify ZIP of images.
  const jpgResponse = await page.goto(rootUrl + 'pdf-to-jpg/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  assert.equal(jpgResponse?.status(), 200);
  await page.waitForSelector('#root header', { timeout: 25000 });
  await page.getByRole('heading', { name: 'PDF to JPG Converter Online Free' }).waitFor({ timeout: 25000 });
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'pages.pdf', mimeType: 'application/pdf', buffer: await makeSmokePdf('Pages', 2) }
  ]);
  await page.getByText(/pages\.pdf — 2 pages/).waitFor({ timeout: 25000 });
  await page.getByRole('button', { name: /Convert PDF to JPG/ }).click();
  await page.getByText(/JPG images ready — 2 pages converted/).waitFor({ timeout: 25000 });
  const jpgDownload = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'Download ZIP of JPG Images' }).click();
  const jpgFile = await jpgDownload;
  assert.equal(jpgFile.suggestedFilename(), 'pages-jpg-pages.zip');
  const jpgBytes = readMerged(await jpgFile.path());
  assert.equal(jpgBytes.subarray(0, 2).toString(), 'PK', 'PDF to JPG download must be a real ZIP');
  assert.ok(jpgBytes.includes(Buffer.from([0xff, 0xd8])), 'ZIP must contain JPEG data');
  assert.equal(runtimeErrors.length, 0, 'PDF to JPG JavaScript errors: ' + JSON.stringify(runtimeErrors));

  // Protect + Unlock PDF: real password round-trip in the browser.
  const { PDFDocument: CantooPdf } = await import('@cantoo/pdf-lib');
  const protectResponse = await page.goto(rootUrl + 'protect-pdf/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  assert.equal(protectResponse?.status(), 200);
  await page.waitForSelector('#root header', { timeout: 25000 });
  await page.getByRole('heading', { name: 'Protect PDF Online Free' }).waitFor({ timeout: 25000 });
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'secret.pdf', mimeType: 'application/pdf', buffer: await makeSmokePdf('Secret', 2) }
  ]);
  await page.getByText(/secret\.pdf — 2 pages/).waitFor({ timeout: 25000 });
  await page.getByLabel(/New password/).fill('smoke1234');
  await page.getByLabel(/Type the password again/).fill('smoke1234');
  await page.getByRole('button', { name: 'Protect PDF with Password' }).click();
  await page.getByText(/Protected PDF ready — 2 pages/).waitFor({ timeout: 25000 });
  const protectDownload = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'Download Protected PDF' }).click();
  const protectedFile = await protectDownload;
  assert.equal(protectedFile.suggestedFilename(), 'secret-protected.pdf');
  const protectedBytes = readMerged(await protectedFile.path());
  await assert.rejects(() => CantooPdf.load(protectedBytes, { password: 'wrong' }), /password/i,
    'Protected PDF must refuse a wrong password');
  const openedProtected = await CantooPdf.load(protectedBytes, { password: 'smoke1234' });
  assert.equal(openedProtected.getPageCount(), 2);
  assert.equal(runtimeErrors.length, 0, 'Protect PDF JavaScript errors: ' + JSON.stringify(runtimeErrors));

  const unlockResponse = await page.goto(rootUrl + 'unlock-pdf/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  assert.equal(unlockResponse?.status(), 200);
  await page.waitForSelector('#root header', { timeout: 25000 });
  await page.getByRole('heading', { name: 'Unlock PDF Online Free' }).waitFor({ timeout: 25000 });
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'secret-protected.pdf', mimeType: 'application/pdf', buffer: Buffer.from(protectedBytes) }
  ]);
  await page.getByText(/secret-protected\.pdf — 2 pages, .*password-protected/).waitFor({ timeout: 25000 });
  await page.getByLabel(/Current password/).fill('smoke1234');
  await page.getByRole('main').getByRole('button', { name: 'Unlock PDF', exact: true }).click();
  await page.getByText(/Unlocked PDF ready — 2 pages/).waitFor({ timeout: 25000 });
  const unlockDownload = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'Download Unlocked PDF' }).click();
  const unlockedFile = await unlockDownload;
  const unlockedDoc = await CantooPdf.load(readMerged(await unlockedFile.path()));
  assert.equal(unlockedDoc.isEncrypted, false, 'Unlocked PDF must open without a password');
  assert.equal(unlockedDoc.getPageCount(), 2);
  assert.equal(runtimeErrors.length, 0, 'Unlock PDF JavaScript errors: ' + JSON.stringify(runtimeErrors));


  // PDF to PowerPoint: real PDF -> .pptx with slide images + editable text.
  const pptResponse = await page.goto(rootUrl + 'pdf-to-powerpoint/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  assert.equal(pptResponse?.status(), 200);
  await page.waitForSelector('#root header', { timeout: 25000 });
  await page.getByRole('heading', { name: 'PDF to PowerPoint Converter Online Free' }).waitFor({ timeout: 25000 });
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'deck.pdf', mimeType: 'application/pdf', buffer: await makeSmokePdf('Deck', 2) }
  ]);
  await page.getByText(/PowerPoint ready — 2 slides/).waitFor({ timeout: 25000 });
  const pptDownload = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: /Download PowerPoint/ }).click();
  const pptFile = await pptDownload;
  assert.equal(pptFile.suggestedFilename(), 'deck.pptx');
  const pptBytes = readMerged(await pptFile.path());
  assert.equal(pptBytes.subarray(0, 2).toString(), 'PK', 'PDF to PowerPoint download must be a real PPTX zip');
  assert.ok(pptBytes.includes(Buffer.from('ppt/slides/slide1.xml')), 'PPTX must contain slide parts');
  assert.ok(pptBytes.includes(Buffer.from('Deck')), 'PPTX must contain editable page text');
  assert.equal(runtimeErrors.length, 0, 'PDF to PowerPoint JavaScript errors: ' + JSON.stringify(runtimeErrors));

  // PowerPoint to PDF: feed the generated .pptx back and verify the PDF.
  const pptPdfResponse = await page.goto(rootUrl + 'powerpoint-to-pdf/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  assert.equal(pptPdfResponse?.status(), 200);
  await page.waitForSelector('#root header', { timeout: 25000 });
  await page.getByRole('heading', { name: 'PowerPoint to PDF Converter Online Free' }).waitFor({ timeout: 25000 });
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'deck.pptx', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', buffer: Buffer.from(pptBytes) }
  ]);
  await page.getByText(/PDF ready — 2 slides/).waitFor({ timeout: 25000 });
  const pptPdfDownload = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'Download PDF', exact: true }).click();
  const pptPdfFile = await pptPdfDownload;
  assert.equal(pptPdfFile.suggestedFilename(), 'deck.pdf');
  const pptPdfDoc = await SmokePdf.load(readMerged(await pptPdfFile.path()));
  assert.equal(pptPdfDoc.getPageCount(), 2, 'PowerPoint to PDF must produce one page per slide');
  assert.equal(runtimeErrors.length, 0, 'PowerPoint to PDF JavaScript errors: ' + JSON.stringify(runtimeErrors));

  // Extract Images from PDF: embedded PNG must come out as a PNG download.
  const imgDoc = await SmokePdf.create();
  const imgEmbedded = await imgDoc.embedPng(Buffer.from(ocrPngBase64, 'base64'));
  const imgPage = imgDoc.addPage([595, 842]);
  imgPage.drawImage(imgEmbedded, { x: 20, y: 600, width: 555, height: 201 });
  const extractResponse = await page.goto(rootUrl + 'extract-images-from-pdf/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  assert.equal(extractResponse?.status(), 200);
  await page.waitForSelector('#root header', { timeout: 25000 });
  await page.getByRole('heading', { name: 'Extract Images from PDF Online Free' }).waitFor({ timeout: 25000 });
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'pics.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await imgDoc.save()) }
  ]);
  await page.getByText(/1 image extracted/).waitFor({ timeout: 25000 });
  const imgDownload = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const imgFile = await imgDownload;
  assert.match(imgFile.suggestedFilename(), /^pics-page-1-image-1\.png$/);
  const imgBytes = readMerged(await imgFile.path());
  assert.equal(imgBytes[0], 0x89, 'Extracted image must be a real PNG');
  assert.equal(imgBytes[1], 0x50, 'Extracted image must be a real PNG');
  assert.equal(runtimeErrors.length, 0, 'Extract Images JavaScript errors: ' + JSON.stringify(runtimeErrors));


  // Seven tools: watermark, page numbers, crop, repair (upload -> download).
  for (const [route, heading, ready] of [
    ['watermark-pdf/', 'Watermark PDF Online Free', /Watermark added to 2 pages/],
    ['add-page-numbers/', 'Add Page Numbers to PDF Online Free', /Page numbers added to 2 pages/],
    ['crop-pdf/', 'Crop PDF Online Free', /Cropped 2 pages/],
    ['repair-pdf/', 'Repair PDF Online Free', /Repaired — all 2 pages/]
  ]) {
    const resp = await page.goto(rootUrl + route, { waitUntil: 'domcontentloaded', timeout: 25000 });
    assert.equal(resp?.status(), 200, route);
    await page.waitForSelector('#root header', { timeout: 25000 });
    await page.getByRole('heading', { name: heading }).waitFor({ timeout: 25000 });
    await page.locator('input[type="file"][accept*="pdf"]').first().setInputFiles([
      { name: 'seven.pdf', mimeType: 'application/pdf', buffer: await makeSmokePdf('Seven', 2) }
    ]);
    await page.getByText(ready).waitFor({ timeout: 25000 });
    const dl = page.waitForEvent('download', { timeout: 25000 });
    await page.getByRole('button', { name: 'Download PDF', exact: true }).click();
    const f = await dl;
    const d = await SmokePdf.load(readMerged(await f.path()));
    assert.equal(d.getPageCount(), 2, route + ' output pages');
    assert.equal(runtimeErrors.length, 0, route + ' errors: ' + JSON.stringify(runtimeErrors));
  }

  // HTML to PDF: paste HTML, convert, download.
  await page.goto(rootUrl + 'html-to-pdf/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.getByRole('heading', { name: 'HTML to PDF Converter Online Free' }).waitFor({ timeout: 25000 });
  await page.getByLabel('HTML input').fill('<h1>Smoke Title</h1><p>Hello smoke world</p>');
  await page.getByRole('button', { name: 'Convert to PDF' }).click();
  await page.getByText(/PDF created — 1 page/).waitFor({ timeout: 25000 });
  const htmlDl = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'Download PDF', exact: true }).click();
  const htmlDoc = await SmokePdf.load(readMerged(await (await htmlDl).path()));
  assert.equal(htmlDoc.getPageCount(), 1);

  // Compare PDF: two versions, difference reported.
  await page.goto(rootUrl + 'compare-pdf/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.getByRole('heading', { name: 'Compare PDF Online Free' }).waitFor({ timeout: 25000 });
  const fileInputs = page.locator('input[type="file"]');
  await fileInputs.nth(0).setInputFiles([{ name: 'a.pdf', mimeType: 'application/pdf', buffer: await makeSmokePdf('Alpha', 1) }]);
  await fileInputs.nth(1).setInputFiles([{ name: 'b.pdf', mimeType: 'application/pdf', buffer: await makeSmokePdf('Beta', 1) }]);
  await page.getByRole('button', { name: 'Compare PDFs' }).click();
  await page.getByText(/Differences found on page 1/).waitFor({ timeout: 25000 });

  // Redact PDF: draw a box on the preview, download flattened page.
  await page.goto(rootUrl + 'redact-pdf/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.getByRole('heading', { name: 'Redact PDF Online Free' }).waitFor({ timeout: 25000 });
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'secret.pdf', mimeType: 'application/pdf', buffer: await makeSmokePdf('Secret', 1) }
  ]);
  const preview = page.getByAltText('Preview of page 1');
  await preview.waitFor({ timeout: 25000 });
  const box = await preview.boundingBox();
  await page.mouse.move(box.x + box.width * 0.1, box.y + box.height * 0.05);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.2, { steps: 5 });
  await page.mouse.up();
  await page.getByText(/Boxes: 1/).waitFor({ timeout: 25000 });
  await page.getByRole('button', { name: 'Redact and Download' }).click();
  await page.getByText(/Redacted 1 area on 1 page/).waitFor({ timeout: 25000 });
  const redactDl = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'Download PDF', exact: true }).click();
  const redactDoc = await SmokePdf.load(readMerged(await (await redactDl).path()));
  assert.equal(redactDoc.getPageCount(), 1);
  assert.equal(runtimeErrors.length, 0, 'Seven tools errors: ' + JSON.stringify(runtimeErrors));


  // Image tools: real files in, downloaded outputs reopened and measured
  // (dimensions, byte size and format magic), not just button clicks.
  const makeNoiseImage = async (type, width, height) => {
    const dataUrl = await page.evaluate(([t, w, h]) => {
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d');
      const img = ctx.createImageData(w, h);
      let seed = 42;
      for (let i = 0; i < img.data.length; i += 4) {
        seed = (seed * 1103515245 + 12345) % 2147483648;
        img.data[i] = seed % 256;
        img.data[i + 1] = (seed >> 8) % 256;
        img.data[i + 2] = (seed >> 16) % 256;
        img.data[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      return canvas.toDataURL(t, 0.95);
    }, [type, width, height]);
    return Buffer.from(dataUrl.split(',')[1], 'base64');
  };
  const pngSize = buf => ({ width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) });

  // Compressor: target-size mode must land at or under the target.
  await page.goto(rootUrl + 'image-compressor/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.getByRole('heading', { name: 'Image Compressor Online Free', exact: true }).waitFor({ timeout: 25000 });
  await page.getByRole('heading', { name: 'Was this tool helpful?' }).waitFor({ timeout: 25000 });
  const noiseJpg = await makeNoiseImage('image/jpeg', 800, 600);
  assert.ok(noiseJpg.length > 60 * 1024, 'Noise JPEG fixture too small: ' + noiseJpg.length);
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'photo.jpg', mimeType: 'image/jpeg', buffer: noiseJpg },
  ]);
  await page.getByText('800×600').first().waitFor({ timeout: 25000 });
  await page.getByRole('radio', { name: /Target size/ }).click();
  await page.getByLabel(/Compress each image to under/).fill('30');
  await page.getByRole('button', { name: 'Compress image' }).click();
  await page.getByText('1 image ready').waitFor({ timeout: 25000 });
  const compressDl = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const compressed = await compressDl;
  assert.equal(compressed.suggestedFilename(), 'photo-compressed.jpg');
  const compressedBytes = readFileSync(await compressed.path());
  assert.equal(compressedBytes[0], 0xff, 'Compressed output is not a JPEG');
  assert.equal(compressedBytes[1], 0xd8, 'Compressed output is not a JPEG');
  assert.ok(compressedBytes.length <= 30 * 1024,
    'Target-size compression missed 30 KB: ' + compressedBytes.length);
  assert.ok(compressedBytes.length < noiseJpg.length, 'Compressed output did not shrink');

  // Resizer: locked aspect from width only, output dimensions verified.
  await page.goto(rootUrl + 'image-resizer/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.getByRole('heading', { name: 'Image Resizer Online Free', exact: true }).waitFor({ timeout: 25000 });
  const noisePng = await makeNoiseImage('image/png', 800, 600);
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'pic.png', mimeType: 'image/png', buffer: noisePng },
  ]);
  await page.getByText('800×600').first().waitFor({ timeout: 25000 });
  await page.getByLabel('Width (px)').fill('400');
  await page.getByRole('button', { name: 'Resize image' }).click();
  await page.getByText('1 image ready').waitFor({ timeout: 25000 });
  assert.ok((await page.locator('#root').innerText()).includes('800×600 → 400×300'),
    'Resizer must report real before/after dimensions');
  const resizeDl = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const resized = await resizeDl;
  assert.equal(resized.suggestedFilename(), 'pic-resized.png');
  const resizedBytes = readFileSync(await resized.path());
  assert.deepEqual(pngSize(resizedBytes), { width: 400, height: 300 },
    'Resized PNG dimensions are wrong');

  // Converter: PNG -> WebP magic verified; JPG choice warns on transparency.
  await page.goto(rootUrl + 'image-converter/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.getByRole('heading', { name: 'JPG PNG WebP Converter Online Free', exact: true }).waitFor({ timeout: 25000 });
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'pic.png', mimeType: 'image/png', buffer: noisePng },
  ]);
  await page.getByText('800×600').first().waitFor({ timeout: 25000 });
  await page.getByRole('radio', { name: /Convert to JPG/ }).click();
  await page.getByText(/Transparency warning/).waitFor({ timeout: 25000 });
  await page.getByRole('radio', { name: /Convert to WebP/ }).click();
  await page.getByRole('button', { name: 'Convert to WEBP' }).click();
  await page.getByText('1 image ready').waitFor({ timeout: 25000 });
  const convertDl = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const converted = await convertDl;
  assert.equal(converted.suggestedFilename(), 'pic.webp');
  const convertedBytes = readFileSync(await converted.path());
  assert.equal(convertedBytes.subarray(0, 4).toString(), 'RIFF', 'Converted output is not WebP');
  assert.equal(convertedBytes.subarray(8, 12).toString(), 'WEBP', 'Converted output is not WebP');
  assert.equal(runtimeErrors.length, 0, 'Image tools errors: ' + JSON.stringify(runtimeErrors));


  // Scan to PDF: a page photographed on a dark table must auto-crop,
  // enhance and download a real PDF; ID mode pairs front/back on one page.
  await page.goto(rootUrl + 'scan-to-pdf/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.getByRole('heading', { name: 'Scan to PDF Online Free', exact: true }).waitFor({ timeout: 25000 });
  const makeScanPhoto = async (label) => {
    const dataUrl = await page.evaluate((text) => {
      const canvas = document.createElement('canvas');
      canvas.width = 900; canvas.height = 700;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#3a3f4a'; ctx.fillRect(0, 0, 900, 700); // dark table
      ctx.fillStyle = '#e8e4d8'; ctx.fillRect(180, 90, 540, 520); // shadowed page
      ctx.fillStyle = '#222222'; ctx.font = 'bold 34px sans-serif';
      ctx.fillText(text, 230, 170);
      for (let y = 230; y < 560; y += 42) ctx.fillRect(230, y, 440, 9);
      return canvas.toDataURL('image/jpeg', 0.92);
    }, label);
    return Buffer.from(dataUrl.split(',')[1], 'base64');
  };
  await page.getByLabel('Upload document photos').setInputFiles([
    { name: 'notes-front.jpg', mimeType: 'image/jpeg', buffer: await makeScanPhoto('FRONT PAGE') },
    { name: 'notes-back.jpg', mimeType: 'image/jpeg', buffer: await makeScanPhoto('BACK PAGE') },
  ]);
  await page.getByText('2 pages', { exact: false }).first().waitFor({ timeout: 25000 });
  assert.ok((await page.locator('#root').innerText()).includes('auto-cropped'),
    'Scan page edge was not auto-cropped');
  // Corner handles: open the editor, four 44px handles must exist.
  await page.getByRole('button', { name: 'Adjust corners' }).first().click();
  await page.getByRole('button', { name: 'Drag corner 1 of page 1' }).waitFor({ timeout: 25000 });
  assert.equal(await page.getByRole('button', { name: /Drag corner \d of page 1/ }).count(), 4);
  await page.getByRole('button', { name: 'Done — corners set' }).click();
  await page.getByRole('slider', { name: 'Brightness', exact: true }).fill('10');
  await page.getByRole('slider', { name: 'Contrast', exact: true }).fill('10');
  // Per-page JPG download is a real JPEG.
  const pageJpgDl = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'Download page 1 as JPG' }).click();
  const pageJpg = await pageJpgDl;
  assert.equal(pageJpg.suggestedFilename(), 'scanned-document-page-1.jpg');
  const pageJpgBytes = readFileSync(await pageJpg.path());
  assert.equal(pageJpgBytes[0], 0xff, 'Scan page JPG is not a JPEG');
  assert.equal(pageJpgBytes[1], 0xd8, 'Scan page JPG is not a JPEG');
  // Document name drives the PDF file name.
  await page.getByLabel('Document name').fill('admission form');
  const scanDl = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: /Download PDF \(2 pages\)/ }).click();
  const scanned = await scanDl;
  assert.equal(scanned.suggestedFilename(), 'admission-form.pdf');
  const scannedBytes = readFileSync(await scanned.path());
  assert.equal(scannedBytes.subarray(0, 4).toString(), '%PDF', 'Scan output is not a PDF');
  assert.ok(scannedBytes.length > 5000, 'Scan PDF suspiciously small: ' + scannedBytes.length);
  await page.getByText(/2 scans became a 2-page PDF/).waitFor({ timeout: 25000 });
  // ID card mode: the same two scans pair onto one page.
  await page.getByRole('radio', { name: /ID card/ }).click();
  const idDl = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: /Download PDF \(2 pages\)/ }).click();
  const idScan = await idDl;
  assert.equal(idScan.suggestedFilename(), 'admission-form.pdf');
  await page.getByText(/2 scans became a 1-page PDF/).waitFor({ timeout: 25000 });
  // Wrong file type is refused with a plain reason, not a silent skip.
  await page.getByLabel('Upload document photos').setInputFiles([
    { name: 'notes.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 fake') },
  ]);
  await page.getByText(/not an image/).waitFor({ timeout: 25000 });
  assert.equal(runtimeErrors.length, 0, 'Scan to PDF errors: ' + JSON.stringify(runtimeErrors));

  // AI Summarizer + Chat with PDF (split tools): text is extracted in the
  // browser from a real PDF, only excerpts go to /api/ai/* (mocked here,
  // with a fake Turnstile), summary + chat answer render with citations.
  const { PDFDocument, StandardFonts } = await import('pdf-lib');
  const aiDoc = await PDFDocument.create();
  const aiFont = await aiDoc.embedFont(StandardFonts.Helvetica);
  for (const line of [
    'The refund policy allows returns within 30 days of purchase with a receipt.',
    'Delivery takes five working days and shipping is free over 50 dollars.',
  ]) {
    const pg = aiDoc.addPage([595, 842]);
    pg.drawText(line, { x: 50, y: 780, size: 12, font: aiFont });
    pg.drawText(line, { x: 50, y: 750, size: 12, font: aiFont });
    pg.drawText(line, { x: 50, y: 720, size: 12, font: aiFont });
  }
  const aiPdfBytes = await aiDoc.save();
  let aiRequest = null;
  await page.route('**/api/integrations/status', route => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ turnstileSiteKey: 'smoke-test-key', chatEnabled: true, pdfAiEnabled: true }),
  }));
  await page.route('https://challenges.cloudflare.com/**', route => route.fulfill({
    contentType: 'application/javascript',
    body: "window.turnstile={render:(el,opts)=>{setTimeout(()=>opts.callback('smoke-token-1234567890'),10);return 'w1';},remove:()=>{},reset:()=>{}};",
  }));
  await page.route('**/api/ai/*', async route => {
    aiRequest = JSON.parse(route.request().postData() || '{}');
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        success: true, remaining: aiRequest.mode === 'chat' ? 9 : 4,
        reply: aiRequest.mode === 'chat'
          ? 'Returns are allowed within 30 days with a receipt [p. 1].'
          : 'Overview: refunds within 30 days [p. 1]; delivery in five working days [p. 2].',
      }),
    });
  });
  // Old combined URL redirects to the summarizer.
  await page.goto(rootUrl + 'ai-pdf-summarizer/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.waitForURL(/ai-summarizer\/$/, { timeout: 25000 });
  await page.getByRole('heading', { name: 'AI Summarizer Online Free', exact: true }).waitFor({ timeout: 25000 });
  // Pasted-text summary first (no file needed).
  await page.getByLabel('Text to summarize').fill(
    'The refund policy allows returns within 30 days of purchase with a receipt. '.repeat(4));
  await page.getByText('Verification complete.').waitFor({ timeout: 25000 });
  await page.getByRole('button', { name: 'Summarize', exact: true }).click();
  await page.getByText(/Overview: refunds within 30 days/).waitFor({ timeout: 25000 });
  assert.equal(aiRequest.mode, 'summarize');
  assert.equal(aiRequest.source, 'text');
  await page.getByText(/Free summaries left today: 4/).waitFor({ timeout: 25000 });
  // PDF summary: page-marked excerpts, never raw PDF bytes.
  await page.getByRole('button', { name: 'PDF file' }).click();
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'policy.pdf', mimeType: 'application/pdf', buffer: Buffer.from(aiPdfBytes) },
  ]);
  await page.getByText(/2 pages, .*characters of text/).waitFor({ timeout: 25000 });
  await page.getByText('Verification complete.').waitFor({ timeout: 25000 });
  await page.getByRole('button', { name: 'Summarize', exact: true }).click();
  await page.getByText(/Overview: refunds within 30 days/).waitFor({ timeout: 25000 });
  assert.equal(aiRequest.mode, 'summarize');
  assert.ok(aiRequest.text.includes('[Page 1]') && aiRequest.text.includes('refund policy'),
    'AI request must carry page-marked excerpts, got: ' + String(aiRequest.text).slice(0, 200));
  assert.ok(!aiRequest.text.includes('%PDF'), 'Raw PDF bytes must never be sent to the AI endpoint');
  await page.getByText(/Free summaries left today: 4/).waitFor({ timeout: 25000 });
  // Chat with PDF is its own page/tool now.
  await page.goto(rootUrl + 'chat-with-pdf/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.getByRole('heading', { name: 'Chat with PDF Online Free', exact: true }).waitFor({ timeout: 25000 });
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'policy.pdf', mimeType: 'application/pdf', buffer: Buffer.from(aiPdfBytes) },
  ]);
  await page.getByText(/2 pages, .*characters of text/).waitFor({ timeout: 25000 });
  await page.getByText('Verification complete.').waitFor({ timeout: 25000 });
  await page.getByLabel('Ask a question about this PDF').fill('What is the refund policy?');
  await page.getByRole('button', { name: 'Ask', exact: true }).click();
  await page.getByText(/Returns are allowed within 30 days with a receipt/).waitFor({ timeout: 25000 });
  assert.equal(aiRequest.mode, 'chat');
  assert.equal(aiRequest.question, 'What is the refund policy?');
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  assert.equal(runtimeErrors.length, 0, 'AI Summarizer/Chat errors: ' + JSON.stringify(runtimeErrors));

  // HEIC to JPG: a real HEIC photo (CC0 sample, 320x427, base64 fixture
  // because this repo is updated through a text-only API) must decode in
  // the browser and download as a real JPG at the same dimensions; a JPG
  // renamed to .heic must be refused plainly.
  await page.goto(rootUrl + 'heic-to-jpg/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.getByRole('heading', { name: 'HEIC to JPG Converter Online Free', exact: true }).waitFor({ timeout: 25000 });
  const heicBytes = Buffer.from(
    readFileSync(resolve('scripts/fixtures/heic-tiny-320x427.base64.txt'), 'utf8').replace(/\s/g, ''),
    'base64',
  );
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'IMG_4021.heic', mimeType: 'image/heic', buffer: heicBytes },
    { name: 'IMG_4022.heif', mimeType: 'image/heif', buffer: heicBytes },
  ]);
  await page.getByText('2 photos selected').waitFor({ timeout: 25000 });
  await page.getByRole('button', { name: 'Convert 2 photos to JPG' }).click();
  await page.getByText('2 JPGs ready').waitFor({ timeout: 60000 });
  assert.ok((await page.locator('#root').innerText()).includes('320×427'),
    'HEIC result must report the real decoded dimensions');
  const heicDl = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'Download', exact: true }).first().click();
  const heicJpg = await heicDl;
  assert.equal(heicJpg.suggestedFilename(), 'IMG_4021.jpg');
  const heicJpgBytes = readFileSync(await heicJpg.path());
  assert.equal(heicJpgBytes[0], 0xff, 'HEIC output is not a JPEG');
  assert.equal(heicJpgBytes[1], 0xd8, 'HEIC output is not a JPEG');
  assert.ok(heicJpgBytes.length > 5000, 'HEIC JPG suspiciously small: ' + heicJpgBytes.length);
  const heicZipDl = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: /Download all 2 JPGs \(ZIP\)/ }).click();
  const heicZip = await heicZipDl;
  assert.equal(heicZip.suggestedFilename(), 'toolscresta-heic-converted.zip');
  const heicZipBytes = readFileSync(await heicZip.path());
  assert.equal(heicZipBytes.subarray(0, 2).toString(), 'PK', 'HEIC batch output is not a ZIP');
  assert.ok((await page.locator('#root').innerText()).includes('before'),
    'HEIC results must show before/after sizes');
  // PNG output: real PNG magic bytes.
  await page.getByRole('button', { name: /PNG — lossless/ }).click();
  await page.getByRole('button', { name: 'Convert 2 photos to PNG' }).click();
  await page.getByText('2 PNGs ready').waitFor({ timeout: 60000 });
  const heicPngDl = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'Download', exact: true }).first().click();
  const heicPng = await heicPngDl;
  assert.equal(heicPng.suggestedFilename(), 'IMG_4021.png');
  const heicPngBytes = readFileSync(await heicPng.path());
  assert.deepEqual([...heicPngBytes.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47],
    'HEIC PNG output is not a PNG');
  // A JPG renamed to .heic is refused with a plain reason.
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'fake.heic', mimeType: 'image/heic', buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1, 1, 0, 0, 1]) },
  ]);
  await page.getByText(/not HEIC\/HEIF/).waitFor({ timeout: 25000 });
  assert.equal(runtimeErrors.length, 0, 'HEIC to JPG errors: ' + JSON.stringify(runtimeErrors));

  // PDF to Text + Fill PDF Form (Phase 1): real PDFs generated here, filled
  // and extracted in the browser, downloads reopened and checked.
  const smokeDoc = await PDFDocument.create();
  const smokeFont = await smokeDoc.embedFont(StandardFonts.Helvetica);
  const smokePage = smokeDoc.addPage([612, 792]);
  smokePage.drawText('Admission Form', { x: 50, y: 730, size: 18, font: smokeFont });
  smokePage.drawText('Name:', { x: 50, y: 690, size: 12, font: smokeFont });
  smokePage.drawText('Smoke extraction line', { x: 50, y: 650, size: 12, font: smokeFont });
  const smokeForm = smokeDoc.getForm();
  const smokeName = smokeForm.createTextField('student.name');
  smokeName.addToPage(smokePage, { x: 110, y: 682, width: 240, height: 20, font: smokeFont });
  const smokeAgree = smokeForm.createCheckBox('student.agree');
  smokeAgree.addToPage(smokePage, { x: 110, y: 636, width: 16, height: 16 });
  smokeDoc.addPage([612, 792]).drawText('Second page words', { x: 50, y: 720, size: 12, font: smokeFont });
  const smokeFormBytes = Buffer.from(await smokeDoc.save());
  const blankDoc = await PDFDocument.create();
  blankDoc.addPage([612, 792]);
  const blankBytes = Buffer.from(await blankDoc.save());

  await page.goto(rootUrl + 'pdf-to-text/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.getByRole('heading', { name: 'PDF to Text Converter Online Free', exact: true }).waitFor({ timeout: 25000 });
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'admission.pdf', mimeType: 'application/pdf', buffer: smokeFormBytes },
  ]);
  await page.getByText(/2 pages/).first().waitFor({ timeout: 25000 });
  await page.getByLabel('Pages to extract').fill('1');
  await page.getByRole('button', { name: 'Extract text' }).click();
  await page.getByText(/Text extracted from 1 page/).waitFor({ timeout: 25000 });
  const extracted = await page.locator('#pdf-text-result').inputValue();
  assert.ok(extracted.includes('Smoke extraction line'), 'PDF to Text lost the page text: ' + extracted.slice(0, 200));
  assert.ok(extracted.includes('— Page 1 —'), 'PDF to Text must mark pages');
  assert.ok(!extracted.includes('Second page words'), 'Page range 1 must not include page 2');
  const txtDl = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'Download .txt' }).click();
  const txtFile = await txtDl;
  assert.equal(txtFile.suggestedFilename(), 'admission.txt');
  assert.ok(readFileSync(await txtFile.path(), 'utf8').includes('Smoke extraction line'),
    'Downloaded TXT does not contain the extracted text');
  // Scanned/blank PDF: honest message + OCR link, not an empty box.
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'scan.pdf', mimeType: 'application/pdf', buffer: blankBytes },
  ]);
  await page.getByRole('button', { name: 'Extract text' }).click();
  await page.getByText('This looks like a scanned PDF').waitFor({ timeout: 25000 });
  assert.ok(await page.getByRole('link', { name: /Open OCR PDF/ }).isVisible(), 'Scanned PDF must link to OCR PDF');
  assert.equal(runtimeErrors.length, 0, 'PDF to Text errors: ' + JSON.stringify(runtimeErrors));

  await page.goto(rootUrl + 'fill-pdf-form/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.getByRole('heading', { name: 'Fill PDF Form Online Free', exact: true }).waitFor({ timeout: 25000 });
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'admission.pdf', mimeType: 'application/pdf', buffer: smokeFormBytes },
  ]);
  await page.getByText(/2 fillable fields found/).waitFor({ timeout: 25000 });
  await page.locator('input[aria-label="student.name"]').last().fill('Ali Raza');
  await page.locator('input[aria-label="student.agree"]').last().check();
  const pageImg = page.getByAltText(/Page 1 of admission\.pdf/);
  await pageImg.waitFor({ timeout: 25000 });
  // Click-anywhere English text, Urdu text, a tick and a date; undo the date.
  await pageImg.click({ position: { x: 90, y: 430 } });
  await page.locator('#fill-ann-text').fill('Smoke anywhere');
  await pageImg.click({ position: { x: 90, y: 500 } });
  await page.locator('#fill-ann-text').fill('علی رضا');
  await page.getByRole('button', { name: 'Tick mark' }).click();
  await pageImg.click({ position: { x: 320, y: 430 } });
  await page.getByRole('button', { name: "Today's date" }).click();
  await pageImg.click({ position: { x: 320, y: 500 } });
  await page.getByRole('button', { name: 'Undo' }).click();
  await page.getByRole('button', { name: 'Preview filled PDF' }).click();
  await page.getByRole('button', { name: 'Edit again' }).waitFor({ timeout: 25000 });
  const filledDl = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'Download filled PDF' }).click();
  const filledFile = await filledDl;
  assert.equal(filledFile.suggestedFilename(), 'admission-filled.pdf');
  const filledBytes = readFileSync(await filledFile.path());
  assert.equal(filledBytes.subarray(0, 4).toString(), '%PDF', 'Filled download is not a PDF');
  const reopened = await PDFDocument.load(filledBytes);
  assert.equal(reopened.getPageCount(), 2, 'Filled PDF page count changed');
  assert.equal(reopened.getForm().getFields().length, 0, 'Filled fields must be flattened');
  assert.ok(filledBytes.includes(Buffer.from('Ali Raza')) || filledBytes.length > smokeFormBytes.length,
    'Filled PDF does not look filled');
  assert.equal(runtimeErrors.length, 0, 'Fill PDF Form errors: ' + JSON.stringify(runtimeErrors));

  // 360px mobile: neither new tool may scroll sideways.
  await page.setViewportSize({ width: 360, height: 740 });
  for (const slug of ['pdf-to-text', 'fill-pdf-form']) {
    await page.goto(rootUrl + slug + '/', { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForTimeout(600);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 1, slug + ' overflows a 360px viewport by ' + overflow + 'px');
  }
  await page.setViewportSize({ width: 1365, height: 900 });
  // Phase 1 calculators + password + word counter at 360px: every page
  // renders its worked-example result live, with no horizontal scroll and
  // never a NaN/Infinity answer (plan sections 3B, 4.4-4.6).
  await page.setViewportSize({ width: 360, height: 800 });
  const phase1Expectations = [
    ['calculators', 'Percentage Calculator'],
    ['percentage-calculator', '80%'],
    ['gpa-calculator', '3.39'],
    ['cgpa-calculator', '3.37'],
    ['bmi-calculator', '22.9'],
    ['emi-calculator', '22,244'],
    ['discount-calculator', 'Final price: 3,500'],
    ['tip-calculator', '1,100 per person'],
    ['date-difference-calculator', '73 days'],
    ['time-calculator', '4 hr 15 min'],
    ['unit-converter', '152.4'],
    ['scientific-calculator', '0.5'],
    ['fraction-calculator', '5/6'],
    ['average-calculator', 'Average: 25'],
    ['interest-calculator', 'Total: 121,000'],
    ['password-generator', 'Strength:'],
    ['word-counter', 'Words'],
  ];
  for (const [slug, expected] of phase1Expectations) {
    await page.goto(rootUrl + slug + '/', { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.locator('#root h1').first().waitFor({ timeout: 25000 });
    await page.waitForFunction(
      text => document.querySelector('#root')?.innerText.includes(text),
      expected, { timeout: 25000 });
    const bodyText = await page.locator('#root').innerText();
    assert.ok(!/\bNaN\b|\bInfinity\b/.test(bodyText), slug + ' shows NaN/Infinity');
    const overflow = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(overflow <= 1, slug + ' horizontal overflow at 360px: ' + overflow + 'px');
  }
  // Age worked example needs its fixed dates.
  await page.goto(rootUrl + 'age-calculator/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.getByLabel('Date of birth').fill('2005-03-15');
  await page.getByLabel('Age on date').fill('2027-01-02');
  await page.getByText('21 years, 9 months, 18 days').waitFor({ timeout: 25000 });
  // Invalid input gives a plain message, never NaN.
  await page.goto(rootUrl + 'percentage-calculator/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.getByLabel(/Whole/).fill('0');
  await page.getByText(/Enter both numbers/).waitFor({ timeout: 25000 });
  assert.ok(!(await page.locator('#root').innerText()).includes('NaN'), 'percentage invalid input shows NaN');
  // Passwords: five options, chosen length, copy buttons present.
  await page.goto(rootUrl + 'password-generator/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.waitForFunction(() => document.querySelectorAll('#root code').length === 5, null, { timeout: 25000 });
  const passwordLengths = await page.evaluate(() =>
    [...document.querySelectorAll('#root code')].map(el => el.textContent.length));
  assert.deepEqual(passwordLengths, [16, 16, 16, 16, 16]);
  // Word counter live counts + density from the sample text.
  await page.goto(rootUrl + 'word-counter/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.getByRole('button', { name: 'Load sample text' }).click();
  await page.getByRole('heading', { name: /Keyword density/ }).waitFor({ timeout: 25000 });
  // Mobile menu: search finds GPA, accordion lists calculators at 44px rows.
  await page.goto(rootUrl, { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.getByRole('button', { name: 'Toggle navigation menu' }).click();
  await page.getByPlaceholder('Search tools — try GPA…').fill('gpa');
  await page.getByRole('button', { name: 'GPA Calculator', exact: true }).waitFor({ timeout: 25000 });
  await page.getByPlaceholder('Search tools — try GPA…').fill('');
  await page.getByRole('button', { name: 'Calculators', exact: true }).click();
  const calcRow = page.getByRole('button', { name: 'Percentage Calculator', exact: true });
  await calcRow.waitFor({ timeout: 25000 });
  const rowHeight = await calcRow.evaluate(el => el.getBoundingClientRect().height);
  assert.ok(rowHeight >= 44, 'mobile calculator row under 44px: ' + rowHeight);
  await page.setViewportSize({ width: 1365, height: 900 });
  assert.equal(runtimeErrors.length, 0, 'Phase 1 calculator errors: ' + JSON.stringify(runtimeErrors));


  // ---- Phase 2 tools (plan 5.1-5.6): real files end to end ----
  // Fixtures are generated in the browser (canvas + MediaRecorder), so CI
  // needs no binary test files and every conversion runs on a real file.
  await page.setViewportSize({ width: 360, height: 800 });
  for (const slug of ['video-to-mp3', 'trim-video', 'resize-video', 'video-to-gif',
    'passport-photo-maker', 'image-to-text', 'pdf-to-markdown', 'text-to-speech', 'magic-eraser', 'ai-upscaler', 'ai-paraphraser', 'grammar-checker', 'audio-to-text', 'translate-pdf']) {
    await page.goto(rootUrl + slug + '/', { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.locator('#root h1').first().waitFor({ timeout: 25000 });
    await page.getByRole('heading', { name: 'Quick answer', exact: true }).waitFor({ timeout: 25000 });
    const overflow = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(overflow <= 1, slug + ' horizontal overflow at 360px: ' + overflow + 'px');
  }
  // Mobile menu search finds a Phase 2 tool.
  await page.goto(rootUrl, { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.getByRole('button', { name: 'Toggle navigation menu' }).click();
  await page.getByPlaceholder('Search tools — try GPA…').fill('gif');
  await page.locator('header').getByRole('button', { name: 'Video to GIF Maker', exact: true }).waitFor({ timeout: 25000 });
  await page.setViewportSize({ width: 1365, height: 900 });

  const phase2Fixtures = await page.evaluate(async () => {
    const toBase64 = async (blob) => {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let binary = '';
      for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      }
      return btoa(binary);
    };
    // Real 2.5s video with sound: moving canvas + 440 Hz tone.
    const canvas = document.createElement('canvas');
    canvas.width = 320; canvas.height = 240;
    const ctx = canvas.getContext('2d');
    const stream = canvas.captureStream(15);
    const audioCtx = new AudioContext();
    const oscillator = audioCtx.createOscillator();
    oscillator.frequency.value = 440;
    const destination = audioCtx.createMediaStreamDestination();
    oscillator.connect(destination);
    oscillator.start();
    destination.stream.getAudioTracks().forEach(track => stream.addTrack(track));
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
    const chunks = [];
    recorder.ondataavailable = event => chunks.push(event.data);
    const started = performance.now();
    const draw = () => {
      const t = (performance.now() - started) / 1000;
      ctx.fillStyle = '#14532d'; ctx.fillRect(0, 0, 320, 240);
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.arc(40 + t * 90, 120, 34, 0, Math.PI * 2); ctx.fill();
      if (t < 2.6) requestAnimationFrame(draw);
    };
    draw();
    recorder.start(200);
    await new Promise(done => setTimeout(done, 2500));
    const videoBlob = await new Promise(done => {
      recorder.onstop = () => done(new Blob(chunks, { type: 'video/webm' }));
      recorder.stop();
    });
    oscillator.stop();
    await audioCtx.close();

    // Portrait-style photo for the passport maker.
    const photo = document.createElement('canvas');
    photo.width = 800; photo.height = 1000;
    const pctx = photo.getContext('2d');
    pctx.fillStyle = '#ffffff'; pctx.fillRect(0, 0, 800, 1000);
    pctx.fillStyle = '#1e3a8a'; pctx.fillRect(180, 700, 440, 300);
    pctx.fillStyle = '#e8b48c';
    pctx.beginPath(); pctx.ellipse(400, 430, 170, 220, 0, 0, Math.PI * 2); pctx.fill();
    pctx.fillStyle = '#111827';
    pctx.beginPath(); pctx.ellipse(400, 250, 175, 90, 0, Math.PI, Math.PI * 2); pctx.fill();
    const photoBlob = await new Promise(done => photo.toBlob(done, 'image/png'));

    // Clear printed text for OCR.
    const text = document.createElement('canvas');
    text.width = 1400; text.height = 420;
    const tctx = text.getContext('2d');
    tctx.fillStyle = '#ffffff'; tctx.fillRect(0, 0, 1400, 420);
    tctx.fillStyle = '#000000';
    tctx.font = 'bold 84px Arial, sans-serif';
    tctx.fillText('ToolsCresta OCR test', 60, 150);
    tctx.font = '64px Arial, sans-serif';
    tctx.fillText('Invoice number 12345', 60, 300);
    const textBlob = await new Promise(done => text.toBlob(done, 'image/png'));

    return {
      video: await toBase64(videoBlob),
      photo: await toBase64(photoBlob),
      textImage: await toBase64(textBlob),
    };
  });
  const phase2Video = Buffer.from(phase2Fixtures.video, 'base64');
  assert.ok(phase2Video.length > 10000, 'generated smoke video is suspiciously small');

  const downloadBytes = async (download) => {
    const path = await download.path();
    assert.ok(path, 'download produced no file');
    return readFileSync(path);
  };
  const jpegSize = (bytes) => {
    let offset = 2;
    while (offset < bytes.length - 9) {
      if (bytes[offset] !== 0xff) break;
      const marker = bytes[offset + 1];
      const length = bytes.readUInt16BE(offset + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { height: bytes.readUInt16BE(offset + 5), width: bytes.readUInt16BE(offset + 7) };
      }
      offset += 2 + length;
    }
    return null;
  };

  // Video to MP3: FFmpeg.wasm lazy-loads, converts, downloads a real MP3.
  await page.goto(rootUrl + 'video-to-mp3/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.locator('input[type="file"]').setInputFiles(
    { name: 'smoke.webm', mimeType: 'video/webm', buffer: phase2Video });
  await page.getByRole('button', { name: 'Convert to MP3' }).click();
  const mp3DownloadButton = page.getByRole('button', { name: /Download .*\.mp3/ });
  await mp3DownloadButton.waitFor({ timeout: 180000 });
  const mp3Promise = page.waitForEvent('download', { timeout: 25000 });
  await mp3DownloadButton.click();
  const mp3Bytes = await downloadBytes(await mp3Promise);
  assert.ok(mp3Bytes.length > 5000, 'MP3 download too small: ' + mp3Bytes.length);
  assert.ok(mp3Bytes.subarray(0, 3).toString() === 'ID3' || (mp3Bytes[0] === 0xff && (mp3Bytes[1] & 0xe0) === 0xe0),
    'MP3 download has no MP3 header');

  // Trim Video: 0:00-0:02 clip downloads as MP4.
  await page.goto(rootUrl + 'trim-video/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.locator('input[type="file"]').setInputFiles(
    { name: 'smoke.webm', mimeType: 'video/webm', buffer: phase2Video });
  await page.getByLabel('End time', { exact: true }).fill('0:02');
  await page.getByRole('button', { name: 'Trim video' }).click();
  const trimDownloadButton = page.getByRole('button', { name: /Download .*\.mp4/ });
  await trimDownloadButton.waitFor({ timeout: 180000 });
  const trimPromise = page.waitForEvent('download', { timeout: 25000 });
  await trimDownloadButton.click();
  const trimBytes = await downloadBytes(await trimPromise);
  assert.ok(trimBytes.subarray(4, 8).toString() === 'ftyp', 'trimmed download is not an MP4');

  // Resize Video: 480p preset reports exact output size and downloads MP4.
  await page.goto(rootUrl + 'resize-video/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.locator('input[type="file"]').setInputFiles(
    { name: 'smoke.webm', mimeType: 'video/webm', buffer: phase2Video });
  await page.getByRole('button', { name: /480p/ }).click();
  await page.getByText(/Output size:/).waitFor({ timeout: 25000 });
  await page.getByRole('button', { name: 'Resize video' }).click();
  const resizeDownloadButton = page.getByRole('button', { name: /Download .*\.mp4/ });
  await resizeDownloadButton.waitFor({ timeout: 180000 });
  const resizePromise = page.waitForEvent('download', { timeout: 25000 });
  await resizeDownloadButton.click();
  const resizeBytes = await downloadBytes(await resizePromise);
  assert.ok(resizeBytes.subarray(4, 8).toString() === 'ftyp', 'resized download is not an MP4');

  // GIF Maker: estimate shown first, real animated GIF downloads.
  await page.goto(rootUrl + 'video-to-gif/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.locator('input[type="file"]').setInputFiles(
    { name: 'smoke.webm', mimeType: 'video/webm', buffer: phase2Video });
  await page.getByLabel('End time', { exact: true }).fill('0:02');
  await page.getByText(/Estimated GIF size:/).waitFor({ timeout: 25000 });
  await page.getByRole('button', { name: 'Make GIF' }).click();
  const gifDownloadButton = page.getByRole('button', { name: /Download .*\.gif/ });
  await gifDownloadButton.waitFor({ timeout: 180000 });
  const gifPromise = page.waitForEvent('download', { timeout: 25000 });
  await gifDownloadButton.click();
  const gifBytes = await downloadBytes(await gifPromise);
  assert.equal(gifBytes.subarray(0, 6).toString(), 'GIF89a', 'GIF download header mismatch');
  assert.ok(gifBytes.length > 5000, 'GIF download too small: ' + gifBytes.length);

  // Passport Photo Maker: exact 413x531 single + 1200x1800 sheet, 300 DPI tag.
  await page.goto(rootUrl + 'passport-photo-maker/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.locator('input[type="file"]').setInputFiles(
    { name: 'portrait.png', mimeType: 'image/png', buffer: Buffer.from(phase2Fixtures.photo, 'base64') });
  await page.getByText(/Output:/).waitFor({ timeout: 25000 });
  const singlePromise = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: /Download single photo/ }).click();
  const singleBytes = await downloadBytes(await singlePromise);
  assert.deepEqual(jpegSize(singleBytes), { width: 413, height: 531 },
    'passport single photo must be exactly 413x531');
  assert.equal(singleBytes[13], 1, 'passport JPEG density unit must be dots-per-inch');
  assert.equal(singleBytes.readUInt16BE(14), 300, 'passport JPEG X density must be 300 DPI');
  const sheetPromise = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: /Download print sheet/ }).click();
  const sheetBytes = await downloadBytes(await sheetPromise);
  assert.deepEqual(jpegSize(sheetBytes), { width: 1200, height: 1800 },
    'passport print sheet must be exactly 1200x1800 (4x6 at 300 DPI)');
  assert.ok((await page.locator('#root').innerText()).includes('acceptance is decided by them'),
    'passport page must carry the authority-acceptance disclaimer');

  // Image to Text OCR: Tesseract reads the generated text image.
  await page.goto(rootUrl + 'image-to-text/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.locator('input[type="file"]').setInputFiles(
    { name: 'text.png', mimeType: 'image/png', buffer: Buffer.from(phase2Fixtures.textImage, 'base64') });
  await page.getByRole('button', { name: 'Extract text' }).click();
  await page.waitForFunction(
    () => /ToolsCresta|12345/.test(document.querySelector('#image-ocr-result')?.value || ''),
    null, { timeout: 180000 });
  const imageOcrText = await page.locator('#image-ocr-result').inputValue();
  assert.match(imageOcrText, /12345/, 'OCR missed the invoice number: ' + imageOcrText);
  const txtPromise = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'Download .txt' }).click();
  const txtBytes = await downloadBytes(await txtPromise);
  assert.match(txtBytes.toString(), /12345/, 'OCR .txt download lost the text');

  // PDF to Markdown: headings/list detected, .md downloads, scanned honesty.
  const mdPdfDoc = await PDFDocument.create();
  const mdPage = mdPdfDoc.addPage([595, 842]);
  const mdBold = await mdPdfDoc.embedFont(StandardFonts.HelveticaBold);
  const mdRegular = await mdPdfDoc.embedFont(StandardFonts.Helvetica);
  mdPage.drawText('Quarterly Report', { x: 50, y: 760, size: 26, font: mdBold });
  mdPage.drawText('Sales summary', { x: 50, y: 710, size: 18, font: mdBold });
  mdPage.drawText('Revenue grew this quarter across every region.', { x: 50, y: 680, size: 11, font: mdRegular });
  mdPage.drawText('- First point', { x: 50, y: 650, size: 11, font: mdRegular });
  mdPage.drawText('- Second point', { x: 50, y: 630, size: 11, font: mdRegular });
  const mdPdfBytes = Buffer.from(await mdPdfDoc.save());
  await page.goto(rootUrl + 'pdf-to-markdown/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.locator('input[type="file"]').setInputFiles(
    { name: 'report.pdf', mimeType: 'application/pdf', buffer: mdPdfBytes });
  await page.getByRole('button', { name: 'Convert to Markdown' }).click();
  await page.getByRole('button', { name: 'Download .md' }).waitFor({ timeout: 60000 });
  const mdPromise = page.waitForEvent('download', { timeout: 25000 });
  await page.getByRole('button', { name: 'Download .md' }).click();
  const mdText = (await downloadBytes(await mdPromise)).toString();
  assert.match(mdText, /^# Quarterly Report/m, 'Markdown H1 missing: ' + mdText.slice(0, 200));
  assert.match(mdText, /^- First point/m, 'Markdown list missing: ' + mdText.slice(0, 300));

  // Text to Speech: honest no-MP3 note, Play highlights, Stop resets.
  await page.goto(rootUrl + 'text-to-speech/', { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.getByLabel('Text to read aloud').fill('Hello from ToolsCresta. This is a listening test.');
  const ttsText = await page.locator('#root').innerText();
  assert.match(ttsText, /no MP3 download/i, 'TTS page must state there is no MP3 download');
  assert.equal(await page.getByRole('button', { name: /download/i }).count(), 0,
    'TTS page must not offer a fake download button');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.waitForFunction(
    () => document.querySelector('#root')?.innerText.includes('Hello from ToolsCresta'),
    null, { timeout: 25000 });
  // Headless Chromium has no speech voices, so the utterance can finish
  // instantly and Stop disables itself; with real device voices Stop stays
  // enabled and must reset the player. Either state is correct here —
  // audible output itself needs a real device and is not claimed.
  await page.waitForTimeout(1000);
  const stopButton = page.getByRole('button', { name: 'Stop', exact: true });
  if (await stopButton.isEnabled()) await stopButton.click();
  assert.equal(runtimeErrors.length, 0, 'Phase 2 browser errors: ' + JSON.stringify(runtimeErrors));


  // Phase 4 tools (plan 7.3-7.7): every page renders at 360px with its
  // own H1, Quick answer and no horizontal scroll. AI calls themselves
  // need the live Worker/Turnstile and are covered by worker unit tests;
  // browser-model inference is smoke-tested separately with real files.
  await page.setViewportSize({ width: 360, height: 800 });
  for (const [slug, heading] of [
    ['magic-eraser', 'Magic Eraser'], ['ai-upscaler', 'AI Image Upscaler'],
    ['ai-paraphraser', 'AI Paraphraser'], ['grammar-checker', 'Grammar Checker'],
    ['audio-to-text', 'Audio to Text'], ['translate-pdf', 'Translate PDF'],
  ]) {
    await page.goto(rootUrl + slug + '/', { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForFunction(
      (h) => document.querySelector('#root')?.innerText.includes(h),
      heading, { timeout: 25000 });
    const overflow = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(overflow <= 1, slug + ' horizontal overflow at 360px: ' + overflow);
    await page.waitForFunction(
      () => document.querySelector('#root')?.innerText.includes('Quick answer'),
      null, { timeout: 25000 }).catch(() => {
        throw new Error(slug + ' lacks Quick answer');
      });
  }
  await page.setViewportSize({ width: 1365, height: 900 });
  assert.equal(runtimeErrors.length, 0, 'Phase 4 browser errors: ' + JSON.stringify(runtimeErrors));

  const sitemapResponse = await page.goto(rootUrl + 'sitemap.xml');
  assert.equal(sitemapResponse?.status(), 200);
  const sitemap = await sitemapResponse?.text();
  assert.ok(sitemap?.includes('https://toolscresta.com/privacy-policy/'), 'Primary domain legal page absent from sitemap');
  for (const slug of ['image-compressor', 'image-resizer', 'image-converter', 'invitation-maker', 'scan-to-pdf', 'ai-summarizer', 'chat-with-pdf', 'heic-to-jpg', 'pdf-to-text', 'fill-pdf-form', 'calculators', 'percentage-calculator', 'gpa-calculator', 'cgpa-calculator', 'password-generator', 'word-counter', 'video-to-mp3', 'trim-video', 'resize-video', 'video-to-gif', 'passport-photo-maker', 'image-to-text', 'pdf-to-markdown', 'text-to-speech', 'magic-eraser', 'ai-upscaler', 'ai-paraphraser', 'grammar-checker', 'audio-to-text', 'translate-pdf']) {
    assert.ok(sitemap?.includes('https://toolscresta.com/' + slug + '/'), slug + ' absent from sitemap');
  }
  assert.ok(!sitemap?.includes('https://ranknova.app'), 'Unverified other domain remains in sitemap');
  assert.equal(runtimeErrors.length, 0, 'Browser errors after navigation: ' + JSON.stringify(runtimeErrors));

  console.log('PASS: tools-website home, Vite JS assets, QR tool routing, crawlable legal pages and sitemap render.');
} finally {
  await browser?.close();
  server.closeAllConnections();
  await new Promise(done => server.close(done));
}
