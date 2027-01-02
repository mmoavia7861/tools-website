/**
 * Prepare static, indexable HTML entrypoints for GitHub Pages.
 * A React SPA's 404 fallback returns HTTP 404 to crawlers for deep URLs.
 * These generated directories return HTTP 200 and expose meaningful page
 * titles, descriptions and crawlable links even before React loads.
 */
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { routeFaqs } from './route-faqs.mjs';
import { routeCopy } from './route-copy.mjs';
import { blogArticles } from './blog-articles.mjs';
import { phase1Routes, phase1Guidance, phase1Related } from './phase1-tools-data.mjs';
import { phase2Routes, phase2Guidance, phase2Related, phase2Categories } from './phase2-tools-data.mjs';
import { phase4Routes, phase4Guidance, phase4Related, phase4Categories } from './phase4-tools-data.mjs';
import { join } from 'node:path';
// AEO answer-first content: the same data file the React ToolAnswerSection
// renders, so visible Quick answer/facts and structured data never disagree.
const aeoContent = JSON.parse(readFileSync('src/data/aeoContent.json', 'utf8'));
const blogQuickAnswers = JSON.parse(readFileSync('src/data/blogQuickAnswers.json', 'utf8'));

// The publishing workflow sets these only after the Pages custom domain is configured.
const origin = process.env.TOOLCRESTA_SITE_ORIGIN || 'https://mmoavia7861.github.io';
const base = process.env.TOOLCRESTA_PAGES_BASE || '/tools-website/';
if (!/^https:\/\/[a-z0-9.-]+$/i.test(origin) || !/^\/(?:[a-zA-Z0-9-]+\/)?$/.test(base)) {
  throw new Error('Invalid Pages origin or base path.');
}
const root = 'dist';
const homeHtml = readFileSync(join(root, 'index.html'), 'utf8');
const routes = [
  ['/', 'Free Online Tools – PDF, QR & Image | ToolsCresta', 'Free online tools for PDF, QR codes, images, video and cards: edit PDFs, convert PDF to Word, generate QR codes and remove backgrounds. No sign up.', 'Free online tools for PDF, QR codes, images, video and cards, ready in your browser.', 'Free Online Tools for PDF, QR Codes, Images and Video'],
  ['/qr-code-generator/', 'Free QR Code Generator Online | ToolsCresta', 'Free QR code generator online: create WhatsApp, Wi-Fi, URL and vCard QR codes with a logo and frame. Download PNG, JPG or SVG — no sign-up.', 'Create a free QR code online for a link, WhatsApp chat, Wi-Fi network or contact, then download it.', 'Free QR Code Generator Online'],
  ['/compress-pdf/', 'Compress PDF Online Free | ToolsCresta', 'Compress PDF online free to reduce PDF file size in your browser. Real measured before-and-after sizes, and text stays selectable. No sign up.', 'Reduce PDF file size online free with real measured results; some already-optimized files will not shrink.', 'Compress PDF Online Free'],
  ['/merge-pdf/', 'Merge PDF Online Free – Combine PDF Files | ToolsCresta', 'Merge PDF online free: combine PDF files into one document in your browser, in your chosen order. No sign up, no watermark, files never uploaded.', 'Combine several PDF files into one document online free, in the order you choose.', 'Merge PDF Online Free'],
  ['/split-pdf/', 'Split PDF Online Free – Extract PDF Pages | ToolsCresta', 'Split PDF online free: extract pages or split by page ranges in your browser into separate PDFs. No sign up, no watermark, file never uploaded.', 'Split a PDF online free into separate pages or ranges, or extract the pages you need.', 'Split PDF Online Free'],
  ['/rotate-pdf/', 'Rotate PDF Online Free – Turn PDF Pages | ToolsCresta', 'Rotate PDF online free: turn all pages or selected pages 90, 180 or 270 degrees in your browser. No sign up, no watermark, file never uploaded.', 'Rotate PDF pages online free to fix sideways or upside-down pages.', 'Rotate PDF Online Free'],
  ['/organize-pdf/', 'Organize PDF Online Free – Reorder PDF Pages | ToolsCresta', 'Organize PDF online free: reorder, delete and rotate PDF pages with page previews in your browser. No sign up, no watermark, file never uploaded.', 'Organize PDF pages online free: reorder, delete and rotate pages with previews.', 'Organize PDF Online Free'],
  ['/sign-pdf/', 'Sign PDF Online Free – Add Signature to PDF | ToolsCresta', 'Sign PDF online free: draw, type or upload your signature and place it on any page in your browser. No sign up, file never uploaded.', 'Sign a PDF online free by drawing, typing or uploading your signature.', 'Sign PDF Online Free'],
  ['/ocr-pdf/', 'OCR PDF Online Free – Scanned PDF to Text | ToolsCresta', 'OCR PDF online free: turn a scanned PDF into searchable text and a searchable PDF in your browser. English and Urdu, no sign up, file never uploaded.', 'OCR a scanned PDF online free into searchable text.', 'OCR PDF Online Free'],
  ['/pdf-to-powerpoint/', 'PDF to PowerPoint Converter Online Free | ToolsCresta', 'PDF to PowerPoint converter online free: turn PDF pages into PowerPoint slides with editable page text in your browser. No sign up, file never uploaded.', 'Convert PDF to PowerPoint online free, one slide per page.', 'PDF to PowerPoint Converter Online Free'],
  ['/powerpoint-to-pdf/', 'PowerPoint to PDF Converter Online Free | ToolsCresta', 'PowerPoint to PDF converter online free: convert PPTX slides to a PDF with text and pictures in your browser. No sign up, file never uploaded.', 'Convert PowerPoint to PDF online free, one page per slide.', 'PowerPoint to PDF Converter Online Free'],
  ['/extract-images-from-pdf/', 'Extract Images from PDF Online Free | ToolsCresta', 'Extract images from PDF online free: pull embedded photos and pictures out of a PDF at stored resolution in your browser. No sign up, file never uploaded.', 'Extract images from a PDF online free at stored resolution.', 'Extract Images from PDF Online Free'],
  ['/watermark-pdf/', 'Watermark PDF Online Free | ToolsCresta', 'Watermark PDF online free: add a text or image watermark to every page in your browser, with transparency and angle control. No sign up, file never uploaded.', 'Add a watermark to a PDF online free, text or image, on every page.', 'Watermark PDF Online Free – Add Watermark to PDF'],
  ['/add-page-numbers/', 'Add Page Numbers to PDF Online Free | ToolsCresta', 'Add page numbers to PDF online free: choose position, format like Page {n} of {total} and starting number in your browser. No sign up, file never uploaded.', 'Add page numbers to a PDF online free in your chosen position and format.', 'Add Page Numbers to PDF Online Free'],
  ['/crop-pdf/', 'Crop PDF Online Free – Trim PDF Margins | ToolsCresta', 'Crop PDF online free: trim margins from the top, bottom, left and right of every page in your browser. No sign up, file never uploaded.', 'Crop a PDF online free by trimming page margins.', 'Crop PDF Online Free – Trim PDF Margins'],
  ['/html-to-pdf/', 'HTML to PDF Converter Online Free | ToolsCresta', 'HTML to PDF converter online free: paste HTML or text and download a clean A4 PDF with selectable text, in your browser. No sign up, nothing uploaded.', 'Convert HTML to PDF online free into a clean A4 document.', 'HTML to PDF Converter Online Free'],
  ['/repair-pdf/', 'Repair PDF Online Free – Fix Damaged PDF | ToolsCresta', 'Repair PDF online free: rebuild readable pages of a damaged PDF into a clean new file in your browser. No sign up, file never uploaded.', 'Repair a damaged PDF online free by rebuilding its readable pages.', 'Repair PDF Online Free – Fix Damaged PDF'],
  ['/compare-pdf/', 'Compare PDF Online Free – Find Differences | ToolsCresta', 'Compare PDF online free: compare two PDFs in your browser and see changed pages plus added and removed words. No sign up, files never uploaded.', 'Compare two PDFs online free and find text differences.', 'Compare PDF Online Free – Find Differences'],
  ['/redact-pdf/', 'Redact PDF Online Free – Hide Sensitive Text | ToolsCresta', 'Redact PDF online free: black out sensitive text in your browser; hidden text is truly removed. No sign up, file never uploaded.', 'Redact a PDF online free and truly remove hidden text.', 'Redact PDF Online Free – Hide Sensitive Text'],
  ['/protect-pdf/', 'Protect PDF Online Free – Add Password | ToolsCresta', 'Protect PDF online free: add a password with AES-256 encryption in your browser. No sign up, no watermark, file and password never uploaded.', 'Add a password to a PDF online free with AES-256 encryption.', 'Protect PDF Online Free'],
  ['/unlock-pdf/', 'Unlock PDF Online Free – Remove Password | ToolsCresta', 'Unlock PDF online free: remove the password you know from your PDF in your browser. No sign up, no watermark, file and password never uploaded.', 'Remove a known password from a PDF online free.', 'Unlock PDF Online Free'],
  ['/pdf-to-excel/', 'PDF to Excel Converter Online Free | ToolsCresta', 'PDF to Excel converter online free: convert PDF tables to Excel XLSX or CSV in your browser, one sheet per page. No sign up, file never uploaded.', 'Convert PDF tables to Excel online free into an editable XLSX or CSV.', 'PDF to Excel Converter Online Free'],
  ['/excel-to-pdf/', 'Excel to PDF Converter Online Free | ToolsCresta', 'Excel to PDF converter online free: convert XLSX or CSV spreadsheets to a clean PDF table in your browser. No sign up, file never uploaded.', 'Convert Excel to PDF online free into a clean, shareable PDF table.', 'Excel to PDF Converter Online Free'],
  ['/pdf-to-jpg/', 'PDF to JPG Converter Online Free | ToolsCresta', 'PDF to JPG converter online free: turn PDF pages into JPG or PNG images in your browser at 72, 150 or 300 DPI. No sign up, no watermark, file never uploaded.', 'Convert PDF pages to JPG or PNG images online free, one page or all pages in a ZIP.', 'PDF to JPG Converter Online Free'],
  ['/image-to-pdf/', 'JPG to PDF Converter Online Free | ToolsCresta', 'JPG to PDF converter online free: convert JPG, PNG and WebP images to PDF, combine them into one file, and choose page size and order in your browser.', 'Convert JPG, PNG and WebP images to PDF online free, then download one combined PDF.', 'JPG to PDF Converter Online Free'],
  ['/scan-to-pdf/', 'Scan to PDF Online Free — Document Scanner | ToolsCresta', 'Scan documents to PDF free with your phone camera. Auto edge detection, draggable corners, perspective correction, filters, multi-page. No upload, no sign-up.', 'Scan documents and ID cards to PDF online free with your camera or photos.', 'Scan to PDF Online Free'],
  ['/ai-summarizer/', 'AI Summarizer Online Free — Text & PDF | ToolsCresta', 'Summarize long text and PDFs free with AI. Short, bullet or simple summaries in seconds. 5 free summaries a day, no sign up.', 'Summarize long text or a PDF with AI online free, in paragraphs, bullets or simple words.', 'AI Summarizer Online Free'],
  ['/chat-with-pdf/', 'Chat with PDF Online Free — Ask Questions | ToolsCresta', 'Upload a PDF and ask questions about it free with AI. Answers come only from your document and cite the page. 10 free questions a day, no sign up.', 'Chat with a PDF online free and get answers that cite the page.', 'Chat with PDF Online Free'],
  ['/edit-pdf/', 'Edit PDF Online Free – Sign & Fill | ToolsCresta', 'Edit PDF online free with this PDF editor: add or replace text, sign PDF online, fill forms, highlight, stamp and reorder pages. No sign up.', 'Edit PDF online free: add text, sign, fill forms, organize pages and download the edited document.', 'Edit PDF Online Free'],
  ['/background-remover/', 'Remove Background From Image Free | ToolsCresta', 'Remove background from image online free with an AI background remover in your browser. Download transparent PNG/WebP or solid JPG. No sign up.', 'Remove the background from a photo online free and download a transparent PNG or WebP.', 'Remove Background From Image Online Free'],
  ['/visiting-card-generator/', 'Visiting Card Maker Online Free | ToolsCresta', 'Visiting card maker online free: design front and back business cards with 48 templates, a QR vCard and 300 DPI print-ready PNG, JPG or two-page PDF export.', 'Design a visiting card online free and download a print-ready business card.', 'Visiting Card Maker Online Free'],
  ['/ai-card-generator/', 'AI Card Generator Online Free | ToolsCresta', 'AI card generator online free: design visiting, wedding, birthday and greeting cards with 18 designs per type and free templates. Download PNG, JPG or PDF.', 'Create a card online free from guided prompts and download a print-ready design.', 'AI Card Generator Online Free'],
  ['/wedding-card-maker/', 'Wedding Card Maker Online Free | ToolsCresta', 'Wedding card maker online free: 18 invitation templates with photo, names, date and venue. Download print or WhatsApp cards, or a free animated invitation link.', 'Choose a design, add your photo and details, then download a print or WhatsApp wedding card.', 'Wedding Card Maker Online Free'],
  ['/birthday-card-maker/', 'Birthday Card Maker Online Free | ToolsCresta', 'Birthday card maker online free: 18 designs with name, age and photo. Download print or WhatsApp cards, or create a free animated birthday invitation link.', 'Choose a design, add the age, photo and party details, then download a print or WhatsApp birthday card.', 'Birthday Card Maker Online Free'],
  ['/pdf-to-word/', 'PDF to Word Converter Online Free | ToolsCresta', 'PDF to Word converter online free: convert PDF to Word (DOCX) in your browser, keeping text position, size, colour and images in place.', 'Convert PDF to Word online free into an editable DOCX that keeps the original layout.', 'PDF to Word Converter Online Free'],
  ['/word-to-pdf/', 'Word to PDF Converter Online Free | ToolsCresta', 'Word to PDF converter online free: convert DOCX to PDF in your browser, keeping headings, tables, images, lists and headers. Urdu supported.', 'Convert a Word document to PDF online free without uploading your file.', 'Word to PDF Converter Online Free'],
  ['/compress-video/', 'Compress Video Online Free | ToolsCresta', 'Compress video online free to reduce video file size in your browser, with the output format and real resulting size shown before you save.', 'Reduce video file size online free and verify the real output size before saving.', 'Compress Video Online Free'],
  ['/image-compressor/', 'Image Compressor Online Free | ToolsCresta', 'Compress JPG, PNG and WebP images free in your browser: quality slider or compress to a target size like 100 KB, batch up to 20 images. No sign up, no upload.', 'Compress images online free by quality or to a target size, with real before-and-after sizes.', 'Image Compressor Online Free'],
  ['/image-resizer/', 'Image Resizer Online Free | ToolsCresta', 'Resize JPG, PNG and WebP images free in your browser: exact pixels, percentage, or presets like Instagram 1080x1080. Batch, no sign up, no upload.', 'Resize images online free to exact pixels, a percentage or a preset size.', 'Image Resizer Online Free'],
  ['/heic-to-jpg/', 'HEIC to JPG Converter Online Free — No Upload | ToolsCresta', 'Convert iPhone HEIC photos to JPG or PNG free in your browser. No upload, no sign-up, batch conversion with preview, 50 MB per photo.', 'Convert iPhone HEIC and HEIF photos to JPG or PNG online free.', 'HEIC to JPG Converter Online Free'],
  ['/pdf-to-text/', 'PDF to Text Converter Online Free | ToolsCresta', 'Extract text from PDF free in your browser: all pages or a page range, copy or download TXT. No sign up, nothing uploaded.', 'Extract text from a PDF online free and copy it or download a TXT file.', 'PDF to Text Converter Online Free'],
  ['/fill-pdf-form/', 'Fill PDF Form Online Free | ToolsCresta', 'Fill any PDF form free in your browser: real fields plus click-anywhere text, ticks and dates. No upload, no sign up.', 'Fill a PDF form online free by typing into fields or clicking anywhere on the page.', 'Fill PDF Form Online Free'],
  ['/image-converter/', 'JPG PNG WebP Converter Online Free | ToolsCresta', 'Convert JPG to PNG, PNG to JPG, JPG to WebP and more, free in your browser. Batch up to 20 images, quality control, transparency warning. No sign up, no upload.', 'Convert images between JPG, PNG and WebP online free at the same dimensions.', 'JPG PNG WebP Converter Online Free'],
  ['/invitation-maker/', 'Animated Invitation Maker Online Free | ToolsCresta', 'Animated invitation maker free: wedding, mehndi, walima or birthday invitation link with music, scratch reveal, countdown, map and RSVP.', 'Create a free animated invitation link with music, scratch reveal, countdown, calendar, map and RSVP, then share it on WhatsApp.', 'Animated Invitation Maker Online Free'],
  ['/blog/', 'Free Online Tools Guides and Tutorials | ToolsCresta', 'Guides for free online tools: remove image backgrounds, make wedding cards for WhatsApp, convert PDF to Word, create QR codes and compress PDFs.', 'Practical guides for the free ToolsCresta tools, written with honest limits and real steps.'],
  ['/blog/how-qr-codes-work-and-when-to-use-them/', 'How QR Codes Work and When to Use Them | ToolsCresta', 'An introduction to QR codes, their uses and how to create a safe static code.', 'Learn the basics of static QR codes and everyday use cases.'],
  ['/blog/how-to-reduce-pdf-file-size-without-ruining-readability/', 'How to Reduce PDF File Size | ToolsCresta', 'Learn why PDFs can be difficult to compress and how to preserve readable document quality.', 'Understand PDF file structure and sensible compression tradeoffs.'],
  ['/blog/transparent-png-vs-jpeg-which-format-should-you-use/', 'Transparent PNG vs JPEG | ToolsCresta', 'Compare PNG transparency and JPEG compression for images and background removal.', 'Understand the advantages and limitations of PNG and JPEG.'],
  ['/blog/how-to-remove-background-from-image-free/', 'How to Remove Background From an Image Free | ToolsCresta', 'Remove background from image online free: make a transparent PNG in your browser, refine hair and product edges, and export PNG, WebP or JPG. No sign up.', 'Learn how to remove a photo background for free and export a transparent PNG.'],
  ['/blog/how-to-make-wedding-card-online-free-whatsapp/', 'Free Wedding Invitation Maker Online | ToolsCresta', 'Free wedding invitation maker online: pick from 18 templates, add photo, names, date and venue, then download a WhatsApp 1080x1920 card free, no watermark.', 'Learn how to use the free wedding invitation maker to design an invitation sized for WhatsApp or print.'],
  ['/blog/how-to-convert-pdf-to-word-online-free/', 'How to Convert PDF to Word Online Free | ToolsCresta', 'Convert PDF to Word online free into an editable DOCX that keeps text position, size, bold, colour and images in place. Scanned PDFs need OCR. No sign up.', 'Learn how to convert a text-based PDF to an editable Word document for free.'],
  ['/blog/how-to-convert-jpg-to-pdf-online-free/', 'How to Convert JPG to PDF Online Free | ToolsCresta', 'Convert JPG to PDF online free and combine several photos into one PDF: keep the order and download one document. No sign up needed.', 'Learn how to combine JPG photos into one PDF for free and check the result before sending.'],
  ['/blog/how-to-make-whatsapp-qr-code-free/', "WhatsApp QR Code Generator Free | ToolsCresta", "Make a WhatsApp QR code free: customers scan and your chat opens with a ready message. Static code, no sign up, no expiry, PNG/JPG/SVG download.", "A WhatsApp QR code opens a chat with your number in one scan. Here is how to make one free, add a ready-made first message, and test it before printing."],
  ['/blog/birthday-card-with-name-and-photo/', "Birthday Card With Name and Photo Free | ToolsCresta", "Make a birthday card with name and photo free online: 18 designs, age and party details, WhatsApp 1080x1920 or print download, no watermark.", "A birthday card feels personal when it carries the birthday person's name and photo. Here is how to make one free, sized for WhatsApp or print."],
  ['/blog/how-to-ocr-urdu-pdf-online-free/', "OCR PDF Urdu Online Free | ToolsCresta", "OCR a scanned Urdu PDF free in your browser: English, Urdu or both, searchable PDF plus a text file with the Urdu words. No sign up, no upload.", "Scanned Urdu books and notes are pictures, not text. Urdu OCR reads them back into searchable, copyable words — here is how, and where the honest limits are."],
  ['/blog/how-to-redact-pdf-permanently-online-free/', "Redact PDF Online Free Permanently | ToolsCresta", "Redact a PDF free so hidden text is truly removed, not just covered: draw black boxes, download a flattened file, no sign up, nothing uploaded.", "A black rectangle drawn over text does not remove it — anyone can copy the words underneath. Real redaction deletes the text. Here is how to do it free."],
  ['/blog/compress-multiple-pdfs-at-once/', "Compress Multiple PDFs at Once Free | ToolsCresta", "Compress up to 10 PDFs at once free and download one ZIP, with real measured before-and-after sizes for every file. No sign up, nothing uploaded.", "Compressing PDFs one by one is slow. Batch compression shrinks up to 10 files in one go — here is how, and why some files honestly will not shrink."],
  ['/blog/merge-pdf-without-uploading/', "Merge PDF Without Uploading Free | ToolsCresta", "Merge PDF files without uploading them: combine up to 20 PDFs in your browser, in your order, text stays selectable. Free, no sign up, no watermark.", "Most online PDF mergers upload your documents to a server. This one merges in your browser — your files never leave your device. Here is how it works."],
  ['/blog/visiting-card-with-qr-code/', "Visiting Card With QR Code Free | ToolsCresta", "Design a visiting card with a QR vCard free: front and back, 48 templates, 300 DPI print PNG/JPG or two-page PDF. No sign up, no watermark.", "A visiting card with a QR code lets people save your name and number in one scan instead of typing. Here is how to design and print one free."],
  ['/blog/how-to-add-page-numbers-to-pdf/', "Add Page Numbers to PDF Free | ToolsCresta", "Add page numbers to a PDF free in \"Page 1 of 10\" format: choose position, format and starting number, in your browser. No sign up, no upload.", "Theses, contracts and reports read better with \"Page 1 of 10\" on every page. Here is how to add page numbers free, in the position and format you choose."],
  ['/blog/repair-corrupted-pdf-online/', "Repair Corrupted PDF Online Free | ToolsCresta", "Repair a corrupted PDF free in your browser: readable pages are rebuilt into a clean new file. No sign up, nothing uploaded, honest limits stated.", "A PDF that will not open is not always lost. Repair rebuilds the pages that can still be read into a clean file — here is how, and what it cannot do."],
  ['/blog/compare-two-pdf-files-online/', "Compare Two PDF Files Online Free | ToolsCresta", "Compare two PDF files free in your browser: see changed pages plus added and removed words between versions. No sign up, files never uploaded.", "Two versions of a contract or report, and one question: what changed? PDF comparison shows changed pages and added or removed words — here is how."],
  ['/blog/extract-images-from-pdf-online/', "Extract Images From PDF Online Free | ToolsCresta", "Extract images from a PDF free at their stored resolution as PNG files, singly or in one ZIP, in your browser. No sign up, nothing uploaded.", "Screenshots shrink the photos inside a PDF. Extracting pulls the embedded images out at their stored resolution — here is how to do it free."],
  ['/blog/html-to-pdf-urdu-arabic-text/', "HTML to PDF Urdu/Arabic Text Free | ToolsCresta", "Convert HTML or text with Urdu and Arabic script to a clean A4 PDF free, in your browser. Headings and lists kept, nothing uploaded, no sign up.", "Urdu and Arabic text often breaks or disappears when pasted into PDF converters. Here is how to turn HTML or text with RTL script into a clean PDF free."],
  ['/blog/compress-image-to-100-kb-online-free/', "Compress Image to 100 KB Online Free | ToolsCresta", "Compress an image to under 100 KB online free: set a target size and the tool lowers quality first, dimensions only if needed. Batch of 20, no sign up, no upload.", "A form wants your photo under 100 KB. Target-size compression gets it there without guesswork — here are the steps and the honest limits."],
  ['/blog/happy-new-year-2027-wishes-and-card-maker/', "Happy New Year 2027 Wishes, Messages & Free AI Card Maker | ToolsCresta", "Send Happy New Year 2027 wishes with a free AI greeting card. Copy ready-made New Year messages for family, friends and colleagues, or design your own animated card in seconds \u2014 no sign up.", "Happy New Year 2027 wishes for family, friends and colleagues \u2014 plus a free AI card maker to design your own animated greeting card in seconds."],
  ['/about/', 'About ToolsCresta | Free Online Tools', 'About ToolsCresta: free online tools for PDF, QR codes, images, video and cards that run in your browser, built by Moavia Hassan with honest limits.', 'ToolsCresta is a collection of free online tools that run in your browser, built and maintained by Moavia Hassan.'],
  ['/contact/', 'Contact ToolsCresta | Support and Privacy Requests', 'Contact ToolsCresta at support@toolscresta.com about tool errors, feature requests, copyright questions or privacy requests. We reply by email.', 'Contact ToolsCresta about a tool error, a feature request, a copyright question or a privacy request. Email support@toolscresta.com or use the form on this page.'],
  ['/privacy-policy/', 'Privacy Policy | ToolsCresta', 'Read how ToolsCresta processes tool files, contact messages, cookies, Firebase data and optional AI services.', 'Our policy describes local versus cloud processing, contact data, optional advertising and your choices.'],
  ['/terms/', 'Terms of Service | ToolsCresta', 'Understand the terms governing ToolsCresta online tools, user responsibilities and service limitations.', 'Review the conditions and limitations for using ToolsCresta tools.'],
  ['/acceptable-use/', 'Acceptable Use Policy | ToolsCresta', 'Read guidelines against malware, phishing, unauthorized exploitation and other misuse of ToolsCresta.', 'Review acceptable use requirements that apply to this website.'],
  ['/copyright-dmca/', 'Copyright and DMCA Information | ToolsCresta', 'Learn how to report a suspected copyright issue involving ToolsCresta website content.', 'Learn how to report concerns about copyrighted content on this site.'],
  ...phase1Routes,
  ...phase2Routes,
  ...phase4Routes,
];

const escapeText = str => str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// The primary indexable domain is toolscresta.com (not its GitHub mirror).
const canonicalOrigin = 'https://toolscresta.com';
const absoluteUrl = route => canonicalOrigin + '/' + route.replace(/^\/|\/$/g, '') + (route === '/' ? '' : '/');
// Honest, route-specific plain text for visitors who have JavaScript disabled.
// These details explain functions and limitations, not fictional performance claims.
const routeGuidance = {
  '/qr-code-generator/': ['Choose URL, WhatsApp, Wi-Fi, plain text, email, phone, SMS, location or contact (vCard) details and preview a static QR code.', 'Add a logo and frame, adjust colours, shapes and size, then download PNG, JPG or SVG. Test printed codes before using them publicly.'],
  '/compress-pdf/': ['Select a PDF and review its original byte size before processing.', 'The resulting size is measured, not estimated. Some already optimized files cannot be compressed further.'],
  '/merge-pdf/': ['Add two or more PDFs, check each page count, and drag them into the order you want.', 'Download one combined PDF; password-protected PDFs must be unlocked first.'],
  '/split-pdf/': ['Select one PDF, check its page count, and extract pages or split by ranges.', 'Download the extracted PDF or a ZIP of separate PDFs; password-protected PDFs must be unlocked first.'],
  '/rotate-pdf/': ['Select one PDF, check its page count, and choose 90, 180 or 270 degrees for all or selected pages.', 'Download the fixed PDF; password-protected PDFs must be unlocked first.'],
  '/organize-pdf/': ['Select one PDF and drag the page previews into the order you want; delete or rotate pages as needed.', 'Download the organized PDF; password-protected PDFs must be unlocked first.'],
  '/protect-pdf/': ['Select one PDF, check its page count, and type a new password twice.', 'Download the AES-256 protected PDF and test that it asks for your password.'],
  '/unlock-pdf/': ['Select one password-protected PDF and type its correct password.', 'Download the unlocked copy; unknown passwords cannot be cracked or bypassed.'],
  '/pdf-to-excel/': ['Select one PDF with selectable text; its tables are grouped into rows and columns by position.', 'Download the Excel XLSX (one sheet per page) or CSV; scanned PDFs need OCR and password-protected PDFs must be unlocked first.'],
  '/ocr-pdf/': ['Select one scanned PDF and choose English, Urdu, or both.', 'Run OCR, then download the searchable PDF and the plain text file; accuracy depends on scan quality.'],
  '/pdf-to-powerpoint/': ['Select one PDF; every page becomes a slide image that matches the original, with optional editable page text.', 'Download the .pptx; words inside the slide image are not directly editable, and password-protected PDFs must be unlocked first.'],
  '/powerpoint-to-pdf/': ['Select one .pptx file; every slide becomes a PDF page with its text and JPG/PNG pictures.', 'Download the PDF; animations, charts and exact design are not reproduced, and old .ppt files must be saved as .pptx first.'],
  '/extract-images-from-pdf/': ['Select one PDF; embedded images are pulled out at stored resolution as PNG files.', 'Download single images or all in a ZIP; vector drawings are not images, and password-protected PDFs must be unlocked first.'],
  '/watermark-pdf/': ['Type watermark text or choose a logo image, set transparency and angle, then select your PDF.', 'Stamped on every page and downloaded; password-protected PDFs must be unlocked first.'],
  '/add-page-numbers/': ['Choose position, format ({n} and {total}) and starting number, then select your PDF.', 'Numbers printed on every page and downloaded; password-protected PDFs must be unlocked first.'],
  '/crop-pdf/': ['Set margin percentages for each side, then select your PDF.', 'Every page cropped the same way; cropping hides area, use Redact to truly remove content.'],
  '/html-to-pdf/': ['Paste HTML code or plain text; headings, paragraphs and lists are kept.', 'Download the A4 PDF; CSS, images and scripts are not reproduced and URLs are not fetched.'],
  '/repair-pdf/': ['Select the damaged PDF; readable pages are copied into a clean new document.', 'Download the repaired PDF; unreadable pages cannot be recovered and passwords are not removed.'],
  '/compare-pdf/': ['Select the original PDF and the new version, then click Compare.', 'See changed pages and added/removed words; scanned PDFs need OCR first.'],
  '/redact-pdf/': ['Select your PDF and drag black boxes over sensitive parts on each page.', 'Download the redacted PDF; text on redacted pages is no longer selectable.'],
  '/sign-pdf/': ['Select one PDF and draw, type or upload your signature.', 'Drag the signature to the right spot on the page preview and download the signed PDF.'],
  '/excel-to-pdf/': ['Select one Excel .xlsx or .csv file; every sheet is fitted to an A4 page, wide tables in landscape.', 'Download the PDF table; formulas show their last calculated value and charts are not reproduced.'],
  '/pdf-to-jpg/': ['Select one PDF, check its page count, and choose JPG or PNG at 72, 150 or 300 DPI.', 'Download one page image or all pages in a ZIP; password-protected PDFs must be unlocked first.'],
  '/image-to-pdf/': ['Add JPG, PNG or WebP images, select a page layout and choose their order.', 'Preview the PDF before downloading it; very large source images can exhaust memory on older devices.'],
  '/scan-to-pdf/': ['Capture each page with the camera or upload photos; drag the four corner handles to the page edges and perspective correction straightens the angled photo, while the Magic Color filter cleans shadowed paper.', 'Download one A4 PDF with your document name, save any page as JPG, or pair ID card front and back on a single page. Scans stay on your device; text is a page picture, so use OCR PDF for searchable text.'],
  '/ai-summarizer/': ['Paste text up to 30,000 characters or select a PDF up to 25 MB and 50 pages; PDF text is read in your browser, then choose length, style and answer language.', 'Read the summary with the before/after word count and copy or download it as text. 5 free summaries a day; scanned PDFs need OCR first.'],
  '/chat-with-pdf/': ['Select a PDF up to 25 MB and 100 pages; its text is read in your browser, then ask a question in English, Urdu or Roman Urdu.', 'Read the answer with page citations like [p. 3] and verify important facts on the cited page. 10 free questions a day; scanned PDFs need OCR first.'],
  '/edit-pdf/': ['Upload a PDF to arrange pages, add text and signature annotations, and preview edits.', 'Download the resulting PDF and check changes in a PDF reader.'],
  '/background-remover/': ['Select a photo and allow the browser to process its background; first-time AI model downloads may be large.', 'Refine difficult edges manually if necessary. PNG supports transparency, while JPEG does not.'],
  '/visiting-card-generator/': ['Enter business contact details and select a layout, typography and card size.', 'Check QR codes, spelling and print dimensions before exporting the design.'],
  '/ai-card-generator/': ['Use editable card templates for visiting, wedding and birthday designs.', 'Optional AI assistance needs an available provider and is not required for free templates.'],
  '/wedding-card-maker/': ['Choose a wedding invitation design, enter names, date and venue, then preview the result.', 'Verify event details and print dimensions before sharing.'],
  '/birthday-card-maker/': ['Select a birthday invitation layout and customize the event details.', 'Export a card after checking the date, location and message.'],
  '/pdf-to-word/': ['Convert text-based PDFs to editable DOCX files; the source PDF should contain selectable text.', 'Scanned documents need OCR and intricate page layouts may change during extraction.'],
  '/word-to-pdf/': ['Convert a DOCX document into a downloadable PDF with headings, colour, tables, images and headers/footers preserved.', 'Exact Word fonts, floating text boxes, shapes and footnotes may differ from the source.'],
  '/image-compressor/': ['Select up to 20 JPG, PNG or WebP images and choose a quality level or a target size in KB.', 'Download JPG or WebP results with real before-and-after sizes; nothing is uploaded.'],
  '/image-resizer/': ['Select up to 20 images and choose exact pixels, a percentage, or a preset such as Instagram 1080x1080.', 'Download resized images singly or in one ZIP; presets fit inside the box without cropping.'],
  '/heic-to-jpg/': ['Select up to 20 HEIC or HEIF iPhone photos, 50 MB per photo, choose JPG or PNG and set the JPG quality.', 'Download at the same dimensions with before/after sizes shown, singly or in one ZIP. Photos are converted in your browser; EXIF and location data are not copied.'],
  '/pdf-to-text/': ['Select one PDF up to 200 pages and choose all pages or a range like 1-3, 5.', 'Copy the extracted text or download a TXT file; scanned PDFs are reported plainly and sent to OCR PDF.'],
  '/fill-pdf-form/': ['Select one PDF form up to 50 MB and type into its blue form fields.', 'Or click anywhere to add text, a tick mark or today\'s date, preview the finished PDF, and download exactly what you previewed.'],
  '/heic-to-jpg/': ['Select up to 20 HEIC or HEIF iPhone photos and set the JPG quality.', 'Download JPGs at the same dimensions, singly or in one ZIP. Photos are converted in your browser; EXIF and location data are not copied.'],
  '/image-converter/': ['Select up to 20 JPG, PNG or WebP images and choose the output format.', 'Download converted images at the same dimensions; converting transparency to JPG flattens onto your chosen background color.'],
  '/invitation-maker/': ['Choose an event type and theme, add names, date, venue and optional photos, then preview the animated invitation.', 'Publish the link and send it only to your guests; anyone with the link can open it, and links live 180 days.'],
  '/compress-video/': ['Choose a supported video and set the available size or quality options.', 'Compression depends on browser codecs and device memory. Verify playback and actual output size.'],
};
Object.assign(routeGuidance, phase1Guidance);
Object.assign(routeGuidance, phase2Guidance);
Object.assign(routeGuidance, phase4Guidance);
// Descriptive internal links: each tool page points to its closest related
// tools with keyword-rich anchor text instead of a flat all-pages list.
const relatedTools = {
  '/': ['/merge-pdf/', '/edit-pdf/', '/pdf-to-word/', '/qr-code-generator/', '/background-remover/', '/image-compressor/', '/image-resizer/', '/image-converter/', '/compress-pdf/'],
  '/qr-code-generator/': ['/visiting-card-generator/', '/background-remover/', '/wedding-card-maker/', '/birthday-card-maker/'],
  '/merge-pdf/': ['/split-pdf/', '/compress-pdf/', '/edit-pdf/', '/image-to-pdf/'],
  '/split-pdf/': ['/merge-pdf/', '/rotate-pdf/', '/pdf-to-jpg/', '/compress-pdf/', '/edit-pdf/'],
  '/rotate-pdf/': ['/organize-pdf/', '/merge-pdf/', '/split-pdf/', '/edit-pdf/', '/compress-pdf/'],
  '/organize-pdf/': ['/merge-pdf/', '/split-pdf/', '/rotate-pdf/', '/edit-pdf/', '/compress-pdf/'],
  '/compress-pdf/': ['/merge-pdf/', '/edit-pdf/', '/pdf-to-word/', '/image-to-pdf/'],
  '/protect-pdf/': ['/unlock-pdf/', '/merge-pdf/', '/edit-pdf/', '/compress-pdf/'],
  '/unlock-pdf/': ['/protect-pdf/', '/merge-pdf/', '/split-pdf/', '/edit-pdf/'],
  '/pdf-to-excel/': ['/excel-to-pdf/', '/pdf-to-word/', '/edit-pdf/', '/compress-pdf/'],
  '/excel-to-pdf/': ['/pdf-to-excel/', '/word-to-pdf/', '/merge-pdf/', '/compress-pdf/'],
  '/sign-pdf/': ['/fill-pdf-form/', '/edit-pdf/', '/protect-pdf/', '/merge-pdf/', '/compress-pdf/'],
  '/fill-pdf-form/': ['/sign-pdf/', '/edit-pdf/', '/compress-pdf/', '/pdf-to-text/'],
  '/pdf-to-text/': ['/ocr-pdf/', '/pdf-to-word/', '/edit-pdf/', '/compress-pdf/'],
  '/ocr-pdf/': ['/pdf-to-text/', '/pdf-to-word/', '/pdf-to-excel/', '/edit-pdf/', '/compress-pdf/'],
  '/pdf-to-powerpoint/': ['/powerpoint-to-pdf/', '/pdf-to-word/', '/edit-pdf/', '/compress-pdf/'],
  '/powerpoint-to-pdf/': ['/pdf-to-powerpoint/', '/word-to-pdf/', '/merge-pdf/', '/compress-pdf/'],
  '/extract-images-from-pdf/': ['/pdf-to-jpg/', '/image-to-pdf/', '/background-remover/', '/compress-pdf/'],
  '/watermark-pdf/': ['/protect-pdf/', '/sign-pdf/', '/edit-pdf/', '/compress-pdf/'],
  '/add-page-numbers/': ['/organize-pdf/', '/merge-pdf/', '/edit-pdf/', '/compress-pdf/'],
  '/crop-pdf/': ['/organize-pdf/', '/rotate-pdf/', '/edit-pdf/', '/compress-pdf/'],
  '/html-to-pdf/': ['/word-to-pdf/', '/image-to-pdf/', '/merge-pdf/', '/compress-pdf/'],
  '/repair-pdf/': ['/compress-pdf/', '/merge-pdf/', '/edit-pdf/', '/unlock-pdf/'],
  '/compare-pdf/': ['/edit-pdf/', '/ocr-pdf/', '/merge-pdf/', '/compress-pdf/'],
  '/redact-pdf/': ['/protect-pdf/', '/edit-pdf/', '/sign-pdf/', '/compress-pdf/'],
  '/pdf-to-jpg/': ['/image-to-pdf/', '/split-pdf/', '/compress-pdf/', '/edit-pdf/'],
  '/image-to-pdf/': ['/scan-to-pdf/', '/heic-to-jpg/', '/image-compressor/', '/image-resizer/', '/image-converter/'],
  '/scan-to-pdf/': ['/image-to-pdf/', '/compress-pdf/', '/ocr-pdf/', '/edit-pdf/'],
  '/ai-summarizer/': ['/chat-with-pdf/', '/ocr-pdf/', '/pdf-to-word/', '/compress-pdf/'],
  '/chat-with-pdf/': ['/ai-summarizer/', '/ocr-pdf/', '/pdf-to-word/', '/edit-pdf/'],
  '/edit-pdf/': ['/merge-pdf/', '/pdf-to-word/', '/compress-pdf/', '/image-to-pdf/'],
  '/background-remover/': ['/image-compressor/', '/image-resizer/', '/image-converter/', '/image-to-pdf/'],
  '/image-compressor/': ['/image-resizer/', '/image-converter/', '/background-remover/', '/image-to-pdf/'],
  '/image-resizer/': ['/image-compressor/', '/image-converter/', '/background-remover/', '/image-to-pdf/'],
  '/image-converter/': ['/heic-to-jpg/', '/image-compressor/', '/image-resizer/', '/background-remover/', '/image-to-pdf/'],
  '/heic-to-jpg/': ['/image-compressor/', '/image-resizer/', '/image-converter/', '/image-to-pdf/'],
  '/invitation-maker/': ['/wedding-card-maker/', '/birthday-card-maker/', '/ai-card-generator/', '/qr-code-generator/'],
  '/visiting-card-generator/': ['/qr-code-generator/', '/ai-card-generator/', '/wedding-card-maker/', '/birthday-card-maker/'],
  '/ai-card-generator/': ['/visiting-card-generator/', '/wedding-card-maker/', '/birthday-card-maker/', '/background-remover/'],
  '/wedding-card-maker/': ['/birthday-card-maker/', '/ai-card-generator/', '/visiting-card-generator/', '/qr-code-generator/'],
  '/birthday-card-maker/': ['/wedding-card-maker/', '/ai-card-generator/', '/visiting-card-generator/', '/qr-code-generator/'],
  '/pdf-to-word/': ['/merge-pdf/', '/word-to-pdf/', '/edit-pdf/', '/compress-pdf/'],
  '/word-to-pdf/': ['/merge-pdf/', '/pdf-to-word/', '/edit-pdf/', '/compress-pdf/'],
  '/compress-video/': ['/compress-pdf/', '/background-remover/', '/image-to-pdf/', '/qr-code-generator/'],
  '/blog/': ['/background-remover/', '/wedding-card-maker/', '/pdf-to-word/', '/qr-code-generator/'],
  '/blog/how-to-remove-background-from-image-free/': ['/background-remover/', '/image-to-pdf/', '/visiting-card-generator/', '/ai-card-generator/'],
  '/blog/how-to-make-wedding-card-online-free-whatsapp/': ['/wedding-card-maker/', '/birthday-card-maker/', '/qr-code-generator/', '/ai-card-generator/'],
  '/blog/how-to-convert-pdf-to-word-online-free/': ['/pdf-to-word/', '/word-to-pdf/', '/edit-pdf/', '/compress-pdf/'],
  '/blog/how-to-convert-jpg-to-pdf-online-free/': ['/image-to-pdf/', '/compress-pdf/', '/edit-pdf/', '/background-remover/'],
  '/blog/how-to-make-whatsapp-qr-code-free/': ['/qr-code-generator/', '/blog/'],
  '/blog/birthday-card-with-name-and-photo/': ['/birthday-card-maker/', '/blog/'],
  '/blog/how-to-ocr-urdu-pdf-online-free/': ['/ocr-pdf/', '/blog/'],
  '/blog/how-to-redact-pdf-permanently-online-free/': ['/redact-pdf/', '/blog/'],
  '/blog/compress-multiple-pdfs-at-once/': ['/compress-pdf/', '/blog/'],
  '/blog/merge-pdf-without-uploading/': ['/merge-pdf/', '/blog/'],
  '/blog/visiting-card-with-qr-code/': ['/visiting-card-generator/', '/blog/'],
  '/blog/how-to-add-page-numbers-to-pdf/': ['/add-page-numbers/', '/blog/'],
  '/blog/repair-corrupted-pdf-online/': ['/repair-pdf/', '/blog/'],
  '/blog/compare-two-pdf-files-online/': ['/compare-pdf/', '/blog/'],
  '/blog/extract-images-from-pdf-online/': ['/extract-images-from-pdf/', '/blog/'],
  '/blog/html-to-pdf-urdu-arabic-text/': ['/html-to-pdf/', '/blog/'],
  '/blog/compress-image-to-100-kb-online-free/': ['/image-compressor/', '/image-resizer/', '/image-converter/', '/blog/'],
  '/blog/happy-new-year-2027-wishes-and-card-maker/': ['/ai-card-generator/', '/qr-code-generator/', '/image-resizer/', '/blog/'],
  '/about/': ['/edit-pdf/', '/pdf-to-word/', '/qr-code-generator/', '/background-remover/'],
  '/contact/': ['/edit-pdf/', '/pdf-to-word/', '/background-remover/', '/qr-code-generator/']
};
Object.assign(relatedTools, phase1Related);
Object.assign(relatedTools, phase2Related);
Object.assign(relatedTools, phase4Related);
relatedTools['/'] = [...relatedTools['/'], '/calculators/', '/percentage-calculator/', '/gpa-calculator/', '/password-generator/', '/word-counter/', '/video-to-mp3/', '/trim-video/', '/passport-photo-maker/', '/image-to-text/', '/pdf-to-markdown/', '/text-to-speech/'];
// Deeper static copy for the non-tool pages crawlers and AI assistants read:
// blog index, About and Contact. Mirrors what the React views show; the About
// page names the real person behind the site. No invented claims.
const staticSections = {
  '/blog/': [
    ['Guides for free online tools', [
      'These guides explain how the free ToolsCresta tools work, where their real limits are, and how to get a clean result the first time: removing an image background into a transparent PNG, designing a wedding card sized for WhatsApp, converting a PDF to an editable Word document, creating static QR codes, and reducing PDF file size without ruining readability.',
      'Every guide links to the tool it describes, states what the tool cannot do (for example, scanned PDFs need OCR, and JPG cannot hold transparency), and avoids invented statistics. If a guide and a tool ever disagree, the tool page is the source of truth.'
    ]]
  ],
  '/about/': [
    ['Who builds ToolsCresta', [
      'ToolsCresta is built and maintained by Moavia Hassan. It is a collection of free online tools for PDF files, QR codes, images, video, cards and calculators: edit PDF online free, merge PDF files into one, split a PDF into pages, rotate PDF pages, organize PDF pages, protect a PDF with a password, unlock a PDF, convert PDF to Word and Word to PDF, compress PDF and video files, generate QR codes, remove image backgrounds, design visiting, wedding and birthday cards, calculate percentage, GPA, CGPA, BMI and loan EMI, generate strong passwords and count words.',
      'Most tools process your files directly in your browser on your own device instead of uploading them to a server. Where an optional AI or server-assisted feature exists, the tool says so before you use it, and the privacy policy describes exactly what is transmitted.'
    ]],
    ['Honest limits, stated up front', [
      'ToolsCresta does not invent results. The PDF compressor reports real measured before-and-after sizes and returns already-optimized files unchanged. The background remover downloads its AI model (about 54MB) on first use and then reuses the cached copy. Scanned PDFs need OCR and are not silently converted into broken Word files. Optional AI card features are verified and rate-limited, while the free templates need no account.',
      'The core tools are free with no sign up and no watermark on downloads. If a tool fails on your file, the contact page is the fastest way to report it with the tool name, your browser and what happened.'
    ]],
    ['The 69 free tools', [
      'ToolsCresta currently offers 69 free tools, all equal and all usable without an account: QR Code Generator, Compress PDF, Merge PDF, Split PDF, Rotate PDF, Organize PDF, PDF to Excel, Excel to PDF, PDF to PowerPoint, PowerPoint to PDF, Extract Images from PDF, Watermark PDF, Add Page Numbers, Crop PDF, HTML to PDF, Repair PDF, Compare PDF, Redact PDF, OCR PDF, Sign PDF, Fill PDF Form, PDF to Text Converter, PDF to JPG, Protect PDF, Unlock PDF, Image to PDF, Scan to PDF, AI Summarizer, Chat with PDF, PDF Editor, Background Remover, Image Compressor, Image Resizer, JPG PNG WebP Converter, HEIC to JPG Converter, Visiting Card Maker, AI Card Generator, Wedding Card Maker, Birthday Card Maker, Animated Invitation Maker, Video Compressor, PDF to Word, Word to PDF, All Calculators, Percentage Calculator, GPA Calculator, CGPA Calculator, Age Calculator, BMI Calculator, EMI / Loan Calculator, Discount Calculator, Tip Calculator, Date Difference Calculator, Time Calculator, Unit Converter, Scientific Calculator, Fraction Calculator, Average Calculator, Interest Calculator, Password Generator, Word Counter, Video to MP3 Converter, Trim Video, Resize Video, Video to GIF Maker, Passport Photo Maker, Image to Text Converter (OCR), PDF to Markdown Converter and Text to Speech.',
      'Each tool page explains what it does, how to use it step by step, and where its limits are. The guides on the blog go deeper on common jobs such as removing an image background, combining JPG photos into one PDF, and making a wedding card sized for WhatsApp.',
      'Questions, bug reports and feature requests are welcome at support@toolscresta.com or through the contact page. Please include the tool name and your browser so problems can be reproduced quickly.'
    ]]
  ],
  '/privacy-policy/': [
    ['Privacy Policy — key points', [
      'Many ToolsCresta tools process your files directly in your browser on your own device; those files are not uploaded. Optional AI or cloud features are labelled before use, and the full policy on this page describes exactly what they transmit.',
      'Contact messages store the name, email, category and message you provide so we can reply. Tool feedback and reviews are stored in Cloudflare Durable Objects; a review is shown publicly only after the site owner approves it, with only the display name, rating and text you chose to share.',
      'Analytics storage defaults to denied until you accept it. Advertising is not activated by default in the current site. Questions about your data: support@toolscresta.com or the contact page.'
    ]]
  ],
  '/terms/': [
    ['Terms of Service — key points', [
      'ToolsCresta utilities are provided free, as-is and as-available, without warranties of uninterrupted uptime or specific compression results.',
      'You keep full ownership of, and responsibility for, the files and content you process, and you must hold the rights needed to process them.',
      'To the maximum extent permitted by law, ToolsCresta and its operators are not liable for indirect, incidental or consequential damages from using the tools.'
    ]]
  ],
  '/acceptable-use/': [
    ['Acceptable Use — key points', [
      'Do not upload malicious files, generate QR codes to phishing or fraud sites, process illegal content, probe or exploit the site, bypass rate limits, or run automated scrapers and denial-of-service floods.',
      'Violations may lead to throttling, blocking and referral to law enforcement where criminal activity is detected.'
    ]]
  ],
  '/copyright-dmca/': [
    ['Copyright and DMCA — key points', [
      'ToolsCresta respects creators’ intellectual property and reviews copyright complaints about content hosted on this website. User-processed files are not retained on our servers.',
      'To report suspected infringement, send a written notice through the contact page selecting Copyright/DMCA, identifying the work, the material and its URL, and your contact details and signature.'
    ]]
  ],
  '/contact/': [
    ['Email support', [
      'You can email ToolsCresta support directly at support@toolscresta.com, or use the contact form on this page. Both reach the same team; email is best if the form is not working for you.'
    ]],
    ['What to include so we can help', [
      'For a tool error, tell us which tool you used, what kind of file it was (for example a scanned PDF or a large video), your browser and device, and the exact message you saw. Please do not attach private documents; a description of the file type and size is enough for us to reproduce most problems.',
      'For a feature request, describe the job you were trying to finish rather than only the button you expected. For copyright questions, link to the page involved. For privacy requests, say what data you believe ToolsCresta holds; most tools process files in your browser and store nothing, and the privacy policy explains the exceptions.'
    ]],
    ['Before you write', [
      'Many answers are already on the tool pages: scanned PDFs need OCR before PDF to Word conversion, JPG cannot hold a transparent background, the background remover downloads its model on first use, and some PDFs are already optimized and will not compress further. The guides on the blog explain these cases step by step.'
    ]]
  ]
};
const routeByPath = Object.fromEntries(routes.map(route => [route[0], route]));
// Tool -> its real related guide(s). Only existing posts, no forced links.
const relatedGuides = {
  '/qr-code-generator/': ['/blog/how-qr-codes-work-and-when-to-use-them/', '/blog/how-to-make-whatsapp-qr-code-free/'],
  '/compress-pdf/': ['/blog/how-to-reduce-pdf-file-size-without-ruining-readability/', '/blog/compress-multiple-pdfs-at-once/'],
  '/image-to-pdf/': ['/blog/how-to-convert-jpg-to-pdf-online-free/'],
  '/background-remover/': ['/blog/how-to-remove-background-from-image-free/', '/blog/transparent-png-vs-jpeg-which-format-should-you-use/'],
  '/wedding-card-maker/': ['/blog/how-to-make-wedding-card-online-free-whatsapp/'],
  '/pdf-to-word/': ['/blog/how-to-convert-pdf-to-word-online-free/'],
  '/birthday-card-maker/': ['/blog/birthday-card-with-name-and-photo/'],
  '/ocr-pdf/': ['/blog/how-to-ocr-urdu-pdf-online-free/'],
  '/redact-pdf/': ['/blog/how-to-redact-pdf-permanently-online-free/'],
  '/merge-pdf/': ['/blog/merge-pdf-without-uploading/'],
  '/visiting-card-generator/': ['/blog/visiting-card-with-qr-code/'],
  '/add-page-numbers/': ['/blog/how-to-add-page-numbers-to-pdf/'],
  '/repair-pdf/': ['/blog/repair-corrupted-pdf-online/'],
  '/compare-pdf/': ['/blog/compare-two-pdf-files-online/'],
  '/extract-images-from-pdf/': ['/blog/extract-images-from-pdf-online/'],
  '/html-to-pdf/': ['/blog/html-to-pdf-urdu-arabic-text/'],
  '/image-compressor/': ['/blog/compress-image-to-100-kb-online-free/']
};
const guidesNav = route => {
  const guides = (relatedGuides[route] || []).map(path =>
    '<li><a href="' + escapeText(absoluteUrl(path)) + '">' +
    escapeText(routeByPath[path][1].split(' | ')[0]) + '</a></li>').join('');
  return '<nav aria-label="ToolsCresta guides"><h2>Guides</h2><ul>' + guides +
    '<li><a href="' + escapeText(absoluteUrl('/blog/')) + '">All free online tools guides</a></li></ul></nav>';
};
const relatedNav = route => {
  const paths = relatedTools[route] || routes.filter(([path]) => !path.startsWith('/blog/') && path !== route).map(([path]) => path);
  const items = paths.map(path => {
    const target = routeByPath[path];
    const label = target[4] || target[1].split(' | ')[0];
    return '<li><a href="' + escapeText(absoluteUrl(path)) + '">' + escapeText(label) + '</a></li>';
  }).join('\n');
  return '<nav aria-label="Related ToolsCresta tools"><h2>Related free tools</h2><ul>' + items + '</ul></nav>';
};

for (const [route, title, description, introduction, heading] of routes) {
  const loc = absoluteUrl(route);
  const help = routeGuidance[route] || [];
  const usefulText = help.length
    ? '<section><h2>How this works</h2>' + help.map(paragraph => '<p>' + escapeText(paragraph) + '</p>').join('') + '</section>' : '';
  const faqs = routeFaqs[route] || [];
  // Batch 2: keyword-rich copy (intro + steps + uses) rendered right after the
  // intro paragraph, before "How this works". Only homepage + tool pages have
  // an entry in routeCopy; blog, about and policy pages render nothing here.
  const copy = routeCopy[route] || null;
  const copyHtml = copy
    ? '<section><p>' + escapeText(copy.intro) + '</p></section>' +
      '<section><h2>How to use</h2><ol>' + copy.steps.map(step => '<li>' + escapeText(step) + '</li>').join('') + '</ol></section>' +
      '<section><h2>What you can use it for</h2><ul>' + copy.uses.map(use => '<li>' + escapeText(use) + '</li>').join('') + '</ul></section>' +
      (copy.details ? '<section><h2>' + escapeText(copy.detailsHeading || 'Good to know') + '</h2>' +
        copy.details.map(paragraph => '<p>' + escapeText(paragraph) + '</p>').join('') + '</section>' : '')
    : '';
  const faqHtml = faqs.length
    ? '<section><h2>Frequently asked questions</h2>' + faqs.map(({ q, a }) =>
      '<h3>' + escapeText(q) + '</h3><p>' + escapeText(a) + '</p>').join('') + '</section>' : '';
  const article = blogArticles[route];
  const blogQuick = blogQuickAnswers[route] || null;
  const blogQuickHtml = blogQuick
    ? '<section><h2>Quick answer</h2><p>' + escapeText(blogQuick.quickAnswer) + '</p>' +
      '<table><caption>Key facts</caption><tbody>' +
      blogQuick.facts.map(([label, value]) => '<tr><th scope="row">' + escapeText(label) +
        '</th><td>' + escapeText(value) + '</td></tr>').join('') +
      '</tbody></table></section>'
    : '';
  const articleHtml = article ? '<article>' + blogQuickHtml + article.html + '</article>' : '';
  // FAQ schema is extracted from the visible article FAQ, so schema and
  // page text cannot drift apart.
  const stripTags = html => html.replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
  const articleFaqs = article
    ? [...article.html.matchAll(/<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/g)]
        .map(([, q, a]) => ({ q: stripTags(q), a: stripTags(a) }))
        .filter(({ q }) => q.endsWith('?'))
    : [];
  const schemaFaqs = faqs.length ? faqs : articleFaqs;
  const sectionsHtml = (staticSections[route] || []).map(([heading, paragraphs]) =>
    '<section><h2>' + escapeText(heading) + '</h2>' +
    paragraphs.map(paragraph => '<p>' + escapeText(paragraph) + '</p>').join('') + '</section>').join('');
  const blogListHtml = route === '/blog/'
    ? '<section><h2>Latest guides</h2><ul>' + Object.entries(blogArticles)
        .sort((a, b) => b[1].datePublished.localeCompare(a[1].datePublished))
        .map(([path, post]) => '<li><a href="' + escapeText(absoluteUrl(path)) + '">' +
          escapeText(post.title) + '</a></li>').join('') + '</ul></section>'
    : '';
  // AEO: answer-first Quick answer + facts table right after the intro,
  // before the longer copy — the block answer engines quote.
  const aeo = aeoContent[route] || null;
  const aeoHtml = aeo
    ? '<section><h2>Quick answer</h2><p>' + escapeText(aeo.quickAnswer) + '</p>' +
      '<table><caption>Key facts</caption><tbody>' +
      aeo.facts.map(([label, value]) => '<tr><th scope="row">' + escapeText(label) +
        '</th><td>' + escapeText(value) + '</td></tr>').join('') +
      '</tbody></table></section>'
    : '';
  const newYearBannerHtml = route === '/' && new Date() <= new Date('2027-01-02T23:59:59')
    ? '<section><h2>✦ Happy New Year 2027 — Free Online Tools for Everyone</h2><p>PDF, QR, image, video aur card tools — free, no sign up, no watermark. Naye saal ka card banao aur apno ko bhejo. ' +
      '<a href="' + canonicalOrigin + '/ai-card-generator/?occasion=new-year">Make a New Year Card</a></p></section>'
    : '';
  const fallback = '<div id="root"><main>' + newYearBannerHtml + '<h1>' + escapeText(heading || title.split(' | ')[0]) +
    '</h1><p>' + escapeText(introduction) + '</p>' + aeoHtml + copyHtml + usefulText + sectionsHtml + blogListHtml + articleHtml + faqHtml +
    relatedNav(route) + guidesNav(route) + '</main></div>';
  // The schema mirrors visible page content. No review counts or fictitious ratings.
  // Entity graph: Organization (ToolsCresta) founded by Person (Moavia Hassan,
  // named on About and in the footer), WebSite published by the Organization.
  const organization = {
    '@type': 'Organization', '@id': canonicalOrigin + '/#organization',
    name: 'ToolsCresta', url: canonicalOrigin + '/',
    description: 'Free online tools for PDF files, QR codes, images, video, cards and calculators that run in your browser.',
    logo: canonicalOrigin + '/assets/og-image.jpg',
    email: 'support@toolscresta.com',
    contactPoint: {
      '@type': 'ContactPoint', email: 'support@toolscresta.com',
      contactType: 'customer support', url: canonicalOrigin + '/contact/'
    },
    knowsAbout: ['edit PDF online', 'PDF to Word converter', 'Word to PDF converter',
      'free QR code generator', 'remove background from image', 'compress PDF online',
      'JPG to PDF converter', 'merge PDF online', 'split PDF online', 'rotate PDF online', 'protect PDF online', 'unlock PDF online', 'compress video online', 'visiting card maker',
      'wedding card maker', 'birthday card maker', 'AI card generator', 'image compressor', 'image resizer', 'JPG PNG WebP converter', 'animated invitation maker', 'percentage calculator', 'GPA calculator', 'CGPA calculator', 'BMI calculator', 'EMI calculator', 'password generator', 'word counter'],
    founder: { '@id': canonicalOrigin + '/#founder' }
  };
  const founder = {
    '@type': 'Person', '@id': canonicalOrigin + '/#founder',
    name: 'Moavia Hassan', url: canonicalOrigin + '/about/',
    sameAs: ['https://moaviaseo.com/'],
    worksFor: { '@id': canonicalOrigin + '/#organization' }
  };
  const website = {
    '@type': 'WebSite', '@id': canonicalOrigin + '/#website',
    name: 'ToolsCresta', url: canonicalOrigin + '/',
    publisher: { '@id': canonicalOrigin + '/#organization' }
  };
  const graph = [
    organization, founder, website,
    {
      '@type': route === '/about/' ? 'AboutPage' : 'WebPage',
      '@id': loc + '#webpage', name: title, description, url: loc,
      dateModified: blogArticles[route] ? blogArticles[route].dateModified : ((phase1Routes.some(([path]) => path === route) || phase2Routes.some(([path]) => path === route) || phase4Routes.some(([path]) => path === route)) ? '2027-01-02' : aeoContent[route] ? '2027-01-01' : '2026-12-20'),
      isPartOf: { '@id': canonicalOrigin + '/#website' },
      publisher: { '@id': canonicalOrigin + '/#organization' },
      ...(route === '/about/' ? { about: { '@id': canonicalOrigin + '/#organization' } } : {})
    }
  ];
  // Tool pages: SoftwareApplication + HowTo from the visible steps. The
  // homepage is not a single application, so it gets neither.
  if (aeo && route !== '/' && copy) {
    graph.push({
      '@type': 'SoftwareApplication', '@id': loc + '#app',
      name: 'ToolsCresta ' + (heading || title.split(' | ')[0]),
      description: aeo.quickAnswer, url: loc,
      applicationCategory: aeo.applicationCategory || 'UtilityApplication',
      operatingSystem: 'Any (web browser)',
      browserRequirements: 'Requires a modern web browser with JavaScript',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      publisher: { '@id': canonicalOrigin + '/#organization' },
      featureList: aeo.facts.map(([label, value]) => label + ': ' + value)
    });
    graph.push({
      '@type': 'HowTo', '@id': loc + '#howto',
      name: 'How to use ' + (heading || title.split(' | ')[0]),
      description: aeo.quickAnswer,
      step: copy.steps.map((step, i) => ({
        '@type': 'HowToStep', position: i + 1, name: 'Step ' + (i + 1), text: step
      }))
    });
  }
  const calculatorRoutes = new Set(phase1Routes.map(([path]) => path));
  const categoryAnchors = {
    'Video Tools': '/#qr-image-video-tools',
    'Image Tools': '/#qr-image-video-tools',
    'PDF Tools': '/#pdf-document-tools',
    'Utilities': '/#calculators-everyday-utilities',
    'AI Tools': '/#ai-tools',
  };
  const crumbs = route.startsWith('/blog/') && route !== '/blog/'
    ? [['/', 'Home'], ['/blog/', 'Guides'], [route, title.split(' | ')[0]]]
    : calculatorRoutes.has(route) && route !== '/calculators/'
      ? [['/', 'Home'], ['/calculators/', 'Calculators'], [route, title.split(' | ')[0]]]
      : (phase2Categories[route] || phase4Categories[route])
        ? [['/', 'Home'], [categoryAnchors[phase2Categories[route] || phase4Categories[route]], phase2Categories[route] || phase4Categories[route]], [route, title.split(' | ')[0]]]
        : [['/', 'Home'], ...(route === '/' ? [] : [[route, title.split(' | ')[0]]])];
  const crumbSchema = route === '/' ? '' : '<script type="application/ld+json">' +
    JSON.stringify({ '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: crumbs.map(([path, name], i) => ({
        '@type': 'ListItem', position: i + 1, name,
        item: path.includes('#') ? canonicalOrigin + path : absoluteUrl(path)
      }))
    }).replace(/</g, '\\u003c') + '</script>';
  const faqSchema = schemaFaqs.length ? '<script type="application/ld+json">' +
    JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage',
      mainEntity: schemaFaqs.map(({ q, a }) => ({ '@type': 'Question', name: q,
        acceptedAnswer: { '@type': 'Answer', text: a } }))
    }).replace(/</g, '\\u003c') + '</script>' : '';
  const articleSchema = article ? '<script type="application/ld+json">' +
    JSON.stringify({ '@context': 'https://schema.org', '@type': 'Article',
      headline: article.title, description: blogQuick ? blogQuick.quickAnswer : description, mainEntityOfPage: loc, author: { '@type': 'Organization', name: article.author },
      publisher: { '@id': canonicalOrigin + '/#organization' },
      datePublished: article.datePublished, dateModified: article.dateModified, url: loc,
      isPartOf: { '@id': canonicalOrigin + '/#website' }
    }).replace(/</g, '\\u003c') + '</script>' : '';
  // Per-page og:image (WhatsApp/Facebook preview): each tool gets its own
  // 1200x630 PNG generated at build time by scripts/generate-og-images.mjs
  // into dist/assets/og/<tool>.png; homepage and blog index get home/blog
  // variants; other pages keep the branded default. A tag is emitted only
  // when the generated file exists in dist — never a broken preview.
  const ogSlug = route === '/' ? 'home'
    : route === '/blog/' || route.startsWith('/blog/') ? 'blog'
    : route.replace(/^\/|\/$/g, '');
  const ogPng = join(root, 'assets', 'og', ogSlug + '.png');
  const ogImagePath = existsSync(ogPng) ? '/assets/og/' + ogSlug + '.png'
    : existsSync(join(root, 'assets', 'og-image.jpg')) ? '/assets/og-image.jpg' : null;
  const hasOgImage = Boolean(ogImagePath);
  const ogImageTags = hasOgImage ? [
    '<meta property="og:image" content="' + canonicalOrigin + ogImagePath + '" />',
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    '<meta property="og:image:alt" content="' + escapeText(title.split(' | ')[0]) + ' — ToolsCresta" />',
    '<meta name="twitter:image" content="' + canonicalOrigin + ogImagePath + '" />',
    '<meta name="twitter:image:alt" content="' + escapeText(title.split(' | ')[0]) + ' — ToolsCresta" />'
  ] : [];
  if (ogImagePath) {
    graph[3].image = canonicalOrigin + ogImagePath;
    const app = graph.find(entry => entry['@type'] === 'SoftwareApplication');
    if (app) app.image = canonicalOrigin + ogImagePath;
  }
  const webPageSchema = { '@context': 'https://schema.org', '@graph': graph };
  const tags = [
    '<link rel="canonical" href="' + escapeText(loc) + '" />',
    '<meta property="og:title" content="' + escapeText(title) + '" />',
    '<meta property="og:description" content="' + escapeText(description) + '" />',
    '<meta property="og:url" content="' + escapeText(loc) + '" />',
    '<meta property="og:site_name" content="ToolsCresta" />',
    '<meta property="og:type" content="' + (route.startsWith('/blog/') && route !== '/blog/' ? 'article' : 'website') + '" />',
    '<meta name="twitter:card" content="' + (hasOgImage ? 'summary_large_image' : 'summary') + '" />',
    '<meta name="twitter:title" content="' + escapeText(title) + '" />',
    '<meta name="twitter:description" content="' + escapeText(description) + '" />',
    ...ogImageTags,
    '<script type="application/ld+json">' + JSON.stringify(webPageSchema).replace(/</g, '\\u003c') + '</script>',
    crumbSchema,
    faqSchema,
    articleSchema
  ].join('\n');
  const htmlWithoutOldSocialTags = homeHtml
    .replace(/<meta property="og:(?:title|description|type|url|site_name|image(?::[a-z]+)?)"[^>]*>\s*/gi, '')
    .replace(/<meta name="twitter:(?:card|title|description|image(?::alt)?)"[^>]*>\s*/gi, '');
  let html = htmlWithoutOldSocialTags
    .replace(/<title>[\s\S]*?<\/title>/i, '<title>' + escapeText(title) + '</title>')
    .replace(/<meta name="description" content="[^"]*"\s*\/?>/i, '<meta name="description" content="' + escapeText(description) + '" />')
    .replace('<div id="root"></div>', fallback)
    .replace('</head>', tags + '\n</head>');

  if (route === '/') {
    writeFileSync(join(root, 'index.html'), html);
  } else {
    const relative = route.replace(/^\/|\/$/g, '');
    const dir = join(root, relative);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), html);
  }
}
// The private admin route needs a real 200 entrypoint on GitHub Pages.
// It is deliberately omitted from the public sitemap and navigation.
const adminHtml = homeHtml
  .replace(/<title>[\s\S]*?<\/title>/i, '<title>ToolsCresta Admin Sign-in</title>')
  .replace('<div id="root"></div>', '<div id="root"><main><h1>ToolsCresta Admin Portal</h1><p>Authorized Google account sign-in required.</p></main></div>')
  .replace('</head>', '<meta name="robots" content="noindex, nofollow" />\n  </head>');
mkdirSync(join(root, 'admin'), { recursive: true });
writeFileSync(join(root, 'admin', 'index.html'), adminHtml);

// Animated invitations carry personal details inside the link hash, which
// never reaches a server. The entrypoint is a real 200 so shared links open
// on GitHub Pages, but it is noindex and stays out of the sitemap.
const inviteHtml = homeHtml
  .replace(/<title>[\s\S]*?<\/title>/i, '<title>Invitation | ToolsCresta</title>')
  .replace('<div id="root"></div>', '<div id="root"><main><h1>ToolsCresta Invitation</h1><p>Open the complete invitation link you were sent to see the animated invitation.</p></main></div>')
  .replace('</head>', '<meta name="robots" content="noindex, nofollow" />\n</head>');
mkdirSync(join(root, 'invite'), { recursive: true });
writeFileSync(join(root, 'invite', 'index.html'), inviteHtml);

// Legacy alias routes the SPA router still accepts need real entrypoints,
// otherwise the Worker's 404-page handling would 404 a working alias.
// They canonicalize to the primary route and stay out of the sitemap.
for (const [alias, primary, title] of [
  ['visiting-card', '/visiting-card-generator/', 'Visiting Card Maker Online Free | ToolsCresta'],
  ['visiting-card-maker', '/visiting-card-generator/', 'Visiting Card Maker Online Free | ToolsCresta'],
  ['video-compressor', '/compress-video/', 'Compress Video Online Free | ToolsCresta'],
  // Old combined AI tool split into /ai-summarizer/ + /chat-with-pdf/;
  // the old URL redirects to the summarizer (also in public/_redirects).
  ['ai-pdf-summarizer', '/ai-summarizer/', 'AI Summarizer Online Free — Text & PDF | ToolsCresta'],
]) {
  let aliasHtml = homeHtml
    .replace(/<title>[\s\S]*?<\/title>/i, '<title>' + title + '</title>')
    .replace(/<link rel="canonical"[^>]*>/i, '<link rel="canonical" href="' + canonicalOrigin + primary + '" />');
  if (!aliasHtml.includes('rel="canonical"')) {
    aliasHtml = aliasHtml.replace('</head>',
      '<link rel="canonical" href="' + canonicalOrigin + primary + '" />\n  </head>');
  }
  if (alias === 'ai-pdf-summarizer') {
    aliasHtml = aliasHtml.replace('</head>',
      // Relative so the redirect also works on the GitHub Pages mirror base.
      '<meta http-equiv="refresh" content="0; url=..' + primary + '" />\n  </head>');
  }
  mkdirSync(join(root, alias), { recursive: true });
  writeFileSync(join(root, alias, 'index.html'), aliasHtml);
}

// A real 404 must not look like an indexable copy of the homepage.
const notFoundHtml = homeHtml
  .replace(/<title>[\s\S]*?<\/title>/i, '<title>Page not found | ToolsCresta</title>')
  .replace('<div id="root"></div>', '<div id="root"><main><h1>Page not found</h1><p>This page is unavailable.</p><a href="' + canonicalOrigin + '/">ToolsCresta home</a></main></div>')
  .replace('</head>', '<meta name="robots" content="noindex, follow" />\n</head>');
writeFileSync(join(root, '404.html'), notFoundHtml);

// Pages whose title/description/copy changed in the 2026-12-24 SEO fix.
const changedRoutes = new Set(['/', '/qr-code-generator/', '/merge-pdf/', '/split-pdf/', '/rotate-pdf/', '/organize-pdf/', '/pdf-to-excel/', '/excel-to-pdf/', '/sign-pdf/', '/ocr-pdf/', '/protect-pdf/', '/unlock-pdf/', '/pdf-to-jpg/', '/compress-pdf/', '/image-to-pdf/',
  '/edit-pdf/', '/background-remover/', '/visiting-card-generator/', '/ai-card-generator/',
  '/wedding-card-maker/', '/birthday-card-maker/', '/pdf-to-word/', '/word-to-pdf/',
  '/compress-video/', '/watermark-pdf/', '/add-page-numbers/', '/crop-pdf/', '/html-to-pdf/', '/repair-pdf/', '/compare-pdf/', '/redact-pdf/', '/blog/', '/blog/how-to-reduce-pdf-file-size-without-ruining-readability/',
  '/blog/transparent-png-vs-jpeg-which-format-should-you-use/',
  '/blog/how-to-make-wedding-card-online-free-whatsapp/',
  '/blog/how-to-convert-jpg-to-pdf-online-free/', '/about/', '/contact/']);
const changedRoutes20261226 = new Set(['/blog/how-to-make-whatsapp-qr-code-free/', '/blog/birthday-card-with-name-and-photo/', '/blog/how-to-ocr-urdu-pdf-online-free/', '/blog/how-to-redact-pdf-permanently-online-free/', '/blog/compress-multiple-pdfs-at-once/', '/blog/merge-pdf-without-uploading/', '/blog/visiting-card-with-qr-code/', '/blog/how-to-add-page-numbers-to-pdf/', '/blog/repair-corrupted-pdf-online/', '/blog/compare-two-pdf-files-online/', '/blog/extract-images-from-pdf-online/', '/blog/html-to-pdf-urdu-arabic-text/', '/qr-code-generator/', '/birthday-card-maker/', '/ocr-pdf/', '/redact-pdf/', '/compress-pdf/', '/merge-pdf/', '/visiting-card-generator/', '/add-page-numbers/', '/repair-pdf/', '/compare-pdf/', '/extract-images-from-pdf/', '/html-to-pdf/', '/wedding-card-maker/', '/blog/', '/blog/how-to-make-wedding-card-online-free-whatsapp/', '/blog/transparent-png-vs-jpeg-which-format-should-you-use/']);
const changedRoutes20261229 = new Set(['/','/about/','/privacy-policy/','/terms/','/acceptable-use/','/copyright-dmca/','/image-compressor/','/image-resizer/','/image-converter/','/invitation-maker/','/background-remover/','/image-to-pdf/','/wedding-card-maker/','/birthday-card-maker/']);
const changedRoutes20261230 = new Set(['/blog/happy-new-year-2027-wishes-and-card-maker/', '/blog/compress-image-to-100-kb-online-free/', '/blog/', '/image-compressor/', '/ai-card-generator/',
  // 2026-12-30 prerender pass: per-tool OG images on every tool page,
  // unique copy for the seven templated PDF tools, robots /invite/ rule.
  '/', '/qr-code-generator/', '/compress-pdf/', '/merge-pdf/', '/split-pdf/', '/rotate-pdf/', '/organize-pdf/',
  '/sign-pdf/', '/ocr-pdf/', '/pdf-to-powerpoint/', '/powerpoint-to-pdf/', '/extract-images-from-pdf/',
  '/watermark-pdf/', '/add-page-numbers/', '/crop-pdf/', '/html-to-pdf/', '/repair-pdf/', '/compare-pdf/',
  '/redact-pdf/', '/protect-pdf/', '/unlock-pdf/', '/pdf-to-excel/', '/excel-to-pdf/', '/pdf-to-jpg/',
  '/image-to-pdf/', '/edit-pdf/', '/background-remover/', '/visiting-card-generator/', '/ai-card-generator/',
  '/wedding-card-maker/', '/birthday-card-maker/', '/pdf-to-word/', '/word-to-pdf/', '/compress-video/',
  '/image-resizer/', '/image-converter/', '/invitation-maker/']);
const changedRoutes20270102 = new Set(['/scan-to-pdf/', '/ai-summarizer/', '/chat-with-pdf/', '/heic-to-jpg/', '/pdf-to-text/', '/fill-pdf-form/', '/', '/about/', ...phase1Routes.map(([path]) => path), ...phase2Routes.map(([path]) => path), ...phase4Routes.map(([path]) => path)]);
const xml = '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  routes.map(([route]) => '  <url><loc>' + escapeText(absoluteUrl(route)) + '</loc><lastmod>' +
    (changedRoutes20270102.has(route) ? '2027-01-02' : (aeoContent[route] || blogArticles[route]) ? '2027-01-01' : changedRoutes20261230.has(route) ? '2026-12-30' : changedRoutes20261229.has(route) ? '2026-12-29' : changedRoutes20261226.has(route) ? '2026-12-26' : changedRoutes.has(route) ? '2026-12-24' : blogArticles[route] ? blogArticles[route].dateModified : '2026-12-20') + '</lastmod></url>').join('\n') +
  '\n</urlset>\n';
writeFileSync(join(root, 'sitemap.xml'), xml);
// GEO: search and AI answer-engine crawlers are welcomed by name so
// generative engines (ChatGPT, Perplexity, Google AI, Gemini, Claude) can
// cite the real tool facts in llms.txt / llms-full.txt. Allow crawlers to
// read the admin page's noindex header; do not index API routes.
const aiCrawlers = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot',
  'Claude-User', 'anthropic-ai', 'PerplexityBot', 'Perplexity-User',
  'Google-Extended', 'Applebot-Extended', 'CCBot'];
const robotsGroup = agent =>
  'User-agent: ' + agent + '\nAllow: ' + base + '\nDisallow: ' + base + 'api/\nDisallow: ' + base + 'invite/\n';
writeFileSync(join(root, 'robots.txt'),
  '# ToolsCresta welcomes search and AI answer-engine crawlers.\n' +
  ['*', ...aiCrawlers].map(robotsGroup).join('\n') +
  '\nSitemap: ' + canonicalOrigin + '/sitemap.xml\n');
console.log('Prepared', routes.length, 'crawlable route entrypoints, sitemap.xml and robots.txt for GitHub Pages.');
