/**
 * Keyword-rich page copy for ToolsCresta's static (no-JS) page HTML. (Batch 2)
 *
 * One entry per route: the homepage and the 13 tool pages. Each entry has an
 * intro (60-90 words, primary keyword in the first sentence), 3-4 short
 * how-to steps, and 2-3 real use cases. Rendered into the static HTML
 * fallback by scripts/prepare-pages-seo.mjs, after the existing intro
 * paragraph and before the "How this works" section.
 *
 * Sources: keyword research (workspace/toolscresta-seo/keyword-research-2026-12-01.json),
 * live-site audit (workspace/toolscresta-seo/audit-live-site-2026-11-30.md) and
 * the site's own copy in scripts/prepare-pages-seo.mjs (routeGuidance).
 * Nothing here invents a feature, limit, price or claim the site does not state.
 * Deliberately NOT claimed anywhere: QR logo upload, dynamic QR codes,
 * scanned-PDF OCR, AI image generation, video output-format / target-size
 * options, Nikah / Walima / Mehndi templates, form-field filling, batch
 * processing, or any size-specific compression promise.
 *
 * Keyed by route.
 */
import { phase1RouteCopy } from './phase1-tools-data.mjs';
import { phase2RouteCopy } from './phase2-tools-data.mjs';
import { phase4RouteCopy } from './phase4-tools-data.mjs';

export const routeCopy = {
  '/': {
    intro: 'ToolsCresta brings together free online tools for everyday QR, PDF and image jobs in one place, ready to use in your browser. You can create a QR code, compress a PDF or an image, resize a photo for Instagram, convert between JPG, PNG and WebP, edit a document, remove a photo background, or design a visiting, wedding or birthday card. The core tools are free browser tools with no sign up and no download, and many tools process your files on your own device instead of sending them to a server.',
    steps: [
      'Pick a tool from the list below — QR, PDF, image or card tools.',
      'Follow the on-screen steps for that tool; most jobs take under a minute.',
      'Download the finished file and check it before sharing or printing.'
    ],
    uses: [
      'Make a QR code for a shop, menu or event poster.',
      'Shrink a PDF to email it, or turn phone photos into one PDF.',
      'Design a visiting card or a wedding invitation without paid software.'
    ],
    detailsHeading: 'Why use free online tools in your browser?',
    details: [
      'ToolsCresta groups the jobs people search for most — PDF tools, a QR code generator, image tools and card makers — into one place, so you do not need separate apps for each task. Core tools run in your browser with no sign up, and many process files on your own device instead of uploading them to a server.',
      'Every tool states its real limits before you start: scanned PDFs need OCR, the background remover downloads its AI model on first use, and optional AI card features are verified and rate-limited. That honesty is deliberate — the free browser tools stay free, and anything optional is labelled.'
    ]
  },
  '/qr-code-generator/': {
    intro: 'This free QR code generator online creates static QR codes in your browser — no account and no sign up needed. Make a QR code for a website link, a WhatsApp chat with a prefilled message, Wi-Fi access, a vCard contact, an email, a phone call, an SMS, a map location, a calendar event or plain text. Style it with colour palettes, module and corner shapes, a Scan me frame and your own logo, then download PNG, JPG or vector SVG. The code is static, so it never expires and has no scan limit, but the content inside cannot be changed after you print it.',
    steps: [
      'Choose a type — URL, WhatsApp, Wi-Fi, vCard, email, phone, SMS, location, event or text — and enter your content.',
      'Style the code with colours, shapes, a frame and an optional logo, and check the live preview.',
      'Download the code as PNG, JPG or SVG.',
      'Test the printed code with your phone before using it publicly.'
    ],
    uses: [
      'Put a QR code on a menu, poster or shop counter so customers reach your website.',
      'Share Wi-Fi details with guests without spelling out the password.',
      'Add a QR code to a visiting card so people can save your contact in one scan.',
      'Put a WhatsApp QR on packaging or a shop counter so customers start a chat in one scan.',
      'Add an event QR to an invitation so guests save the date to their calendar.'
    ],
    detailsHeading: 'WhatsApp, Wi-Fi and logo QR codes',
    details: [
      'A WhatsApp QR code generator is built in: enter your number and a prefilled message, and anyone who scans starts a chat with you in one tap. The Wi-Fi QR code generator does the same for guests — they scan and join your network without typing the password, which stays masked on screen while you enter it.',
      'You can also create a QR code with logo in the centre, choose module and corner shapes, and pick from colour palettes with a contrast warning if the code may not scan. Because these are static codes, the content is inside the image itself: there is no expiry date and no scan limit, but you cannot edit the destination after printing, so check the link before you print.'
    ]
  },
  '/compress-pdf/': {
    intro: 'Use this tool to compress PDF online free in your browser, with real before-and-after file sizes instead of estimates. The PDF compressor works on your own device: select a PDF, check its original byte size, and download the smaller file when the result is ready. Reduce PDF file size for emailing, uploading or archiving — but keep in mind that some already-optimized files will not shrink further, and the tool says so honestly instead of damaging your text to force a smaller file.',
    steps: [
      'Select a PDF and review its original byte size.',
      'Let the tool optimize the PDF structure on your device.',
      'Compare the real before-and-after sizes.',
      'Download the result — or keep the original if the file cannot shrink further.'
    ],
    uses: [
      'Shrink a PDF so it fits an email attachment or upload limit.',
      'Archive large reports and scans in less space.',
      'Prepare a PDF for sharing when the original is too big to send.'
    ],
    detailsHeading: 'Reduce PDF file size without ruining readability',
    details: [
      'Most large PDFs are large because of images. It recompresses embedded images at three levels — Light, Balanced and Strong — while keeping text selectable and vector content untouched, so the document stays sharp where it matters. You see the real before-and-after sizes, measured in bytes, not an estimate.',
      'If a PDF is already optimized, or contains no images to recompress, the tool returns your original file unchanged and says so instead of damaging quality to force a smaller number. That makes it safe for contracts, reports and scanned documents you need to email or upload under a size limit.'
    ]
  },
  '/merge-pdf/': {
    intro: 'Use this tool to merge PDF online free and combine PDF files into one document, right in your browser. Add two or more PDFs, see the real page count and size of each file, drag them into the order you want, and download a single combined PDF. There is no sign up and no watermark, and your files are never uploaded to a server. Pages are copied exactly as they are, so text stays selectable and images keep their quality. You can merge up to 20 PDFs at a time, 25 MB each and 100 MB in total.',
    steps: [
      'Select or drag in two or more PDF files (up to 20, 25 MB each).',
      'Check each file page count and size, then drag files into the order you want.',
      'Click Merge and watch the real progress as each file is added.',
      'Download the combined PDF and check the page order before sharing.'
    ],
    uses: [
      'Combine a cover letter, CV and certificates into one application PDF.',
      'Join scanned pages, invoices or statements into a single document to email.',
      'Put chapters or report sections together in reading order.'
    ],
    detailsHeading: 'Combine PDF files without uploading them',
    details: [
      'Most merge PDF tools upload your documents to their server before combining them. This PDF merger runs entirely in your browser: the files you select stay on your own device, which matters for contracts, bank statements and ID scans. Every file shows its real page count and size before you merge, a damaged or password-protected file is named with the reason instead of failing silently, and the finished PDF is verified page by page before download.',
      'Because pages are copied rather than re-rendered, selectable text, links, images and page sizes are preserved exactly, and different page sizes can sit in the same document. If the combined file is too large to email, run it through the free Compress PDF tool afterwards. Password-protected PDFs must be unlocked first — the tool never asks for your password.'
    ]
  },
  '/split-pdf/': {
    intro: 'Use this tool to split PDF online free and extract PDF pages, right in your browser. Select one PDF, then extract pages like 1-3, 5 into a single file, split every page into its own PDF, or cut the document into ranges like 1-3; 4-6 — multiple files download together in one ZIP. There is no sign up and no watermark, and your file is never uploaded to a server. Pages are copied exactly as they are, so text stays selectable and images keep their quality. One PDF at a time, up to 25 MB and 500 pages.',
    steps: [
      'Select or drag in one PDF file (up to 25 MB and 500 pages) and check its page count.',
      'Choose extract pages, every page separate, or split by ranges.',
      'Type the pages or ranges you want, for example 1-3, 5 or 1-3; 4-6.',
      'Click split, watch the real progress, and download the PDF or ZIP.'
    ],
    uses: [
      'Extract one chapter, invoice or signed page from a long PDF to email.',
      'Split a scanned bundle into one PDF per page for filing or upload forms.',
      'Cut a report into sections so each team gets only its part.'
    ],
    detailsHeading: 'Extract PDF pages without uploading the document',
    details: [
      'Most split PDF tools upload your document to their server before cutting it. This PDF splitter runs entirely in your browser: the file you select stays on your own device, which matters for contracts, bank statements and ID scans. The real page count is shown before you split, page selections outside the document are rejected with a clear message, and every output file is verified page by page before download.',
      'Because pages are copied rather than re-rendered, selectable text, links, images and page sizes are preserved exactly. Extract mode makes one PDF from the pages you pick; every-page and ranges modes pack the separate PDFs into a single ZIP so nothing is lost. Password-protected PDFs must be unlocked first — the tool never asks for your password. To put pieces back together, use the free Merge PDF tool.'
    ]
  },
  '/rotate-pdf/': {
    intro: 'Use this tool to rotate PDF online free and turn PDF pages the right way up, right in your browser. Select one PDF, choose 90, 180 or 270 degrees, and rotate all pages or only the sideways ones like 1-3, 5. There is no sign up and no watermark, and your file is never uploaded to a server. Only each page rotation changes, so text stays selectable and images keep their quality. One PDF at a time, up to 25 MB and 500 pages.',
    steps: [
      'Select or drag in one PDF file (up to 25 MB and 500 pages) and check its page count.',
      'Choose 90 degrees clockwise, 180 degrees, or 90 degrees counter-clockwise.',
      'Rotate all pages, or type selected pages like 1-3, 5.',
      'Click rotate, watch the real progress, and download the fixed PDF.'
    ],
    uses: [
      'Fix phone-scanned pages that landed sideways or upside down.',
      'Turn a landscape page upright inside a portrait document.',
      'Straighten only the rotated pages in a mixed document.'
    ],
    detailsHeading: 'Rotate PDF pages without uploading the document',
    details: [
      'Most rotate PDF tools upload your document to their server before turning it. This PDF rotator runs entirely in your browser: the file you select stays on your own device, which matters for contracts, bank statements and ID scans. The real page count is shown before you rotate, page selections outside the document are rejected with a clear message, and every page rotation is verified before download.',
      'Existing page rotation is respected, so a page that is already sideways turned 90 degrees becomes upright instead of going further around. Because only the rotation changes, selectable text, links, images and page sizes are preserved exactly. Password-protected PDFs must be unlocked first — the tool never asks for your password. To rearrange or cut pages afterwards, use the free Split PDF or Merge PDF tools.'
    ]
  },
  '/organize-pdf/': {
    intro: 'Use this tool to organize PDF online free and reorder PDF pages, right in your browser. Select one PDF and every page appears as a preview: drag pages into the right order, delete pages you do not need, and rotate sideways pages 90 degrees at a time. There is no sign up and no watermark, and your file is never uploaded to a server. Pages are copied exactly as they are, so text stays selectable and images keep their quality. One PDF at a time, up to 25 MB and 200 pages.',
    steps: [
      'Select or drag in one PDF file (up to 25 MB and 200 pages) and wait for the page previews.',
      'Drag pages into the order you want, or use the arrow buttons on each page.',
      'Delete extra pages and rotate any sideways pages; restore deleted pages if you change your mind.',
      'Click create, watch the real progress, and download the organized PDF.'
    ],
    uses: [
      'Put scanned pages back into reading order before sharing the document.',
      'Delete blank pages, cover sheets or pages that should not be sent.',
      'Move an appendix or signed page to the front of a report.'
    ],
    detailsHeading: 'Reorder PDF pages without uploading the document',
    details: [
      'Most organize PDF tools upload your document to their server before rearranging it. This PDF organizer runs entirely in your browser: the file you select stays on your own device, which matters for contracts, bank statements and ID scans. Every page is previewed before you change anything, deleted pages can be restored before download, and the final page order is verified before the file is offered.',
      'Because pages are copied rather than re-rendered, selectable text, links, images and page sizes are preserved exactly, and rotating a page only changes its orientation. Password-protected PDFs must be unlocked first — the tool never asks for your password. To combine several documents, use the free Merge PDF tool; to cut pages into separate files, use Split PDF.'
    ]
  },
  '/pdf-to-excel/': {
    intro: 'Use this tool to convert PDF to Excel online free, right in your browser. Select one PDF and its selectable text is grouped into rows and columns by position, then written as an Excel XLSX workbook with one sheet per page, plus a CSV version. Amounts are kept as real numbers you can sum and sort. There is no sign up and no watermark, and your file is never uploaded to a server. One PDF at a time, up to 25 MB and 200 pages.',
    steps: [
      'Select or drag in one PDF file (up to 25 MB and 200 pages) that contains selectable text.',
      'Watch the real progress while each page is read and grouped into rows and columns.',
      'Check the preview of the first rows to confirm the table landed correctly.',
      'Download the Excel (.xlsx) workbook or the CSV file.'
    ],
    uses: [
      'Turn bank statement and invoice tables into spreadsheet rows you can total and reconcile.',
      'Extract price lists and report tables into XLSX for sorting and editing.',
      'Convert PDF data to CSV for import into accounting or inventory software.'
    ],
    detailsHeading: 'Convert PDF tables to Excel without uploading the document',
    details: [
      'Most PDF to Excel tools upload your document to their server before converting it. This converter runs entirely in your browser: the file you select stays on your own device, which matters for bank statements, invoices and salary slips. Each page becomes its own sheet, numbers stay numbers, and a preview shows the first rows before you download.',
      'Honest limit: the PDF must contain selectable text. Scanned or image-only PDFs need OCR, which this tool does not offer, and it says so plainly instead of returning an empty spreadsheet. Complex layouts with merged cells may need tidying in Excel afterwards. Password-protected PDFs must be unlocked first — the tool never asks for your password.'
    ]
  },
  '/excel-to-pdf/': {
    intro: 'Use this tool to convert Excel to PDF online free, right in your browser. Select one .xlsx or .csv file and every sheet is fitted to an A4 page as a clean table — wide tables turn landscape automatically — with the header row repeated on each page and page numbers in the footer. There is no sign up and no watermark, and your spreadsheet is never uploaded to a server. One file at a time, up to 25 MB.',
    steps: [
      'Select or drag in one Excel .xlsx or .csv file (up to 25 MB).',
      'Choose Auto, Landscape or Portrait page orientation.',
      'Check the preview of the first rows to confirm the sheet read correctly.',
      'Download the PDF table and share it anywhere.'
    ],
    uses: [
      'Send an invoice or price list as a PDF whose layout cannot shift.',
      'Share marks sheets, attendance and sales reports that cannot be edited by mistake.',
      'Archive a spreadsheet as a fixed PDF record.'
    ],
    detailsHeading: 'Convert Excel to PDF without uploading the spreadsheet',
    details: [
      'Most Excel to PDF tools upload your spreadsheet to their server before converting it. This converter runs entirely in your browser: the file you select stays on your own device, which matters for salary sheets, accounts and customer lists. Every sheet is converted, Excel dates come out as real dates, and a preview shows the first rows before you download.',
      'Honest limits: formulas show their last calculated value, and charts, images and exact Excel styling are not reproduced — the output is a clean table. Old .xls files must be saved as .xlsx in Excel first, and password-protected workbooks must have their password removed.'
    ]
  },
  '/pdf-to-powerpoint/': {
    intro: 'Use this tool to convert PDF to PowerPoint online free, right in your browser. Select one PDF and every page becomes a PowerPoint slide that looks exactly like the original page, with the page text added as an editable text box if you keep that option on. There is no sign up and no watermark, and your PDF is never uploaded to a server. One PDF at a time, up to 25 MB and 200 pages.',
    steps: [
      'Select or drag in one PDF file (up to 25 MB and 200 pages).',
      'Choose page image plus editable text, or full-page image only.',
      'Watch the real progress while each page becomes a slide.',
      'Download the PowerPoint (.pptx) file and open it in PowerPoint.'
    ],
    uses: [
      'Turn a PDF report or assignment into slides you can present.',
      'Recover a presentation from a PDF export of old slides.',
      'Share PDF content in a meeting as a slide deck.'
    ],
    detailsHeading: 'Convert PDF to PowerPoint without uploading the document',
    details: [
      'Most PDF to PowerPoint tools upload your document to their server before converting it. This converter runs entirely in your browser: the file you select stays on your own device. Each slide is a rendered page image, so fonts, tables and layout match the original exactly, and the selectable page text is placed beside it in an editable text box.',
      'Honest limit: words inside the slide image cannot be edited directly — edit the text box instead, or use PDF to Word for a fully editable document. Scanned PDFs still convert as page images, but their text box will be empty without OCR. Password-protected PDFs must be unlocked first.'
    ]
  },
  '/powerpoint-to-pdf/': {
    intro: 'Use this tool to convert PowerPoint to PDF online free, right in your browser. Select one .pptx file and every slide becomes a PDF page with its title, body text and JPG/PNG pictures. There is no sign up and no watermark, and your presentation is never uploaded to a server. One file at a time, up to 25 MB and 200 slides.',
    steps: [
      'Select or drag in one PowerPoint .pptx file (up to 25 MB and 200 slides).',
      'Watch the real progress while each slide is read.',
      'Check the first-slide preview text.',
      'Download the PDF and share it anywhere.'
    ],
    uses: [
      'Send slides as a PDF whose layout cannot shift on another computer.',
      'Print presentation handouts for class or a meeting.',
      'Archive a presentation as a fixed PDF record.'
    ],
    detailsHeading: 'Convert PowerPoint to PDF without uploading the presentation',
    details: [
      'Most PowerPoint to PDF tools upload your presentation to their server before converting it. This converter runs entirely in your browser: the file you select stays on your own device, which matters for company decks. Slide order, text and JPG/PNG pictures are kept, with a page number on every page.',
      'Honest limits: this is a clean reading copy, not a pixel-perfect render. Animations, transitions, charts, SmartArt, exact fonts and background design are not reproduced. Old .ppt files must be saved as .pptx in PowerPoint first.'
    ]
  },
  '/extract-images-from-pdf/': {
    intro: 'Use this tool to extract images from PDF online free, right in your browser. Select one PDF and every embedded photo or picture is pulled out as a PNG at the resolution it was stored — not a screenshot. Download images one by one or all together in a ZIP. There is no sign up and no watermark, and your PDF is never uploaded to a server. One PDF at a time, up to 25 MB and 200 pages.',
    steps: [
      'Select or drag in one PDF file (up to 25 MB and 200 pages).',
      'Watch the real progress while each page is checked for images.',
      'Check the list: page number and pixel size of every image found.',
      'Download single PNG images or all of them in one ZIP.'
    ],
    uses: [
      'Get original photos back out of a catalogue, report or assignment PDF.',
      'Save charts and diagrams as PNG files for your own documents.',
      'Recover a logo or product picture from a PDF brochure.'
    ],
    detailsHeading: 'Extract PDF images without uploading the document',
    details: [
      'Most image-extraction tools upload your PDF to their server first. This tool runs entirely in your browser: the file you select stays on your own device. Images come out at their stored resolution, so a photo stored at 2000 pixels wide downloads at 2000 pixels wide.',
      'Honest limits: vector drawings are not images and do not come out, and tiny spacers or masks are skipped. If a page is one scanned picture, PDF to JPG saves the whole page instead. Password-protected PDFs must be unlocked first.'
    ]
  },
  '/watermark-pdf/': {
    intro: 'Add a watermark to a PDF free online: stamp your name, company, DRAFT or CONFIDENTIAL across every page, or use your own logo image instead of text. You control transparency and angle, so the mark stays visible without hiding the words underneath. Everything runs in your browser — the document is never uploaded — with no sign up and no watermark added by us. One PDF at a time, up to 25 MB and 200 pages.',
    steps: [
      'Type the watermark text, or switch to a logo image and choose the picture.',
      'Set transparency and angle; lighter and diagonal reads as a background mark, darker and straight reads as a stamp.',
      'Select your PDF and check the page count.',
      'Download the stamped PDF and open a middle page to confirm the mark looks right.'
    ],
    uses: [
      'Mark invoices, quotations and price lists with your business name before sending.',
      'Stamp DRAFT or SAMPLE on documents that are not final yet.',
      'Put a faint logo behind certificates, notes and ebooks you share.'
    ],
    detailsHeading: 'Text or logo watermark, on every page',
    details: [
      'A watermark does two jobs: it shows whose document this is, and it makes casual copying obvious. Text works best for words like DRAFT, CONFIDENTIAL or your company name; a logo image works best when the brand itself is the mark. Transparency is the control that matters most — too dark and the page is hard to read, too light and the mark disappears in print, so check one page at 100 percent before sending the file out.',
      'Honest limit: the stamp is drawn on every page of the PDF you select, including pages where it may sit over important content, and password-protected PDFs must be unlocked first. A watermark discourages misuse; it does not lock the file — use Protect PDF when you need a password as well.'
    ]
  },
  '/add-page-numbers/': {
    intro: 'Add page numbers to a PDF free online in the format you choose — plain numbers, Page 1 of 10, or your own wording with {n} for the current page and {total} for the page count. Pick the position and the starting number, which helps when the PDF is one chapter of a longer document. Numbering runs in your browser, so the file is never uploaded, with no sign up. One PDF at a time, up to 25 MB and 200 pages.',
    steps: [
      'Choose where numbers sit: bottom centre suits reports, bottom right suits bound documents.',
      'Pick a format, or write your own using {n} and {total}, for example Page {n} of {total}.',
      'Set the starting number if this file continues from an earlier part.',
      'Select your PDF, then download and check the first and last pages.'
    ],
    uses: [
      'Number a thesis, assignment or report so printed pages stay in order.',
      'Add Page 1 of 10 to contracts and agreements before signing.',
      'Continue numbering across chapters saved as separate PDFs.'
    ],
    detailsHeading: 'Page 1 of 10, in your position and format',
    details: [
      'Readers trust a document more when every page says where it belongs, and Page 1 of 10 also proves no page is missing. The {total} part is counted from your actual file, not typed by hand, so it stays correct even after you merge or split pages and number the result again.',
      'Honest limit: numbers are printed on every page, including a cover page, so add them after removing or separating a cover you want left blank. Existing printed numbers in the original are not removed. Password-protected PDFs must be unlocked first.'
    ]
  },
  '/crop-pdf/': {
    intro: 'Crop a PDF free online by trimming margins from the top, bottom, left and right of every page. It is the fix for scans with wide white borders, slides exported with empty space, and pages where a header or footer should not be shared. You set each side as a percentage, and the same crop is applied to all pages in your browser — nothing is uploaded, no sign up. One PDF at a time, up to 25 MB and 200 pages.',
    steps: [
      'Estimate how much white border to remove from each side, in percent.',
      'Set top, bottom, left and right values; start small, because cropping every page equally can clip a page that sits differently.',
      'Select your PDF and download the cropped copy.',
      'Open a few pages, including the widest table or diagram, to confirm nothing important was cut.'
    ],
    uses: [
      'Trim scanner borders so notes and book pages fill the screen.',
      'Remove empty margins from exported slides before sharing.',
      'Cut a repeated header or footer area off every page at once.'
    ],
    detailsHeading: 'Same crop on every page — check the widest page',
    details: [
      'Percentage margins behave the same on A4, Letter and mixed-size files, which is why this tool uses percent instead of millimetres. The trade-off is that one setting must suit every page: a single wide table or rotated page can lose its edge while the rest look perfect, so the widest page is the one to check after downloading.',
      'Honest limit: cropping hides the trimmed area from view; it is not a way to delete sensitive content, because hidden PDF content can sometimes be recovered. To truly remove text, use the Redact PDF tool. Password-protected PDFs must be unlocked first.'
    ]
  },
  '/html-to-pdf/': {
    intro: 'Convert HTML to PDF free online: paste HTML code or plain text and download a clean A4 PDF with selectable text. Headings, paragraphs and lists are kept, and Urdu and Arabic lines are rendered so the script shows correctly instead of breaking into boxes. Your pasted text is processed in your browser and never uploaded, with no sign up. Paste up to 500,000 characters at a time.',
    steps: [
      'Paste HTML from a page or editor, or paste plain text if that is all you have.',
      'Check that headings and lists are marked up, because structure is what survives the conversion.',
      'Convert and download the A4 PDF.',
      'Open the PDF and confirm Urdu or Arabic lines read in the correct direction.'
    ],
    uses: [
      'Save an article, invoice template or email draft as a tidy PDF.',
      'Turn Urdu or Arabic notes into a shareable document without broken script.',
      'Archive web text you are allowed to keep, without printing the whole page chrome.'
    ],
    detailsHeading: 'Clean A4 text, with Urdu and Arabic kept readable',
    details: [
      'This converter is built for words, not web design: it keeps the document structure — headings, paragraphs, lists — and lays it out as a readable A4 page. Urdu and Arabic are the hard part for most converters, so those lines are rendered as crisp images inside the PDF to preserve joining and direction, while English text stays selectable and searchable.',
      'Honest limits: CSS styling, images and scripts are not reproduced, and URLs are never fetched, so paste the content itself rather than a link. Very long pastes are capped at 500,000 characters. For a pixel-perfect copy of a web page, print it from the browser instead.'
    ]
  },
  '/repair-pdf/': {
    intro: 'Repair a corrupted PDF free online when a file will not open, opens blank, or breaks halfway through. The tool reads what is still readable and rebuilds those pages into a clean new PDF, in your browser, so a damaged personal or business document is never uploaded. No sign up and no watermark. One PDF at a time, up to 25 MB and 200 pages.',
    steps: [
      'Select the damaged PDF, even if your reader refuses to open it.',
      'Let the tool scan the file and copy every page it can still read.',
      'Download the repaired PDF and check how many pages came back.',
      'Compare against the original page count so you know exactly what is missing.'
    ],
    uses: [
      'Recover a report or assignment after a bad download or interrupted copy.',
      'Salvage readable pages from an old archive file that now errors.',
      'Get a clean copy to merge, split or convert once it opens again.'
    ],
    detailsHeading: 'What repair can and cannot bring back',
    details: [
      'Most PDF damage is structural: a broken cross-reference table or a truncated ending stops readers before they reach pages that are actually intact. Rebuilding copies those intact pages into a fresh, valid document, which is why repair often succeeds even when the original will not open at all.',
      'Honest limit: pages whose data is destroyed cannot be invented back, and repair does not remove passwords — a protected file still needs its password and the Unlock PDF tool. If only a few pages return, the rest of the file was genuinely lost, and a fresh copy from the sender is the real fix.'
    ]
  },
  '/compare-pdf/': {
    intro: 'Compare two PDF files free online and see exactly what changed between versions: which pages differ, and which words were added or removed. It answers the contract question — is this the same document I approved? — without reading both files side by side. Comparison runs in your browser, so neither version is uploaded, with no sign up. Two PDFs, each up to 25 MB and 200 pages.',
    steps: [
      'Select the original PDF first, then the new version.',
      'Click Compare and let both files be read on your device.',
      'Review the changed pages, then the added and removed words on each.',
      'Check numbers, dates and names first — small edits there matter most.'
    ],
    uses: [
      'Verify a revised contract or quotation before signing or paying.',
      'See what a teacher, editor or client changed in a returned document.',
      'Confirm a regenerated report matches the version you already approved.'
    ],
    detailsHeading: 'Changed pages first, then added and removed words',
    details: [
      'Page-level results tell you where to look; word-level results tell you what actually changed. That order matters in long documents, where most pages are identical and only a clause, price or date moved. Because both files stay in your browser, comparing sensitive agreements does not hand them to a server.',
      'Honest limit: comparison reads selectable text, so scanned PDFs must go through OCR first, and pure layout changes with identical words may not show as text differences. Password-protected PDFs must be unlocked before comparing.'
    ]
  },
  '/redact-pdf/': {
    intro: 'Redact a PDF free online so sensitive text is truly removed, not just covered: drag black boxes over names, account numbers, addresses or signatures, and the downloaded file has that content deleted by flattening. This is the safe way to share a statement, ID copy or agreement with private parts hidden. Redaction runs in your browser, so the unredacted original is never uploaded. One PDF at a time, up to 25 MB and 200 pages.',
    steps: [
      'Select your PDF and open each page that contains private details.',
      'Drag a black box over every name, number or signature that must not be shared.',
      'Zoom in and re-check edges, headers and footers, where details often hide.',
      'Download the redacted PDF, then try selecting text where you redacted to confirm it is gone.'
    ],
    uses: [
      'Hide account numbers and balances before sharing a bank statement.',
      'Remove CNIC, phone and address details from document copies.',
      'Share an agreement while keeping prices or signatures private.'
    ],
    detailsHeading: 'Permanent removal, not a black rectangle',
    details: [
      'Drawing a black shape over text in an editor only hides it visually — the words underneath can still be copied, searched and recovered. Real redaction deletes the covered content. Here, redacted pages are flattened into the file, so the hidden text is no longer selectable, searchable or extractable from the copy you send.',
      'Honest limit: flattening means text on redacted pages is no longer selectable at all, and anything you miss with the boxes stays visible, so a careful final check matters. Keep your original private and share only the redacted copy. Password-protected PDFs must be unlocked first.'
    ]
  },
  '/sign-pdf/': {
    intro: 'Use this tool to sign PDF online free and add a signature to a PDF, right in your browser. Select one PDF, draw your signature with a mouse or finger, type your name in a handwriting style, or upload a signature image, then drag it to the right spot on the page preview and download the signed file. There is no sign up and no watermark, and neither your document nor your signature is uploaded to a server. One PDF at a time, up to 25 MB and 200 pages.',
    steps: [
      'Select or drag in one PDF file (up to 25 MB and 200 pages).',
      'Draw your signature, type your name, or upload a signature image.',
      'Choose the page and drag the signature to the right spot; adjust its size and add your name and date if you want.',
      'Click Sign PDF and download the signed file.'
    ],
    uses: [
      'Sign admission, job and bank forms without printing and scanning.',
      'Add your signature, name and date to letters and everyday agreements.',
      'Sign a document on your phone and send it back in a minute.'
    ],
    detailsHeading: 'Add a signature to a PDF without uploading the document',
    details: [
      'Most sign-PDF tools upload your document — and your signature — to their server. This tool runs entirely in your browser: the file and signature stay on your own device, which matters because a signature is sensitive. The page preview shows exactly where the signature will land before you download.',
      'Honest limit: this adds a visible signature image, like signing a printed page and scanning it. It is not a certified, certificate-based digital signature, so for contracts that legally require one, use a certified signing service. Password-protected PDFs must be unlocked first.'
    ]
  },
  '/ocr-pdf/': {
    intro: 'Use this tool to OCR a PDF online free and turn a scanned PDF into text, right in your browser. Select one scanned PDF, choose English, Urdu, or both, and press Run OCR. You get a searchable PDF — your original scanned pages with an invisible English/Latin text layer, so those words can be searched, selected and copied — plus a plain text file (Urdu words are included in the text file) of everything recognised. There is no sign up and no watermark, and your document is never uploaded to a server. One PDF at a time, up to 25 MB and 20 pages; the first use downloads the OCR engine (about 6 MB), then it is cached.',
    steps: [
      'Select or drag in one scanned PDF file (up to 25 MB and 20 pages).',
      'Choose the document language: English, Urdu, or English + Urdu.',
      'Click Run OCR and watch each page being read; you can cancel at any time.',
      'Download the searchable PDF and the text file, then check the recognised text.'
    ],
    uses: [
      'Make scanned letters, forms and notes searchable instead of retyping them.',
      'Copy text out of a scanned document into Word, email or notes.',
      'Read Urdu and mixed English-Urdu scans into editable text.'
    ],
    detailsHeading: 'OCR a scanned PDF without uploading the document',
    details: [
      'Most OCR tools upload your document to their server before reading it. This tool runs the OCR engine entirely in your browser: the file you select stays on your own device, which matters for ID documents, contracts and records. The searchable PDF keeps your original scanned pages exactly as they were and adds the recognised words as an invisible layer.',
      'Honest limits: OCR accuracy depends on scan quality — clear, straight, high-contrast pages read best, while blurry, tilted or handwritten pages will contain mistakes or fail. Tables keep their words but not their exact layout. Urdu words are included in the text download; the PDF text layer covers Latin/English words. Password-protected PDFs must be unlocked first.'
    ]
  },
  '/protect-pdf/': {
    intro: 'Use this tool to protect PDF online free and add a password to a PDF, right in your browser. Select one PDF, type a password twice, and download the protected file with strong AES-256 encryption. There is no sign up and no watermark, and your file and password are never uploaded to a server. One PDF at a time, up to 25 MB and 500 pages. Keep the password safe: without it, the protected file cannot be opened by anyone.',
    steps: ['Select or drag in one PDF file (up to 25 MB and 500 pages) and check its page count.','Type a new password of at least 4 characters, then type it again to confirm.','Click protect and watch the real progress.','Download the protected PDF and test that it asks for your password when opened.'],
    uses: ['Password-protect a contract or salary slip before emailing it.','Lock ID scans and bank statements before sharing them.','Send a report that only the person with the password can open.'],
    detailsHeading: 'Add a PDF password without uploading the document',
    details: ['Most protect PDF tools upload your document to their server before encrypting it. This tool encrypts entirely in your browser with AES-256: the file and the password you type stay on your own device, which matters for contracts, bank statements and ID scans. The output is verified before download — it must refuse a wrong password and open with yours.','Choose a password you will remember and store it somewhere safe, because a forgotten PDF password cannot be recovered by ToolsCresta. Printing is allowed at high resolution, while copying and modifying are restricted in the protected file. Already-protected PDFs must be unlocked first with the free Unlock PDF tool, then protected again with the new password.']
  },
  '/unlock-pdf/': {
    intro: 'Use this tool to unlock PDF online free and remove a password from a PDF you own, right in your browser. Select the protected PDF, type its correct password, and download a copy that opens without a password. There is no sign up and no watermark, and your file and password are never uploaded to a server. One PDF at a time, up to 25 MB and 500 pages. This only works with the correct password — it cannot crack or bypass a password you do not know.',
    steps: ['Select or drag in one password-protected PDF (up to 25 MB and 500 pages).','Type the correct current password for this PDF.','Click unlock and watch the real progress.','Download the unlocked PDF and check it opens without a password.'],
    uses: ['Remove the password from your own bank statement before filing it.','Unlock a document so other tools can merge, split or edit it.','Stop typing the same password every time you open your own file.'],
    detailsHeading: 'Remove a known PDF password without uploading the document',
    details: ['Most unlock PDF tools upload your document and password to their server. This tool decrypts entirely in your browser: the file and the password you type stay on your own device, which matters for contracts, bank statements and ID scans. The unlocked copy is verified before download so it opens with no password at all.','Honest limit: unlocking needs the correct password. If you have forgotten it, this tool cannot crack, guess or bypass it, and a wrong password is refused with a clear message. Pages are copied into a fresh document, so page content and selectable text are preserved; document outlines or form fields may not carry over. To set a new password afterwards, use the free Protect PDF tool.']
  },
  '/pdf-to-jpg/': {
    intro: 'Use this PDF to JPG converter online free to turn PDF pages into JPG or PNG images, right in your browser. Select one PDF, choose JPG for smaller files or PNG for lossless sharpness, pick 72, 150 or 300 DPI, and download a single page image or every page together in one ZIP. There is no sign up and no watermark, and your file is never uploaded to a server. One PDF at a time, up to 25 MB and 200 pages.',
    steps: ['Select or drag in one PDF file (up to 25 MB and 200 pages) and check its page count.','Choose JPG or PNG, the DPI, and JPG quality if you picked JPG.','Click convert and watch the real progress.','Download the ZIP of all page images, or any single page on its own.'],
    uses: ['Share one PDF page as a picture on WhatsApp or social media.','Put a document page into a presentation or web page as an image.','Upload a page image to a form that accepts JPG but not PDF.'],
    detailsHeading: 'Convert PDF pages to images without uploading the document',
    details: ['Most PDF to JPG tools upload your document to their server before rendering it. This converter renders pages entirely in your browser: the file you select stays on your own device, which matters for contracts, bank statements and ID scans. Every image is verified before download, and very large pages at high DPI are rejected with a clear message instead of freezing your device.','JPG gives smaller files and suits sharing and uploads; PNG is lossless and keeps small text sharper, at a larger size. The result is a picture of each page, so text will not be selectable — use the free PDF to Word tool when you need editable text, and Image to PDF to turn images back into a document. Password-protected PDFs must be unlocked first; the tool never asks for your password.']
  },
  '/image-to-pdf/': {
    intro: 'This JPG to PDF converter online free turns your photos and images into a downloadable PDF, right in your browser. Convert image to PDF from JPG, PNG, WebP or GIF files (GIF uses its first frame): add your images, choose a page layout and their order, then download one PDF. It also works as a photo to PDF tool for pictures taken on your phone — EXIF orientation is applied automatically so phone photos are not sideways. Combine multiple images into one PDF for a photo album or a set of receipts, up to 15 MB per image and 100 pages. Files that cannot be added are named with the reason instead of being silently skipped.',
    steps: [
      'Add JPG, PNG, WebP or GIF images (up to 15 MB each) to the converter.',
      'Choose a page layout, rotation and the order of the images.',
      'Check every page preview, order and rotation.',
      'Download the finished PDF.'
    ],
    uses: [
      'Turn phone photos into one PDF to share or print.',
      'Combine receipts or scanned pages into a single document.',
      'Make a PDF album from holiday or event pictures.'
    ],
    detailsHeading: 'Convert JPG to PDF and combine images into one PDF',
    details: [
      'Use this image to PDF converter online free to turn phone photos, screenshots and scanned pages into a single tidy PDF. Add JPG, PNG, WebP or GIF images, arrange them in the order you want, choose a page size and rotation for each, check every page preview, then download. Watermarks can be stamped in Urdu or Arabic text as well as Latin letters. PNG to PDF works the same way for graphics and documents with sharp text.',
      'Combining images into one PDF is ideal for receipts, ID documents, homework pages and photo sets that are easier to share as one file than as many attachments. Each image can be up to 15 MB and a PDF can hold up to 100 pages; images over 100 megapixels are rejected with a clear message, and very large images that need processing are resized to a print-sharp size so older devices do not freeze.'
    ]
  },
  '/scan-to-pdf/': {
    intro: 'Use this scan to PDF tool online free to turn paper documents into a clean PDF with your phone camera or uploaded photos, right in your browser. Capture each page, drag the four corners to the page edges so perspective correction straightens an angled photo, clean shadowed paper with the Magic Color filter, and download one A4 PDF. ID card mode puts the front and back of a card on a single page for forms that ask for one file. There is no sign up and no watermark, and your scans are never uploaded to a server. Up to 50 pages, 25 MB per photo.',
    steps: [
      'Choose Document mode, or ID card mode for front and back on one page.',
      'Open the camera and capture each page straight from above, or upload photos you already took.',
      'Tap Adjust corners and drag the handles onto the document corners; pick Magic Color, Grayscale or Black & white and set brightness/contrast.',
      'Retake any blurry page, fix rotation and order, name the document, or save a single page as JPG.',
      'Download the finished A4 PDF and open it to check every page before sending.'
    ],
    uses: [
      'Scan signed forms, certificates and letters to send by email or WhatsApp.',
      'Put ID card front and back on one page for an admission or job form.',
      'Turn class notes, receipts and homework pages into one tidy PDF.'
    ],
    detailsHeading: 'Scan documents and ID cards without uploading them',
    details: [
      'Most scanner apps upload your documents to their cloud. This scanner runs entirely in your browser: camera frames and photos are cropped, enhanced and assembled into the PDF on your own device, which matters for ID cards, certificates and bank papers. Corner detection looks for the page edge against the surface; when it misses, drag the four numbered handles yourself and perspective correction warps the angled photo into a straight rectangle, so a page is never silently cut.',
      'Honest limits: perspective correction straightens the page shape but cannot sharpen a blurry or shadow-covered photo, so retake it in better light for the cleanest result; pages live only in the browser tab, so refreshing removes them; HEIC photos must be converted to JPG first because most browsers cannot open them; and the PDF holds page pictures, so text is not selectable. Run the finished scan through the free OCR PDF tool when you need searchable text, and compress the PDF afterwards if an upload form limits the file size.'
    ]
  },
  '/ai-summarizer/': {
    intro: 'Use this AI summarizer online free to summarize long text or a PDF. Paste an article, notes or report (up to 30,000 characters), or select a PDF up to 25 MB and 50 pages, then choose a short, medium or detailed summary in paragraphs, bullet points or simple words. The answer comes in the language of your input, including Roman Urdu. There is no sign up, and you get 5 free summaries a day. A PDF file stays on your device: its text is read in your browser and only the excerpts needed are sent to the AI.',
    steps: [
      'Paste your text, or select a PDF — its text is read in your browser, page by page.',
      'Choose the summary length (short, medium or detailed) and style (paragraph, bullets or simple words).',
      'Complete the quick verification and press Summarize.',
      'Read the summary with the before/after word count; copy it or download it as text.'
    ],
    uses: [
      'Summarize a long article, report or research paper before a meeting.',
      'Turn lecture notes into bullet points for revision.',
      'Get a simple-words explanation of a difficult document.'
    ],
    detailsHeading: 'Summarize text and PDFs — only from what you gave',
    details: [
      'Unlike a general chatbot, this summarizer works only from the text or PDF you provide and adds no outside information. For a PDF, the browser extracts the text with page markers, and important facts can cite the page, like [p. 3], so you can check them in the original. Your text is not stored by ToolsCresta.',
      'Honest limits: 5 free summaries per day, pasted text up to 30,000 characters, one PDF up to 25 MB and 50 pages, and very long documents are summarized from excerpts across the start, middle and end, so a detail between excerpts can be missed — the page tells you when that happens. Scanned PDFs have no selectable text and need the free OCR PDF tool first. An AI summary is not a replacement for the original; read the original before important decisions.'
    ]
  },
  '/chat-with-pdf/': {
    intro: 'Use Chat with PDF online free to ask questions about a PDF and get answers from the document itself. Select a PDF up to 25 MB and 100 pages, ask anything — the main point, key dates, what to do next — and every important fact cites its page, like [p. 3]. Answers can be in English, Urdu or Roman Urdu. There is no sign up, and you get 10 free questions a day. Your PDF file stays on your device: text is read in your browser and only the excerpts needed for your question are sent to the AI.',
    steps: [
      'Select or drop your PDF — its text is read in your browser, page by page.',
      'Tap a suggested question or type your own.',
      'Complete the quick verification and press Ask.',
      'Read the answer with page citations and verify important facts on the cited page.'
    ],
    uses: [
      'Ask a textbook or lecture PDF questions and see exactly which page answers them.',
      'Get the key numbers, dates and deadlines out of a notice or agreement.',
      'Check what a contract or policy actually says before signing.'
    ],
    detailsHeading: 'Answers only from your PDF, with the page cited',
    details: [
      'Unlike a general chatbot, this tool answers only from your document. The browser extracts the text with page markers and selects the passages that match your question, so the AI reads the relevant pages instead of guessing. When the answer is not in the PDF, it says so plainly instead of inventing one. Your PDF and questions are not stored by ToolsCresta, and the chat history lives only in the page session.',
      'Honest limits: 10 free questions per day, one PDF up to 25 MB and 100 pages, and very long documents are answered from the excerpts that match your question, so a detail elsewhere can be missed. Scanned PDFs have no selectable text and need the free OCR PDF tool first. AI answers can still contain mistakes, so verify important facts on the cited page before acting on them.'
    ]
  },
  '/edit-pdf/': {
    intro: 'Edit PDF online free with this browser PDF editor — no download and no sign up needed. It lets you open a PDF, arrange its pages, add blank pages, add text or signature annotations, highlight, stamp, watermark and add page numbers, with undo/redo if you make a mistake. Sign PDF online by adding your signature as an annotation, or add text to PDF pages to fill in notes and labels — including Urdu and emoji text, which is placed as a crisp image so the script renders correctly. Password-protected PDFs cannot be opened; remove the password first. Your edited document downloads as a real PDF you can open in any PDF reader.',
    steps: [
      'Upload the PDF you want to change (up to 25 MB, not password-protected).',
      'Arrange pages, add blank pages, and add text, signature, highlight or stamp annotations.',
      'Preview every page, undo or redo if needed, and check your edits.',
      'Download the edited PDF and open it in a PDF reader.'
    ],
    uses: [
      'Sign a form or letter by adding your signature to the PDF.',
      'Add notes, labels or corrections to a document before sending it.',
      'Reorder the pages of a PDF into the right sequence.'
    ],
    detailsHeading: 'Sign PDF online and fill PDF forms',
    details: [
      'Beyond adding text, this free PDF editor lets you sign PDF online by placing your signature on the page, fill PDF form fields, highlight important lines, add stamps such as APPROVED, and put page numbers and a watermark on every page. Replacing existing words matches the original bold, size and colour, so an edited date or name does not stand out.',
      'Pages can be reordered, rotated, duplicated, deleted or added blank, with undo and redo while you work and a page-only zoom up to 300% for precise placement. Urdu, Arabic and emoji text is placed as a crisp image so the script renders correctly, and Export as Word produces a layout-preserving DOCX. Password-protected PDFs must be unlocked first — the tool never asks for your password.'
    ]
  },
  '/background-remover/': {
    intro: 'Remove background from image online free, in your browser, with no upload to a server. This background remover uses browser-based processing to cut out the subject of a photo, then lets you export a transparent PNG or WebP, or a solid-background JPG. Use it to remove background from photo portraits, product shots or logos, and refine difficult edges manually when the automatic cut is not clean. The first use downloads the AI model (about 54MB from this site, then cached), so it can take longer than later uses.',
    steps: [
      'Select a photo to process in your browser.',
      'Let the tool remove the background and preview the cutout.',
      'Refine difficult edges manually if needed.',
      'Export as a transparent PNG or WebP, or a solid-background JPG.'
    ],
    uses: [
      'Make a clean product photo for an online shop listing.',
      'Create a transparent PNG logo or sticker from a photo.',
      'Cut out a portrait for a card, poster or profile picture.'
    ],
    detailsHeading: 'AI background remover for a transparent PNG',
    details: [
      'This background remover online free uses an on-device ISNet AI model to separate the subject from the background, which works well for portraits, product photos and logos. Export a transparent PNG maker result as PNG or WebP for design work, or flatten it onto a solid colour as JPG for listings and documents.',
      'The first AI run downloads the model (about 54MB from this site, then cached by your browser), so later removals start faster, and your photo is never uploaded. Hair, glass and busy backgrounds can leave rough edges — use the manual refinement and erase tools to clean them before exporting.'
    ]
  },
  '/visiting-card-generator/': {
    intro: 'This visiting card maker online free is the business-card tab of the ToolsCresta Card Maker. Design front and back in your browser with 48 templates, layouts and typography, add a QR code so people can save your number in one scan, and export print-ready 300 DPI PNG, JPG or PDF. The same Card Maker also makes wedding, birthday and AI-designed cards from the tabs at the top. Check the QR code, spelling and print dimensions before exporting, then send the finished file to your print shop or print it yourself.',
    steps: [
      'Enter your name, phone, email and business details.',
      'Choose a layout, typography and card size, and add a QR code if you like.',
      'Check the spelling, QR code and print dimensions.',
      'Export a print-friendly image or PDF file.'
    ],
    uses: [
      'Make a card for your shop, clinic or freelance work.',
      'Print cards to hand out at a market, event or meeting.',
      'Send the exported file to a print shop for a full batch.'
    ],
    detailsHeading: 'Business card maker with print-ready export',
    details: [
      'As a business card maker online free, the visiting card tab gives you front and back designs, 48 templates, layouts and typography, and a QR vCard so people can save your number with one scan. Fields start empty, so only the details you type ever appear on the card.',
      'Export at 300 DPI as PNG or JPG, or as a two-page print PDF with front and back, ready for a print shop. Check spelling, phone numbers and the QR code by scanning the preview with your own phone before you print a full batch.'
    ]
  },
  '/ai-card-generator/': {
    intro: 'This AI card generator online free is the AI Design tab of the ToolsCresta Card Maker. Describe your visiting, wedding or birthday card, start from a free editable template or one of 18 ready designs per card type, and download a real PNG, JPG or PDF. Optional Gemini editable design and Cloudflare AI backgrounds need verification and are rate-limited, so they are never required: you can design a complete card free without AI. Your typed details are never overwritten by a template or AI suggestion.',
    steps: [
      'Pick a visiting, wedding or birthday card template.',
      'Follow the guided prompts and edit the names, dates and colours.',
      'Add optional AI help only if a provider is available — it is not required.',
      'Preview the card, then download it as PNG, JPG or PDF.'
    ],
    uses: [
      'Design a birthday card with the AI birthday card maker templates.',
      'Make a wedding invitation from an editable template.',
      'Create a visiting card with a guided design, no design skills needed.'
    ],
    detailsHeading: 'AI greeting card generator with free templates',
    details: [
      'Start from a prompt, a style suggestion or one of 18 ready designs per card type, then edit every name, date and colour yourself. The free templates need no AI at all, so you can finish a complete greeting card, wedding invitation or visiting card without waiting for a provider.',
      'Optional Gemini editable design and Cloudflare AI backgrounds are verified and rate-limited, and the page says so plainly. Your typed details are never overwritten by a template or an AI suggestion, and the finished card downloads as a real PNG, JPG or PDF.'
    ]
  },
  '/wedding-card-maker/': {
    intro: 'This wedding card maker online free lets you make a wedding invitation from 18 ready designs. Add your photo, names, date, time and venue, preview the invitation, then download a print-size PNG, JPG or PDF — or a WhatsApp 1080x1920 card to send to guests. It is the wedding tab of the ToolsCresta Card Maker, and your typed details are never overwritten when you apply a template. No design experience is needed.',
    steps: [
      'Choose a wedding invitation design from the templates.',
      'Enter the names, date, time and location.',
      'Preview the invitation and check every detail.',
      'Download the card and share the file with your guests.'
    ],
    uses: [
      'Make an invitation for your own wedding or a family wedding.',
      'Print invitations at home or send the file to a print shop.',
      'Share the downloaded card file with guests by message or email.'
    ],
    detailsHeading: 'Wedding invitation maker with animated invitation link',
    details: [
      'Choose from 18 wedding invitation templates, add your photo, names, date, time and venue, and download a print invitation or a WhatsApp 1080x1920 card sized for phone screens. Your typed details are never overwritten when you change designs, so you can compare templates safely.',
      'You can also create a free animated wedding invitation link: guests tap to open a cover, hear music, scratch to reveal the date, and see a countdown and venue map. The details travel inside the link itself, so there is no account and nothing stored on a server — send the link only to your guests.'
    ]
  },
  '/birthday-card-maker/': {
    intro: 'This birthday card maker online free lets you make a birthday invitation from 18 ready designs. Add the age and a photo, enter the name, date, venue and message, then download a print-size PNG, JPG or PDF — or a WhatsApp 1080x1920 card. It is the birthday tab of the ToolsCresta Card Maker, and your typed details are never overwritten when you apply a template.',
    steps: [
      'Select one of the 18 birthday designs.',
      'Enter the name, age, date and venue, and add a photo if you like.',
      'Adjust the colours and preview the card.',
      'Export as JPG, PNG or PDF and share the file with your guests.'
    ],
    uses: [
      'Invite friends and family to a birthday party at home.',
      'Make a card for a birthday dinner or surprise party.',
      'Print the invitation or send the file to guests by message.'
    ],
    detailsHeading: 'Birthday card with name, age and photo',
    details: [
      'Make a birthday card with name and photo from 18 ready designs: add the age so the card says how old they are turning, upload a favourite photo, and set the date, venue and message. Download a print invitation or a WhatsApp 1080x1920 card to send to guests.',
      'The free animated birthday invitation link adds a tap-to-open cover, music, a scratch-to-reveal date and a countdown, with the details carried inside the link and no server storage. Fields start empty, so only the name and details you type ever appear.'
    ]
  },
  '/pdf-to-word/': {
    intro: 'This PDF to Word converter online free turns text-based PDFs into editable Word documents, in your browser and without uploading your file. Convert PDF to Word by selecting a document that contains selectable text. The tool handles the PDF to DOCX conversion in your browser, producing a file you can edit. Use it free for reports, letters and forms, but scanned PDFs are not supported: a scan has no selectable text, so it needs OCR, which this tool does not offer. Check the DOCX after converting, since complex layouts may change.',
    steps: [
      'Choose a text-based PDF that contains selectable text.',
      'Let the tool extract the text into an editable DOCX file.',
      'Download the DOCX and open it in Word or a compatible editor.',
      'Check the layout — complex formatting may have changed.'
    ],
    uses: [
      'Turn a PDF report into an editable Word document.',
      'Reuse the text of a letter or form without retyping it.',
      'Convert a PDF you received into a file you can edit and send back.'
    ],
    detailsHeading: 'Convert PDF to Word online free into an editable DOCX',
    details: [
      'This PDF to DOCX converter keeps the original layout: each page keeps its size, and text stays in place with its size, bold, colour and images where they were, so a letterhead, heading, signature and footer look like the PDF. The result is an editable Word document you can change and send back.',
      'The PDF must contain selectable text. A scanned PDF is only a picture of text, so it needs OCR, which this free browser conversion does not offer — the tool tells you clearly instead of producing an empty file. Complex vector artwork and embedded fonts are matched to the nearest Word font, so always check the DOCX after converting.'
    ]
  },
  '/word-to-pdf/': {
    intro: 'This Word to PDF converter online free turns a DOCX file into a downloadable PDF in your browser, without uploading your file. Headings, bold and italic, colour, font sizes, alignment, lists, tables with borders and shading, images, page size, margins and headers/footers are preserved, and Urdu and Arabic text is rendered with your browser fonts. It is a free Word to PDF converter for letters, CVs and reports. Exact Word fonts, floating text boxes, shapes and footnotes may differ from the source, so check the PDF after converting. Your file stays on your device during the conversion.',
    steps: [
      'Select a DOCX file to convert.',
      'Let the tool convert the document — formatting, tables and images included — into a PDF.',
      'Download the PDF and open it to check the result.',
      'Keep the original Word file in case any formatting needs fixing.'
    ],
    uses: [
      'Send a CV or letter as a PDF so it looks the same everywhere.',
      'Turn a Word report into a PDF for sharing or archiving.',
      'Convert a document to PDF before emailing it to someone without Word.'
    ],
    detailsHeading: 'Convert Word to PDF online free, layout kept',
    details: [
      'Headings, bold and italic, colour, font sizes, alignment, bulleted and numbered lists, tables with borders and shading, images, page size, margins and headers and footers are preserved, including Page X of Y fields. Urdu and Arabic text is rendered with your browser fonts in the correct right-to-left order.',
      'Exact Word fonts are matched to the nearest standard font, so line wrapping can shift slightly, and floating text boxes, shapes and footnotes may differ. Check the PDF after converting, especially for CVs and formal letters, and keep your original DOCX as the editable master.'
    ]
  },
  '/compress-video/': {
    intro: 'Use this tool to compress video online free in your browser, and check the real resulting file size before you save. The video compressor lets you select a video, choose the available compression settings, and verify the actual output size — the size shown is measured, not estimated. Output is an MP4 file where your browser supports recording it, otherwise WebM — the format is shown before you start and on the download button. Encoding runs in real time in your browser, files up to 500 MB are accepted, and results vary with browser codecs and device memory, so always verify playback before you keep the smaller file.',
    steps: [
      'Select a video from your device.',
      'Choose the available size or quality options.',
      'Check the real resulting file size and play the video back.',
      'Save the compressed file if the quality is good enough.'
    ],
    uses: [
      'Shrink a video so you can send it by message or email.',
      'Make a large recording small enough to upload.',
      'Free up space by compressing videos before archiving them.'
    ],
    detailsHeading: 'Compress MP4 online and reduce video file size',
    details: [
      'Choose a preset for Discord and email, WhatsApp and messenger, balanced 720p or maximum archival 480p, or set a custom bitrate and resolution. The output format — MP4 where your browser supports recording it, otherwise WebM — is shown before you start and on the download button, with an estimated size first and the real measured size after.',
      'Encoding runs in real time in your browser, so a six-minute video takes about six minutes, and files up to 500 MB are accepted with a warning above 100 MB. Cancel really cancels, with no partial file. Results vary with the source video, browser codecs and device memory, so play the compressed video back before you delete the original.'
    ]
  }  ,
  '/image-compressor/': {
    intro: 'Compress JPG, PNG and WebP images in your browser — pick a quality level, or set a target size such as under 100 KB for a form upload and let the tool find the settings. You see the real before-and-after size of every image, measured in bytes, and if a result is not smaller the tool says so instead of pretending. Batch up to 20 images, 25 MB each, with no sign up and no watermark, and your images are never uploaded.',
    steps: [
      'Select up to 20 JPG, PNG or WebP images.',
      'Choose a quality level, or set a target size in KB.',
      'Pick JPG or WebP output and press Compress.',
      'Download each image, or all of them together in one ZIP.'
    ],
    uses: [
      'Shrink a photo under 100 KB for a job or admission form.',
      'Make product photos lighter so a shop page loads faster.',
      'Fit images into an email or a WhatsApp message limit.'
    ],
    detailsHeading: 'Quality first, dimensions only if needed',
    details: [
      'In target-size mode the tool lowers quality first and only reduces dimensions when quality alone cannot reach your target, so a 100 KB form photo stays as sharp as the limit allows. If even the smallest honest result is above the target, it tells you plainly.',
      'Output is JPG or WebP because PNG cannot shrink by quality — a PNG photo re-encoded as JPG is usually far smaller. WebP keeps transparency and is usually smaller than JPG; JPG works everywhere but flattens transparency onto white.'
    ]
  },
  '/image-resizer/': {
    intro: 'Resize JPG, PNG and WebP images in your browser to exact pixels, by percentage, or to a ready preset — Instagram 1080x1080, story 1080x1920, YouTube thumbnail 1280x720 or passport size. With the aspect lock on, one side drives the other so nothing stretches; presets fit the image inside the box without cropping. Batch up to 20 images, 25 MB each, no sign up, no watermark, nothing uploaded.',
    steps: [
      'Select up to 20 JPG, PNG or WebP images.',
      'Choose pixels, percentage or a preset size.',
      'Keep the aspect lock on unless a form demands exact width and height.',
      'Download each resized image, or all of them in one ZIP.'
    ],
    uses: [
      'Resize a photo to 1080x1080 for an Instagram post.',
      'Make a 1280x720 YouTube thumbnail from a larger image.',
      'Shrink phone photos to the pixel size a form asks for.'
    ],
    detailsHeading: 'Fitted, not cropped or stretched',
    details: [
      'A preset is a box, not a crop: a wide photo fitted into 1080x1080 comes out 1080 pixels wide with its full height scaled to match, so nothing is cut off and faces are not stretched. The result list shows the exact output dimensions of every image.',
      'Output can keep each image in its original format, so a transparent PNG stays transparent. Enlarging beyond the original size is allowed up to 200 percent, but the extra pixels are interpolated and can look soft — the tool cannot invent detail that was not in the photo.'
    ]
  },
  '/image-converter/': {
    intro: 'Convert images between JPG, PNG and WebP in any direction, right in your browser. Batch up to 20 images, keep the exact same dimensions, and control quality for JPG and WebP output. There is no sign up and no watermark, and your images are never uploaded to a server.',
    steps: [
      'Select up to 20 JPG, PNG or WebP images.',
      'Choose JPG, PNG or WebP as the output format.',
      'Set quality for JPG or WebP, and a background color if converting transparency to JPG.',
      'Download each converted image, or all of them in one ZIP.'
    ],
    uses: [
      'Convert PNG screenshots to JPG so they upload faster.',
      'Turn JPG photos into WebP for a lighter website.',
      'Convert a WebP download to PNG for software that cannot open WebP.'
    ],
    detailsHeading: 'Which format should you choose?',
    details: [
      'WebP is usually the smallest and keeps transparency, which suits websites. PNG is lossless and keeps transparency, which suits logos and screenshots, but photos become large files. JPG works everywhere and keeps photos small.',
      'JPG cannot store a transparent background. When you convert a transparent PNG or WebP to JPG, this tool flattens it onto the background color you pick and warns you first, so edges never turn black by surprise. Choose PNG or WebP output to keep transparency.'
    ]
  },
  '/heic-to-jpg/': {
    intro: 'Convert HEIC to JPG online free, right in your browser. iPhones save photos as HEIC, which Windows, Android and many upload forms cannot open. Select up to 20 HEIC or HEIF photos (50 MB per photo), choose JPG or PNG, set the JPG quality, and download at the same pixel dimensions — singly or in one ZIP. There is no sign up and no watermark, and your photos are never uploaded to a server.',
    steps: [
      'Select up to 20 HEIC or HEIF photos from your iPhone, 50 MB per photo.',
      'Choose JPG or PNG and set the JPG quality — 90% keeps phone photos sharp.',
      'Press Convert and wait for each photo to decode in your browser.',
      'Check the before/after size of each photo, then download singly or all in one ZIP.'
    ],
    uses: [
      'Open iPhone photos on a Windows or Android computer.',
      'Upload a photo to a form, portal or email that rejects HEIC.',
      'Send photos to family or clients whose devices cannot open HEIC.'
    ],
    detailsHeading: 'Why iPhone photos will not open, and what changes',
    details: [
      'HEIC is the HEIF format with HEVC compression: it stores the same photo in about half the space of JPG, which is why iPhones use it by default. The price is compatibility — many computers, apps and websites still refuse it. Converting to JPG trades a larger file for a photo that opens everywhere, at exactly the same pixel dimensions; PNG keeps every pixel losslessly but makes much larger files.',
      'Honest limits: only the main still photo is converted, so a Live Photo\'s video part is not included; EXIF and location data are not copied into the JPG, which protects your privacy but means photo apps will not show where it was taken; and a JPG can be larger than the HEIC original because HEIC compresses harder. To stop future HEIC files, open iPhone Settings, Camera, Formats and choose Most Compatible.'
    ]
  },
  '/pdf-to-text/': {
    intro: 'Extract text from a PDF online free, right in your browser. Select a PDF with selectable text, choose all pages or a range like 1-3, 5, and copy the text or download it as a TXT file with a page marker before each page. There is no sign up and no watermark, and your PDF is never uploaded to a server.',
    steps: [
      'Select one PDF up to 200 pages and 50 MB.',
      'Choose all pages, or type a page range like 1-3, 5.',
      'Press Extract text and check the word and character count.',
      'Copy all the text, or download it as a TXT file.'
    ],
    uses: [
      'Copy assignment or report text out of a PDF without retyping it.',
      'Pull quotes and references from a research paper PDF.',
      'Turn a text-based PDF into plain text for notes or another app.'
    ],
    detailsHeading: 'Selectable text vs scanned pages',
    details: [
      'This tool reads the text layer that is really inside the PDF, keeping line and paragraph order page by page. That is fast and exact for documents created from Word, Google Docs or a website.',
      'Honest limits: a scanned PDF is a picture of words and has no text layer, so the tool says so plainly and points you to OCR PDF (English and Urdu) instead of showing an empty box. Password-protected PDFs must be unlocked first, and complex multi-column layouts may need a quick tidy after extraction.'
    ]
  },
  '/fill-pdf-form/': {
    intro: 'Fill a PDF form online free, right in your browser — no printing, no scanning, no sign up. If the PDF has real form fields, type straight into the blue boxes; if it has none, click anywhere on the page to add text, a tick mark or today\'s date. Preview the finished PDF, then download exactly what you previewed. Your form is never uploaded.',
    steps: [
      'Select one PDF form up to 50 MB.',
      'Type into the blue form fields, or choose Text, Tick mark or Today\'s date and click where it belongs.',
      'Zoom in for small print on a phone, and use Undo if you tap the wrong spot.',
      'Preview the filled PDF, then download it and open it to check.'
    ],
    uses: [
      'Fill a university admission or application form without a printer.',
      'Complete an office or bank form PDF on your phone.',
      'Add a tick mark and date to a consent or declaration form.'
    ],
    detailsHeading: 'Real fields, click-anywhere text, and the Urdu limit',
    details: [
      'Built-in AcroForm fields (text, checkbox, dropdown, radio) are filled and flattened into the page, so every PDF reader shows your answers in the same place. Click-anywhere text, tick marks and dates are drawn at the exact spot you clicked, and the preview is rendered from the same file that downloads, so nothing shifts.',
      'Honest limits: click-anywhere text supports Urdu, drawn exactly as your browser shapes it; a built-in form field can only hold English/Latin text in this free tool, and Urdu typed there is refused with a clear message instead of being saved as broken text. Password-protected forms must be unlocked first. For a signature, finish here and add it with Sign PDF.'
    ]
  },
  '/invitation-maker/': {
    intro: 'Make an animated invitation link for a wedding, mehndi, walima, birthday or other event: pick a theme, add names, date and venue, choose music, and share one link on WhatsApp. Guests open it to a scratch-to-reveal date, a countdown, a venue map and a private RSVP. No sign up is needed, and the link lives for 180 days.',
    steps: [
      'Choose the event type and a theme.',
      'Add names, date, venue, message and optional photos.',
      'Preview the animation, music and scratch reveal.',
      'Publish the link and send it only to your guests.'
    ],
    uses: [
      'Send a wedding invitation link instead of a plain card image.',
      'Collect private RSVP replies without a group chat.',
      'Share the venue map and countdown in the same link.'
    ],
    detailsHeading: 'Share it like a private invitation',
    details: [
      'Anyone with the link can open the invitation, so send it only to the people you are inviting. Invitation pages are not indexed by search engines, and RSVP replies are private to the host.',
      'Links live for 180 days. The names, date and venue shown to guests are exactly what you typed — fields start empty, so nothing sample or invented ever appears on your invitation.'
    ]
  }
};
Object.assign(routeCopy, phase1RouteCopy);
Object.assign(routeCopy, phase2RouteCopy);
Object.assign(routeCopy, phase4RouteCopy);
