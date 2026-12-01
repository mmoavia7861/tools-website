/**
 * FAQ content for ToolsCresta's static (no-JS) page HTML.
 *
 * Source of every answer: the site's own copy — scripts/prepare-pages-seo.mjs
 * (routes table + routeGuidance), src/data/homeContent.ts (FAQ_ITEMS, already
 * shown on the homepage in React) and src/data/initialContent.ts (blog posts).
 * Nothing here invents a feature, limit, price or claim the site does not state.
 * The homepage FAQs below are verbatim from homeContent.ts FAQ_ITEMS; the
 * tool-page FAQs are written from the matching routeGuidance entries.
 *
 * Keyed by route. Rendered into the static HTML fallback and marked up as
 * FAQPage JSON-LD by scripts/prepare-pages-seo.mjs.
 */
export const routeFaqs = {
  '/': [
    {
      q: 'Does ToolsCresta store or retain my uploaded files?',
      a: 'Many ToolsCresta utilities process files in your browser. Some optional services may transmit data for server-side processing. Please check the privacy notice shown by each tool before uploading sensitive content.'
    },
    {
      q: 'Is ToolsCresta completely free to use?',
      a: 'The core browser-based QR, PDF and image tools are available without a subscription. Some optional AI or server-assisted features may have usage limits or need a configured provider.'
    },
    {
      q: 'Why does the QR Code Generator not provide redirect links?',
      a: 'ToolsCresta encodes a static QR pattern directly in your browser, without a ToolsCresta redirect tracker. The QR image itself does not expire, but a website URL inside it can stop working if the destination changes or goes offline.'
    },
    {
      q: "Why didn't my PDF compress to a smaller size?",
      a: 'Some PDF documents are already compressed using modern object streams or contain low-resolution vector graphics with no redundant metadata. ToolsCresta reports genuine before-and-after byte counts honestly and will inform you when further compression is not possible without compromising text readability.'
    },
    {
      q: 'Why can I only export transparent cutouts as PNG?',
      a: 'The JPEG image standard does not support alpha channel transparency. To save an image cutout as JPEG, ToolsCresta requires flattening the subject onto a solid background color (such as white or black) to avoid black-box edge artifacts.'
    }
  ],
  '/qr-code-generator/': [
    {
      q: 'Is the QR Code Generator free?',
      a: 'Yes. The core browser-based tools, including the QR Code Generator, are available without a subscription.'
    },
    {
      q: 'What can I put in a QR code?',
      a: 'A URL, Wi-Fi details, plain text or contact details. The tool generates a static QR code from the content you enter.'
    },
    {
      q: 'Can I download the QR code as PNG or SVG?',
      a: 'Yes. You can adjust the colours and size of the code, then download it as PNG or SVG.'
    },
    {
      q: 'Does a ToolsCresta QR code expire?',
      a: 'ToolsCresta encodes a static QR pattern directly in your browser, without a redirect tracker, so the QR image itself does not expire. A website URL inside it can stop working if the destination changes or goes offline.'
    },
    {
      q: 'Should I test a QR code before printing it?',
      a: 'Yes. Test printed codes before using them publicly, to make sure they scan at the size you printed them.'
    }
  ],
  '/compress-pdf/': [
    {
      q: 'Is the PDF Compressor free?',
      a: 'Yes. The core browser-based tools, including the PDF Compressor, are available without a subscription.'
    },
    {
      q: "Why didn't my PDF compress to a smaller size?",
      a: 'Some PDF documents are already compressed using modern object streams or contain low-resolution vector graphics with no redundant metadata. ToolsCresta reports genuine before-and-after byte counts honestly and will inform you when further compression is not possible without compromising text readability.'
    },
    {
      q: 'How do I know how much my PDF shrank?',
      a: 'Select a PDF and review its original byte size before processing. The resulting size is measured, not estimated, so you see the real before-and-after sizes.'
    },
    {
      q: 'Will compression damage the text in my PDF?',
      a: 'ToolsCresta will not silently degrade your text to force a smaller file. If a document is already optimized, it reports that honestly instead of compressing it further at the cost of readability.'
    }
  ],
  '/image-to-pdf/': [
    {
      q: 'Is the Image to PDF Converter free?',
      a: 'Yes. The core browser-based tools, including the Image to PDF Converter, are available without a subscription.'
    },
    {
      q: 'Which image formats can I convert to PDF?',
      a: 'JPG, PNG and WebP images. Add your images, choose a page layout and their order, then export a PDF in your browser.'
    },
    {
      q: 'Can I change the page size, rotation or order of the images?',
      a: 'Yes. The converter has options for page size, rotation and the order of the images before you export.'
    },
    {
      q: 'My images are very large. Is there anything to watch out for?',
      a: 'Yes. Very large source images can exhaust memory on older devices. Preview the PDF before downloading it.'
    }
  ],
  '/edit-pdf/': [
    {
      q: 'Is the PDF Editor free?',
      a: 'Yes. The core browser-based tools, including the PDF Editor, are available without a subscription.'
    },
    {
      q: 'What can I change in a PDF?',
      a: 'Upload a PDF to arrange pages, add text and signature annotations, and preview your edits before downloading the edited document.'
    },
    {
      q: 'Can I preview my edits before downloading?',
      a: 'Yes. Preview the pages and annotations, then download the resulting PDF and check the changes in a PDF reader.'
    },
    {
      q: 'Does ToolsCresta store my PDF?',
      a: 'Many ToolsCresta utilities process files in your browser. Some optional services may transmit data for server-side processing. Please check the privacy notice shown by each tool before uploading sensitive content.'
    }
  ],
  '/background-remover/': [
    {
      q: 'Is the Background Remover free?',
      a: 'Yes. The core browser-based tools, including the Background Remover, are available without a subscription.'
    },
    {
      q: 'Why can I only export transparent cutouts as PNG?',
      a: 'The JPEG image standard does not support alpha channel transparency. To save an image cutout as JPEG, ToolsCresta requires flattening the subject onto a solid background color (such as white or black) to avoid black-box edge artifacts.'
    },
    {
      q: 'Why is the first use slow or a large download?',
      a: 'The browser processes the background, and the first-time AI model download may be large. Later uses reuse the downloaded model.'
    },
    {
      q: 'What if the edges of my cutout are not clean?',
      a: 'Refine difficult edges manually if necessary. PNG supports transparency, while JPEG does not, so export as PNG to keep the transparent background.'
    }
  ],
  '/visiting-card-generator/': [
    {
      q: 'Is the Visiting Card Maker free?',
      a: 'Yes. The core browser-based tools, including the Visiting Card Maker, are available without a subscription.'
    },
    {
      q: 'What can I put on my visiting card?',
      a: 'Enter your business contact details and select a layout, typography and card size. You can also add a QR code to the card.'
    },
    {
      q: 'What format can I export my card in?',
      a: 'Export a print-friendly image or PDF file.'
    },
    {
      q: 'What should I check before exporting my card?',
      a: 'Check the QR code, the spelling of every detail, and the print dimensions before exporting the design.'
    }
  ],
  '/ai-card-generator/': [
    {
      q: 'Is the AI Card Generator free?',
      a: 'Yes. The core browser-based tools are available without a subscription, and the free card templates do not require AI.'
    },
    {
      q: 'Do I need AI to make a card?',
      a: 'No. Use the editable card templates for visiting, wedding and birthday designs. Optional AI assistance needs an available provider and is not required for the free templates.'
    },
    {
      q: 'What kinds of cards can I make?',
      a: 'Visiting, wedding and birthday cards, from editable templates with guided prompts.'
    },
    {
      q: 'What format can I download my card in?',
      a: 'Download a real PNG, JPG or PDF file of your finished card.'
    }
  ],
  '/wedding-card-maker/': [
    {
      q: 'Is the Wedding Invitation Card Maker free?',
      a: 'Yes. The core browser-based tools, including the Wedding Card Maker, are available without a subscription.'
    },
    {
      q: 'What can I customize on a wedding invitation?',
      a: 'Choose a wedding invitation design, enter the names, date and venue, then preview the result.'
    },
    {
      q: 'What should I check before sharing my invitation?',
      a: 'Verify the event details and the print dimensions before sharing.'
    },
    {
      q: 'Can I preview the invitation before downloading it?',
      a: 'Yes. Preview the invitation with your names, date and venue filled in, then download it.'
    }
  ],
  '/birthday-card-maker/': [
    {
      q: 'Is the Birthday Invitation Card Maker free?',
      a: 'Yes. The core browser-based tools, including the Birthday Card Maker, are available without a subscription.'
    },
    {
      q: 'What can I customize on a birthday invitation?',
      a: 'Select a birthday invitation layout and customize the event details, including the date, location and message.'
    },
    {
      q: 'What should I check before exporting my card?',
      a: 'Export a card after checking the date, location and message.'
    },
    {
      q: 'What format can I export my card in?',
      a: 'Export your finished invitation as JPG, PNG or PDF.'
    }
  ],
  '/pdf-to-word/': [
    {
      q: 'Is the PDF to Word Converter free?',
      a: 'Yes. The core browser-based tools, including the PDF to Word Converter, are available without a subscription.'
    },
    {
      q: 'Which PDFs can I convert to Word?',
      a: 'Text-based PDFs that contain selectable text, converted to editable DOCX files in your browser.'
    },
    {
      q: 'Can I convert a scanned PDF?',
      a: 'No. Scanned PDFs do not contain selectable text, so they need OCR, which is not supported. Intricate page layouts may also change during extraction.'
    },
    {
      q: 'Will my Word document look exactly like the PDF?',
      a: 'Not always. Scanned documents need OCR and intricate page layouts may change during extraction, so check the DOCX after converting.'
    }
  ],
  '/word-to-pdf/': [
    {
      q: 'Is the Word to PDF Converter free?',
      a: 'Yes. The core browser-based tools, including the Word to PDF Converter, are available without a subscription.'
    },
    {
      q: 'What can I convert to PDF?',
      a: 'Basic Word document text, converted into a downloadable PDF without uploading files.'
    },
    {
      q: 'Will complex formatting survive the conversion?',
      a: 'Not always. Complex tables, fonts and some non-Latin formatting are not guaranteed to match the source document.'
    },
    {
      q: 'Do I need to upload my Word file?',
      a: 'No. The conversion works on basic Word document text without uploading files.'
    }
  ],
  '/compress-video/': [
    {
      q: 'Is the Video Compressor free?',
      a: 'Yes. The core browser-based tools, including the Video Compressor, are available without a subscription.'
    },
    {
      q: 'How does video compression work here?',
      a: 'Choose a supported video and set the available size or quality options. Compression depends on browser codecs and device memory.'
    },
    {
      q: 'How do I know the compressed video is good enough?',
      a: 'Verify playback and the actual output size before saving. The tool shows the real resulting file size, so you can check it before you keep the file.'
    },
    {
      q: 'Will every video compress by the same amount?',
      a: 'No. Compression depends on browser codecs and device memory, so results vary by video and device.'
    }
  ]
};
