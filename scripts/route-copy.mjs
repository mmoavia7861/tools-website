/**
 * Keyword-rich page copy for ToolsCresta's static (no-JS) page HTML. (Batch 2)
 *
 * One entry per route: the homepage and the 12 tool pages. Each entry has an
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
export const routeCopy = {
  '/': {
    intro: 'ToolsCresta brings together free online tools for everyday QR, PDF and image jobs in one place, ready to use in your browser. With these free online QR PDF image tools you can create a QR code, compress a PDF, convert images to PDF, edit a document, remove a photo background or design a visiting, wedding or birthday card. The core tools are free browser tools with no sign up and no download, and many tools process your files on your own device instead of sending them to a server.',
    steps: [
      'Pick a tool from the list below — QR, PDF, image or card tools.',
      'Follow the on-screen steps for that tool; most jobs take under a minute.',
      'Download the finished file and check it before sharing or printing.'
    ],
    uses: [
      'Make a QR code for a shop, menu or event poster.',
      'Shrink a PDF to email it, or turn phone photos into one PDF.',
      'Design a visiting card or a wedding invitation without paid software.'
    ]
  },
  '/qr-code-generator/': {
    intro: 'This free QR code generator creates static QR codes in your browser — no account and no sign up needed. Make a QR code for a website link, a WhatsApp chat with a prefilled message, Wi-Fi access, a vCard contact, an email, a phone call, an SMS, a map location, a calendar event or plain text. Style it with colour palettes, module and corner shapes, a Scan me frame and your own logo, then download PNG, JPG or vector SVG. The code is static, so it never expires and has no scan limit, but the content inside cannot be changed after you print it.',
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
    ]
  },
  '/compress-pdf/': {
    intro: 'Use this tool to compress PDF online in your browser, with real before-and-after file sizes instead of estimates. The PDF compressor works on your own device: select a PDF, check its original byte size, and download the smaller file when the result is ready. Reduce PDF file size for emailing, uploading or archiving — but keep in mind that some already-optimized files will not shrink further, and the tool says so honestly instead of damaging your text to force a smaller file.',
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
    ]
  },
  '/image-to-pdf/': {
    intro: 'This JPG to PDF converter turns your photos and images into a downloadable PDF, right in your browser. Convert image to PDF from JPG, PNG or WebP files: add your images, choose a page layout and their order, then preview the PDF before you download it. It also works as a photo to PDF tool for pictures taken on your phone. Combine multiple images into one PDF for a photo album or a set of receipts. Very large images can use a lot of memory on older devices.',
    steps: [
      'Add JPG, PNG or WebP images to the converter.',
      'Choose a page layout, rotation and the order of the images.',
      'Preview the PDF to check every page.',
      'Download the finished PDF.'
    ],
    uses: [
      'Turn phone photos into one PDF to share or print.',
      'Combine receipts or scanned pages into a single document.',
      'Make a PDF album from holiday or event pictures.'
    ]
  },
  '/edit-pdf/': {
    intro: 'Edit PDF online with this free browser tool — no download and no sign up needed. The PDF editor online free lets you upload a PDF, arrange its pages, add blank pages, add text or signature annotations, highlight, stamp, watermark and add page numbers, with undo/redo if you make a mistake. Sign PDF online by adding your signature as an annotation, or add text to PDF pages to fill in notes and labels — including Urdu and emoji text, which is placed as a crisp image so the script renders correctly. Password-protected PDFs cannot be opened; remove the password first. Your edited document downloads as a real PDF you can open in any PDF reader.',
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
    ]
  },
  '/background-remover/': {
    intro: 'Remove background from image files in your browser, with no upload to a server. This background remover uses browser-based processing to cut out the subject of a photo, then lets you export a transparent PNG or WebP, or a solid-background JPG. Use it to remove background from photo portraits, product shots or logos, and refine difficult edges manually when the automatic cut is not clean. The first use downloads the AI model (about 54MB from this site, then cached), so it can take longer than later uses.',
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
    ]
  },
  '/visiting-card-generator/': {
    intro: 'This visiting card maker is the business-card tab of the ToolsCresta Card Maker. Design front and back in your browser with 18 themes, layouts and typography, add a QR code so people can save your number in one scan, and export print-ready 300 DPI PNG, JPG or PDF. The same Card Maker also makes wedding, birthday and AI-designed cards from the tabs at the top. Check the QR code, spelling and print dimensions before exporting, then send the finished file to your print shop or print it yourself.',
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
    ]
  },
  '/ai-card-generator/': {
    intro: 'The AI card generator is the AI Design tab of the ToolsCresta Card Maker. Describe your visiting, wedding or birthday card, start from a free editable template or one of 18 ready designs per card type, and download a real PNG, JPG or PDF. Optional Gemini editable design and Cloudflare AI backgrounds need verification and are rate-limited, so they are never required: you can design a complete card free without AI. Your typed details are never overwritten by a template or AI suggestion.',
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
    ]
  },
  '/wedding-card-maker/': {
    intro: 'This wedding card maker lets you make a wedding invitation online free from 18 ready designs. Add your photo, names, date, time and venue, preview the invitation, then download a print-size PNG, JPG or PDF — or a WhatsApp 1080x1920 card to send to guests. It is the wedding tab of the ToolsCresta Card Maker, and your typed details are never overwritten when you apply a template. No design experience is needed.',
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
    ]
  },
  '/birthday-card-maker/': {
    intro: 'This birthday card maker lets you make a birthday invitation online free from 18 ready designs. Add the age and a photo, enter the name, date, venue and message, then download a print-size PNG, JPG or PDF — or a WhatsApp 1080x1920 card. It is the birthday tab of the ToolsCresta Card Maker, and your typed details are never overwritten when you apply a template.',
    steps: [
      'Select one of the 12 birthday designs.',
      'Enter the name, age, date and venue, and add a photo if you like.',
      'Adjust the colours and preview the card.',
      'Export as JPG, PNG or PDF and share the file with your guests.'
    ],
    uses: [
      'Invite friends and family to a birthday party at home.',
      'Make a card for a birthday dinner or surprise party.',
      'Print the invitation or send the file to guests by message.'
    ]
  },
  '/pdf-to-word/': {
    intro: 'This PDF to Word converter turns text-based PDFs into editable Word documents, in your browser and without uploading your file. Convert PDF to Word by selecting a document that contains selectable text. The tool handles the PDF to DOCX conversion in your browser, producing a file you can edit. Use it free for reports, letters and forms, but scanned PDFs are not supported: a scan has no selectable text, so it needs OCR, which this tool does not offer. Check the DOCX after converting, since complex layouts may change.',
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
    ]
  },
  '/word-to-pdf/': {
    intro: 'This Word to PDF converter turns a DOCX file into a downloadable PDF in your browser, without uploading your file. Headings, bold and italic, colour, font sizes, alignment, lists, tables with borders and shading, images, page size, margins and headers/footers are preserved, and Urdu and Arabic text is rendered with your browser fonts. It is a free Word to PDF converter for letters, CVs and reports. Exact Word fonts, floating text boxes, shapes and footnotes may differ from the source, so check the PDF after converting. Your file stays on your device during the conversion.',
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
    ]
  },
  '/compress-video/': {
    intro: 'Use this tool to compress video online in your browser, and check the real resulting file size before you save. The video compressor lets you select a video, choose the available compression settings, and verify the actual output size — the size shown is measured, not estimated. Output is an MP4 file where your browser supports recording it, otherwise WebM — the format is shown before you start and on the download button. Encoding runs in real time in your browser, files up to 500 MB are accepted, and results vary with browser codecs and device memory, so always verify playback before you keep the smaller file.',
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
    ]
  }
};
