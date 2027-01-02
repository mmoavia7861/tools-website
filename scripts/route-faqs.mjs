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
import { PHASE1_TOOLS, phase1Faqs } from './phase1-tools-data.mjs';
import { PHASE2_TOOLS, phase2Faqs } from './phase2-tools-data.mjs';
import { PHASE4_TOOLS, phase4Faqs } from './phase4-tools-data.mjs';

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
      a: 'Compression mainly works by downscaling and re-encoding embedded images. A PDF with no images, or with images that are already well compressed, may not get smaller; some scanned image formats also cannot be recompressed in the browser. ToolsCresta reports genuine before-and-after byte counts and returns your original file unchanged when no reduction is possible.'
    },
    {
      q: 'Why can I only export transparent cutouts as PNG?',
      a: 'The JPEG image standard does not support alpha channel transparency. To save an image cutout as JPEG, ToolsCresta requires flattening the subject onto a solid background color (such as white or black) to avoid black-box edge artifacts.'
    },
    {
      q: 'Are there free online tools that do not upload my files?',
      a: 'Yes. Many ToolsCresta tools process files in your browser, so the file stays on your device. Some optional services may transmit data for server-side processing, so check the privacy notice shown by each tool before uploading sensitive content.'
    },
    {
      q: 'How can I use PDF tools online without signing up?',
      a: 'The core PDF tools are available without a subscription. Open the tool, follow the on-screen steps and download the result — you do not need to create an account to use them.'
    }
  ],
  '/qr-code-generator/': [
    {
      q: 'Is the QR Code Generator free?',
      a: 'Yes. Every QR type, styling option and download format is free, with no sign-up and no watermark.'
    },
    {
      q: 'What can I put in a QR code?',
      a: 'A website URL, a WhatsApp chat, Wi-Fi details, a vCard contact, an email, a phone number, an SMS, a map location, a calendar event or plain text. The tool generates a static QR code from the content you enter.'
    },
    {
      q: 'Can I download the QR code as PNG, JPG or SVG?',
      a: 'Yes. Style the colours, shapes, frame and logo, choose a size, then download PNG or JPG for screens and print, or vector SVG that scales infinitely.'
    },
    {
      q: 'Does a ToolsCresta QR code expire?',
      a: 'ToolsCresta encodes a static QR pattern directly in your browser, without a redirect tracker, so the QR image itself does not expire. A website URL inside it can stop working if the destination changes or goes offline.'
    },
    {
      q: 'Should I test a QR code before printing it?',
      a: 'Yes. Test printed codes before using them publicly, to make sure they scan at the size you printed them.'
    },
    {
      q: 'How do I create a QR code for free?',
      a: 'Choose a type such as URL, WhatsApp or Wi-Fi, enter your content and check the live preview. Style the colours, shapes, frame and logo, then download PNG, JPG or SVG — no sign-up is needed.'
    },
    {
      q: 'How do I make a QR code for my business?',
      a: 'Create a static QR code with your website link, WhatsApp number or contact details, add your logo and a Scan me frame, download it as PNG, JPG or SVG, and print it on a menu, poster, shop counter or visiting card. Test the printed code with your phone before using it publicly.'
    },
    {
      q: 'How do I make a WhatsApp QR code?',
      a: 'Choose the WhatsApp type, enter your number and an optional prefilled message, style the code, and download PNG, JPG or SVG. Anyone who scans it starts a WhatsApp chat with you.'
    }
  ],
  '/compress-pdf/': [
    {q:'Can I compress multiple PDFs at once?',a:'Yes. Add up to 10 PDFs in one batch (25 MB each, 100 MB in total), compress them together, and download one ZIP. Each file shows its real measured before-and-after size.'},
    {
      q: 'Is the PDF Compressor free?',
      a: 'Yes. The core browser-based tools, including the PDF Compressor, are available without a subscription.'
    },
    {
      q: "Why didn't my PDF compress to a smaller size?",
      a: 'Compression mainly works by downscaling and re-encoding embedded images. A PDF with no images, or with images that are already well compressed, may not get smaller; some scanned image formats also cannot be recompressed in the browser. ToolsCresta reports genuine before-and-after byte counts and returns your original file unchanged when no reduction is possible.'
    },
    {
      q: 'How do I know how much my PDF shrank?',
      a: 'Select a PDF and review its original byte size before processing. The resulting size is measured, not estimated, so you see the real before-and-after sizes.'
    },
    {
      q: 'Will compression damage the text in my PDF?',
      a: 'ToolsCresta will not silently degrade your text to force a smaller file. If a document is already optimized, it reports that honestly instead of compressing it further at the cost of readability.'
    },
    {
      q: 'How do I compress a PDF without losing quality?',
      a: 'Select a PDF and let the tool optimize its structure on your device. The resulting size is measured, not estimated, and the tool will not silently degrade your text to force a smaller file — if a document is already optimized, it reports that honestly.'
    },
    {
      q: 'How can I reduce PDF file size?',
      a: 'Select a PDF, review its original byte size, and download the smaller file after processing. Some already-optimized files will not shrink further; the tool shows the real before-and-after sizes so you can see exactly what changed.'
    },
    {
      q: 'How do I make a PDF smaller for email?',
      a: 'Compress the PDF with the Balanced preset, check the real before-and-after sizes, and download the smaller file. If it is still too large, try Strong, which recompresses images further.'
    }
  ],
  '/merge-pdf/': [
    {q:'Can I merge PDFs without uploading them?',a:'Yes. Merging runs in your browser, so files are never uploaded. You can even test it: load the page, turn off your connection, and merging still works.'},
    {
      q: 'How do I merge PDF files into one?',
      a: 'Select or drag in two or more PDF files, check the page count of each, drag them into the order you want, and click Merge. The combined PDF downloads with pages in exactly that order.'
    },
    {
      q: 'Is the Merge PDF tool free?',
      a: 'Yes. Merging is free with no sign up and no watermark. You can combine up to 20 PDFs at a time, 25 MB each and 100 MB in total.'
    },
    {
      q: 'Are my PDFs uploaded to a server?',
      a: 'No. Merging runs in your browser on your own device, so your files never leave it. That makes it safe for contracts, statements and ID scans.'
    },
    {
      q: 'Can I change the order of the files before merging?',
      a: 'Yes. Drag a file up or down the list, or use the arrow buttons, and remove any file you added by mistake. Pages are merged in the order shown.'
    },
    {
      q: 'What happens to text and quality when PDFs are combined?',
      a: 'Pages are copied exactly as they are, not re-rendered, so selectable text stays selectable and images keep their original quality. Different page sizes can sit in the same merged document.'
    },
    {
      q: 'Can I merge a password-protected PDF?',
      a: 'Not directly. Remove the password first, then add the file. The tool never asks for your password, and a protected or damaged file is named with the reason instead of failing silently.'
    },
    {
      q: 'The merged PDF is too large to email. What can I do?',
      a: 'Run the merged file through the free Compress PDF tool, which recompresses embedded images in your browser and shows the real before-and-after sizes.'
    }
  ],
  '/split-pdf/': [
    {
      q: 'How do I split a PDF into separate pages?',
      a: 'Select your PDF, choose Every page separate, and click split. Each page becomes its own PDF, and all of them download together in one ZIP file.'
    },
    {
      q: 'How do I extract specific pages from a PDF?',
      a: 'Choose Extract pages and type the pages you want, for example 1-3, 5. Those pages download as one PDF in document order.'
    },
    {
      q: 'Can I split a PDF by page ranges?',
      a: 'Yes. Choose Split by ranges and type one range per file separated by semicolons, for example 1-3; 4-6; 7-10. Each range becomes its own PDF inside a ZIP.'
    },
    {
      q: 'Is the Split PDF tool free?',
      a: 'Yes. Splitting is free with no sign up and no watermark. One PDF at a time, up to 25 MB and 500 pages.'
    },
    {
      q: 'Is my PDF uploaded to a server?',
      a: 'No. Splitting runs in your browser on your own device, so your file never leaves it. That makes it safe for contracts, statements and ID scans.'
    },
    {
      q: 'What happens to text and quality when a PDF is split?',
      a: 'Pages are copied exactly as they are, not re-rendered, so selectable text stays selectable and images keep their original quality.'
    },
    {
      q: 'Can I split a password-protected PDF?',
      a: 'Not directly. Remove the password first, then select the file. The tool never asks for your password, and a protected or damaged file is named with the reason instead of failing silently.'
    }
  ],
  '/rotate-pdf/': [
    {
      q: 'How do I rotate a PDF page?',
      a: 'Select your PDF, choose 90, 180 or 270 degrees, pick all pages or selected pages like 1-3, 5, and click rotate. The fixed PDF downloads with the new orientation saved in the file.'
    },
    {
      q: 'Can I rotate only some pages of a PDF?',
      a: 'Yes. Choose Selected pages only and type the pages to turn, for example 2, 5-7. The other pages stay exactly as they are.'
    },
    {
      q: 'My scanned PDF is upside down. Which angle do I choose?',
      a: 'Choose 180 degrees to flip upside-down pages upright. For sideways pages choose 90 degrees clockwise or counter-clockwise, whichever makes the text read left to right.'
    },
    {
      q: 'Is the Rotate PDF tool free?',
      a: 'Yes. Rotating is free with no sign up and no watermark. One PDF at a time, up to 25 MB and 500 pages.'
    },
    {
      q: 'Is my PDF uploaded to a server?',
      a: 'No. Rotation runs in your browser on your own device, so your file never leaves it. That makes it safe for contracts, statements and ID scans.'
    },
    {
      q: 'What happens to text and quality when a PDF is rotated?',
      a: 'Only each page rotation changes. Pages are not re-rendered, so selectable text stays selectable and images keep their original quality.'
    },
    {
      q: 'Can I rotate a password-protected PDF?',
      a: 'Not directly. Remove the password first, then select the file. The tool never asks for your password, and a protected or damaged file is named with the reason instead of failing silently.'
    }
  ],
  '/organize-pdf/': [
    {
      q: 'How do I reorder pages in a PDF?',
      a: 'Select your PDF, wait for the page previews, then drag pages into the order you want — or use the arrow buttons on each page. Click create and download the organized PDF in the new order.'
    },
    {
      q: 'Can I delete pages from a PDF?',
      a: 'Yes. Click the delete button on any page preview to remove it from the download. Deleted pages can be restored with one click before you download, and at least one page must remain.'
    },
    {
      q: 'Can I rotate a page while organizing?',
      a: 'Yes. Each page has a rotate button that turns it 90 degrees at a time, on top of its existing rotation, so sideways scans can be fixed in the same pass.'
    },
    {
      q: 'Is the Organize PDF tool free?',
      a: 'Yes. Organizing is free with no sign up and no watermark. One PDF at a time, up to 25 MB and 200 pages.'
    },
    {
      q: 'Is my PDF uploaded to a server?',
      a: 'No. Organizing runs in your browser on your own device, so your file never leaves it. That makes it safe for contracts, statements and ID scans.'
    },
    {
      q: 'What happens to text and quality when a PDF is organized?',
      a: 'Pages are copied exactly as they are, not re-rendered, so selectable text stays selectable and images keep their original quality.'
    },
    {
      q: 'Can I organize a password-protected PDF?',
      a: 'Not directly. Remove the password first, then select the file. The tool never asks for your password, and a protected or damaged file is named with the reason instead of failing silently.'
    }
  ],
  '/pdf-to-excel/': [
    {q:'How do I convert a PDF to Excel?',a:'Select your PDF, wait for the conversion, check the preview rows, then download the Excel (.xlsx) workbook — one sheet per page — or the CSV version.'},
    {q:'Will numbers stay as numbers in Excel?',a:'Yes. Amounts with commas, decimals, percentages and bracketed negatives are written as real numeric cells, so you can sum, sort and filter them right away.'},
    {q:'Is the PDF to Excel converter free?',a:'Yes. Converting is free with no sign up and no watermark. One PDF at a time, up to 25 MB and 200 pages.'},
    {q:'Is my PDF uploaded to a server?',a:'No. Conversion runs in your browser on your own device, so your file never leaves it. That makes it safe for bank statements and invoices.'},
    {q:'Can I convert a scanned PDF to Excel?',a:'Not directly. Scanned PDFs are images with no selectable text and need OCR first with the OCR PDF tool. The tool reports this plainly instead of returning an empty spreadsheet.'},
    {q:'Can I convert a password-protected PDF?',a:'Not directly. Remove the password first, then select the file. The tool never asks for your password, and a protected or damaged file is named with the reason.'}
  ],
  '/excel-to-pdf/': [
    {q:'How do I convert Excel to PDF?',a:'Select your .xlsx or .csv file, choose Auto, Landscape or Portrait, check the preview rows, then download the PDF. Every sheet is converted and fitted to an A4 page.'},
    {q:'Will wide tables fit on the page?',a:'Yes. In Auto mode, sheets with more than six columns use landscape A4, and column widths are scaled to fit the page exactly. The header row repeats on every page.'},
    {q:'Is the Excel to PDF converter free?',a:'Yes. Converting is free with no sign up and no watermark. One file at a time, up to 25 MB.'},
    {q:'Is my spreadsheet uploaded to a server?',a:'No. Conversion runs in your browser on your own device, so your file never leaves it. That makes it safe for salary sheets and accounts.'},
    {q:'What happens to formulas and charts?',a:'Formulas show their last calculated value, the same number Excel last computed. Charts, images and exact Excel styling are not reproduced; the output is a clean table.'},
    {q:'Can I convert an old .xls file?',a:'Not directly. Open it in Excel, save it as .xlsx, then select the new file. Password-protected workbooks must have their password removed first.'}
  ],
  '/pdf-to-powerpoint/': [
    {q:'How do I convert a PDF to PowerPoint?',a:'Select your PDF, choose page image plus editable text or full-page image only, wait for the conversion, then download the PowerPoint (.pptx) file — one slide per page.'},
    {q:'Can I edit the text on the slides?',a:'The slide image matches the original page exactly and its words are not directly editable. With the text option on, the page text is added in an editable text box beside the image. For a fully editable document, use PDF to Word instead.'},
    {q:'Is the PDF to PowerPoint converter free?',a:'Yes. Converting is free with no sign up and no watermark. One PDF at a time, up to 25 MB and 200 pages.'},
    {q:'Is my PDF uploaded to a server?',a:'No. Conversion runs in your browser on your own device, so your file never leaves it.'},
    {q:'Does it work for scanned PDFs?',a:'Yes, scanned pages become slide images. Their editable text box will be empty because a scan has no selectable text; run OCR PDF first if you need the words.'},
    {q:'Can I convert a password-protected PDF?',a:'Not directly. Remove the password first with the Unlock PDF tool, then convert the unlocked copy.'}
  ],
  '/powerpoint-to-pdf/': [
    {q:'How do I convert PowerPoint to PDF?',a:'Select your .pptx file, wait while each slide is read, check the preview, then download the PDF — one page per slide with text and pictures.'},
    {q:'Will my slides look exactly the same?',a:'This is a clean reading copy: slide order, text and JPG/PNG pictures are kept, but animations, charts, SmartArt, exact fonts and background design are not reproduced.'},
    {q:'Is the PowerPoint to PDF converter free?',a:'Yes. Converting is free with no sign up and no watermark. One file at a time, up to 25 MB and 200 slides.'},
    {q:'Is my presentation uploaded to a server?',a:'No. Conversion runs in your browser on your own device, so your file never leaves it.'},
    {q:'Can I convert an old .ppt file?',a:'Not directly. Open it in PowerPoint, save it as .pptx, then select the new file.'},
    {q:'Are speaker notes included?',a:'No. Only the visible slide text and pictures are converted, which is what you normally share or print.'}
  ],
  '/extract-images-from-pdf/': [
    {q:'How do I extract images from a PDF?',a:'Select your PDF, wait while each page is checked, then download the images one by one as PNG files or all together in a ZIP.'},
    {q:'What quality are the extracted images?',a:'Images come out at the resolution they were stored in the PDF, not as screenshots, and are saved as PNG so no further quality is lost.'},
    {q:'Is the Extract Images tool free?',a:'Yes. Extracting is free with no sign up and no watermark. One PDF at a time, up to 25 MB and 200 pages.'},
    {q:'Is my PDF uploaded to a server?',a:'No. Extraction runs in your browser on your own device, so your file never leaves it.'},
    {q:'Why were no images found?',a:'The PDF may contain only text and vector drawings, which are not images. If each page is one scanned picture, use PDF to JPG to save whole pages instead.'},
    {q:'Can I extract images from a password-protected PDF?',a:'Not directly. Remove the password first with the Unlock PDF tool, then extract from the unlocked copy.'}
  ],
  '/watermark-pdf/': [
    {q:'How do I use Watermark PDF?',a:'Type watermark text or choose a logo image, set transparency and angle, then select your PDF. Stamped on every page and downloaded; password-protected PDFs must be unlocked first.'},
    {q:'Is Watermark PDF free?',a:'Yes. Stamping text or a logo on every page is free with no sign up, and we add no watermark of our own. One PDF at a time, up to 25 MB and 200 pages.'},
    {q:'Text watermark or logo watermark — which should I use?',a:'Text suits words like DRAFT, CONFIDENTIAL or your company name. A logo image suits branding. Either way, set transparency so the page stays readable.'},
    {q:'Is my PDF uploaded to a server?',a:'No. Processing runs in your browser on your own device, so your file never leaves it.'},
    {q:'Can I use it on a password-protected PDF?',a:'Not directly. Remove the password first with the Unlock PDF tool, then try again.'}
  ],
  '/add-page-numbers/': [
    {q:"Can I use the 'Page 1 of 10' format?",a:"Yes. Use {n} for the current page and {total} for the page count, for example 'Page {n} of {total}', and choose the position and starting number."},
    {q:'How do I use Add Page Numbers?',a:'Choose position, format ({n} and {total}) and starting number, then select your PDF. Numbers printed on every page and downloaded; password-protected PDFs must be unlocked first.'},
    {q:'Is Add Page Numbers free?',a:'Yes. Numbering is free with no sign up and no watermark. One PDF at a time, up to 25 MB and 200 pages, and the total in Page 1 of 10 is counted from your file.'},
    {q:'Can numbering start from a number other than 1?',a:'Yes. Set the starting number when the PDF is a later chapter or part, and every page continues from there.'},
    {q:'Is my PDF uploaded to a server?',a:'No. Processing runs in your browser on your own device, so your file never leaves it.'},
    {q:'Can I use it on a password-protected PDF?',a:'Not directly. Remove the password first with the Unlock PDF tool, then try again.'}
  ],
  '/crop-pdf/': [
    {q:'How do I use Crop PDF?',a:'Set margin percentages for each side, then select your PDF. Every page cropped the same way; cropping hides area, use Redact to truly remove content.'},
    {q:'Is Crop PDF free?',a:'Yes. Cropping margins is free with no sign up and no watermark. One PDF at a time, up to 25 MB and 200 pages, with the same percentage crop on every page.'},
    {q:'Does cropping delete the trimmed content?',a:'No. Cropping hides the trimmed area from view; it is not secure deletion. Use Redact PDF when sensitive content must be truly removed.'},
    {q:'Is my PDF uploaded to a server?',a:'No. Processing runs in your browser on your own device, so your file never leaves it.'},
    {q:'Can I use it on a password-protected PDF?',a:'Not directly. Remove the password first with the Unlock PDF tool, then try again.'}
  ],
  '/html-to-pdf/': [
    {q:'How do I use HTML to PDF?',a:'Paste HTML code or plain text; headings, paragraphs and lists are kept. Download the A4 PDF; CSS, images and scripts are not reproduced and URLs are not fetched.'},
    {q:'Is HTML to PDF free?',a:'Yes. It is free with no sign up and no watermark on downloads. Paste up to 500,000 characters of HTML or text.'},
    {q:'Is my text uploaded to a server?',a:'No. Processing runs in your browser on your own device, so your pasted text never leaves it.'},
    {q:'Does it keep Urdu or Arabic text?',a:'Yes. Urdu and Arabic lines are rendered as crisp images inside the PDF so the script shows correctly; English text stays selectable.'}
  ],
  '/repair-pdf/': [
    {q:'My PDF will not open. Can repair recover it?',a:'Often, partly. Repair copies the pages that can still be read into a clean new PDF. Pages whose data is destroyed cannot be recovered, and passwords are not removed.'},
    {q:'How do I use Repair PDF?',a:'Select the damaged PDF; readable pages are copied into a clean new document. Download the repaired PDF; unreadable pages cannot be recovered and passwords are not removed.'},
    {q:'Is Repair PDF free?',a:'Yes. Rebuilding readable pages is free with no sign up and no watermark. One PDF at a time, up to 25 MB and 200 pages.'},
    {q:'Is my PDF uploaded to a server?',a:'No. Processing runs in your browser on your own device, so your file never leaves it.'},
    {q:'Can I use it on a password-protected PDF?',a:'Not directly. Remove the password first with the Unlock PDF tool, then try again.'}
  ],
  '/compare-pdf/': [
    {q:'Can I compare two versions of a contract or report?',a:'Yes. Select the original and the new version to see changed pages plus added and removed words. Scanned PDFs need OCR first because they have no selectable text.'},
    {q:'How do I use Compare PDF?',a:'Select the original PDF and the new version, then click Compare. See changed pages and added/removed words; scanned PDFs need OCR first.'},
    {q:'Is Compare PDF free?',a:'Yes. Comparing versions is free with no sign up and no watermark. Two PDFs, each up to 25 MB and 200 pages, and neither file is uploaded.'},
    {q:'Is my PDF uploaded to a server?',a:'No. Processing runs in your browser on your own device, so your file never leaves it.'},
    {q:'Can I use it on a password-protected PDF?',a:'Not directly. Remove the password first with the Unlock PDF tool, then try again.'}
  ],
  '/redact-pdf/': [
    {q:'Is redaction permanent, or just a black box over the text?',a:'Permanent. Redacted pages are flattened, so the covered text is truly removed and is no longer selectable or searchable in the downloaded file. A black rectangle drawn over live text would not remove it.'},
    {q:'How do I use Redact PDF?',a:'Select your PDF and drag black boxes over sensitive parts on each page. Download the redacted PDF; text on redacted pages is no longer selectable.'},
    {q:'Is Redact PDF free?',a:'Yes. Permanent redaction is free with no sign up and no watermark. One PDF at a time, up to 25 MB and 200 pages, and the original never leaves your device.'},
    {q:'Is my PDF uploaded to a server?',a:'No. Processing runs in your browser on your own device, so your file never leaves it.'},
    {q:'Can I use it on a password-protected PDF?',a:'Not directly. Remove the password first with the Unlock PDF tool, then try again.'}
  ],
  '/sign-pdf/': [
    {q:'How do I sign a PDF online?',a:'Select your PDF, draw your signature, type your name, or upload a signature image, drag it to the right spot on the page preview, then click Sign PDF and download the signed file.'},
    {q:'Can I sign a PDF on my phone?',a:'Yes. Draw your signature with your finger on the signature pad, place it on the page preview, and download — everything works in the mobile browser.'},
    {q:'Is the Sign PDF tool free?',a:'Yes. Signing is free with no sign up and no watermark. One PDF at a time, up to 25 MB and 200 pages.'},
    {q:'Is my PDF or signature uploaded to a server?',a:'No. Signing runs in your browser on your own device, so your document and signature never leave it.'},
    {q:'Is this a certified digital signature?',a:'No. This adds a visible signature image, like signing a printed page and scanning it. It is not a certificate-based digital signature; for contracts that legally require one, use a certified signing service.'},
    {q:'Can I sign a password-protected PDF?',a:'Not directly. Remove the password first with the Unlock PDF tool, then sign the unlocked copy.'}
  ],
  '/ocr-pdf/': [
    {q:'Can I OCR an Urdu PDF?',a:'Yes. Choose Urdu, or English + Urdu for mixed pages. The plain text download contains the recognised Urdu words; the searchable PDF text layer holds Latin/English words.'},
    {q:'How do I OCR a scanned PDF?',a:'Select your scanned PDF, choose English, Urdu, or both, and click Run OCR. Each page is read on your device, then you can download a searchable PDF and a plain text file.'},
    {q:'What is a searchable PDF?',a:'It looks exactly like your scan, but an invisible text layer sits over each page, so you can search for words and select or copy text in any PDF reader.'},
    {q:'Does OCR work for Urdu?',a:'Yes. Choose Urdu, or English + Urdu for mixed documents. Urdu words are included in the text download; the PDF text layer covers Latin/English words.'},
    {q:'Is the OCR PDF tool free?',a:'Yes. OCR is free with no sign up and no watermark. One PDF at a time, up to 25 MB and 20 pages. The first use downloads the OCR engine (about 6 MB), then it is cached.'},
    {q:'Is my PDF uploaded to a server?',a:'No. OCR runs in your browser on your own device, so your document never leaves it.'},
    {q:'How accurate is the OCR?',a:'It depends on the scan. Clear, straight, high-contrast printed pages read well; blurry, tilted or handwritten pages will contain mistakes. Always check the recognised text before relying on it.'}
  ],
  '/protect-pdf/': [
    {q:'How do I add a password to a PDF?',a:'Select your PDF, type a new password twice, click protect, and download the protected file. It will ask for that password every time it is opened.'},
    {q:'How strong is the encryption?',a:'The protected PDF uses AES-256 encryption (ISO 32000-2 revision 6), the current standard for PDF passwords. A long, unique password is still important.'},
    {q:'Is the Protect PDF tool free?',a:'Yes. Protecting is free with no sign up and no watermark. One PDF at a time, up to 25 MB and 500 pages.'},
    {q:'Is my PDF or password uploaded to a server?',a:'No. Encryption runs in your browser on your own device, so your file and password never leave it.'},
    {q:'What if I forget the password?',a:'Then the protected file cannot be opened — not by you and not by ToolsCresta. Store the password somewhere safe before you rely on the protected copy.'},
    {q:'Can I protect a PDF that already has a password?',a:'Not directly. Unlock it first with the Unlock PDF tool using its current password, then protect it again with the new password.'}
  ],
  '/unlock-pdf/': [
    {q:'How do I remove a password from a PDF?',a:'Select the protected PDF, type its correct password, click unlock, and download the copy that opens without a password.'},
    {q:'Can this unlock a PDF if I forgot the password?',a:'No. Unlocking only works with the correct password. This tool cannot crack, guess or bypass an unknown password, and a wrong password is refused.'},
    {q:'Is the Unlock PDF tool free?',a:'Yes. Unlocking is free with no sign up and no watermark. One PDF at a time, up to 25 MB and 500 pages.'},
    {q:'Is my PDF or password uploaded to a server?',a:'No. Decryption runs in your browser on your own device, so your file and password never leave it.'},
    {q:'Will the unlocked PDF keep its text and pages?',a:'Yes. Pages and selectable text are preserved and verified before download. Document outlines or form fields may not carry over.'}
  ],
  '/pdf-to-jpg/': [
    {q:'How do I convert a PDF to JPG?',a:'Select your PDF, choose JPG or PNG and 72, 150 or 300 DPI, click convert, and download the page images — all pages in one ZIP, or any single page on its own.'},
    {q:'Should I choose JPG or PNG?',a:'JPG gives smaller files and suits sharing and uploads. PNG is lossless and keeps small text sharper, but files are larger.'},
    {q:'Which DPI should I choose?',a:'72 DPI is small and fine for screens, 150 DPI balances quality and size for most uses, and 300 DPI is print quality with the largest files.'},
    {q:'Is the PDF to JPG converter free?',a:'Yes. Converting is free with no sign up and no watermark. One PDF at a time, up to 25 MB and 200 pages.'},
    {q:'Is my PDF uploaded to a server?',a:'No. Pages are rendered in your browser on your own device, so your file never leaves it.'},
    {q:'Will text stay selectable in the images?',a:'No. JPG and PNG are pictures of pages, so text becomes part of the image. Use PDF to Word when you need editable text.'},
    {q:'Can I convert a password-protected PDF?',a:'Not directly. Remove the password first, then select the file. The tool never asks for your password.'}
  ],
  '/image-to-pdf/': [
    {
      q: 'Is the Image to PDF Converter free?',
      a: 'Yes. The core browser-based tools, including the Image to PDF Converter, are available without a subscription.'
    },
    {
      q: 'Which image formats can I convert to PDF?',
      a: 'JPG, PNG, WebP and GIF images (a GIF contributes its first frame), up to 15 MB per image and 100 pages per PDF. Add your images, choose a page layout and their order, then export a PDF in your browser. Any file that cannot be added is named with the reason.'
    },
    {
      q: 'Can I change the page size, rotation or order of the images?',
      a: 'Yes. The converter has options for page size, rotation and the order of the images before you export.'
    },
    {
      q: 'My images are very large. Is there anything to watch out for?',
      a: 'Each image can be up to 15 MB. Images over 100 megapixels are rejected with a clear message, and very large images that need processing (WebP, GIF, rotated phone photos, B&W filter) are resized to a print-sharp 4096px maximum so the tab does not freeze.'
    },
    {
      q: 'How do I convert an image to PDF?',
      a: 'Add JPG, PNG, WebP or GIF images, choose a page layout and their order, then download the PDF. Phone photos are auto-rotated using their EXIF orientation, and the conversion runs in your browser.'
    },
    {
      q: 'Can I combine multiple images into one PDF?',
      a: 'Yes. Add several images, arrange them in the order you want, choose a page layout, and export them all as a single PDF.'
    },
    {
      q: 'How do I convert JPG to PDF on my phone?',
      a: 'Open this JPG to PDF converter in your phone browser, add your JPG, PNG or WebP images, arrange the order, preview, and download one combined PDF.'
    }
  ],
  '/scan-to-pdf/': [
    {q:'How do I scan a document to PDF with my phone?',a:'Open this page in your phone browser, tap Open camera and capture each page — or upload photos. Drag the four corner handles onto the document edges so perspective correction straightens it, check the preview, then download one A4 PDF. No app and no sign up are needed.'},
    {q:'Is the Scan to PDF tool free?',a:'Yes. Scanning is free with no sign up and no watermark. One scan can hold up to 50 pages, 25 MB per photo.'},
    {q:'Are my scans uploaded to a server?',a:'No. Camera frames and photos are cropped, enhanced and assembled into the PDF in your browser on your own device, so ID cards and certificates never leave it.'},
    {q:'How do the corner handles and perspective correction work?',a:'Corner detection first looks for the page edge against the surface. Tap Adjust corners and drag the four numbered handles onto the real document corners; perspective correction then warps the angled photo into a straight rectangle. You always stay in control, and Retake replaces a blurry page.'},
    {q:'Can I put ID card front and back on one page?',a:'Yes. Choose ID card mode, add the front first and the back second, and both sides are placed on a single A4 page. More cards continue on following pages in pairs.'},
    {q:'Which filter should I choose?',a:'Magic Color whitens shadowed paper and keeps colour — best for most scans. Black & white gives the sharpest text and smallest file. Grayscale keeps gray tones, and Original leaves the photo untouched.'},
    {q:'Can I download one page as JPG, and name the document?',a:'Yes. Every page has a JPG button that saves that straightened page as an image, and the Document name field sets the PDF file name. Pages live only in the browser tab, so download before refreshing.'},
    {q:'Why is my scan blurry?',a:'Perspective correction straightens shape but cannot sharpen blur. Hold the phone steady in good light, fill the frame with the page, avoid your shadow, and retake the page if text still looks soft.'},
    {q:'Will the text in my scanned PDF be selectable?',a:'No. A scan is a picture of each page, so text is part of the image. Run the PDF through the free OCR PDF tool to make the text searchable and copyable.'},
    {q:'Can I scan a HEIC photo from my iPhone?',a:'Not directly — most browsers cannot open HEIC yet, and the tool says so plainly instead of failing silently. Convert the photo to JPG first with the free HEIC to JPG Converter on this site, or capture the page with the camera here, which saves as JPG.'}
  ],
  '/ai-summarizer/': [
    {q:'How do I summarize text or a PDF with AI for free?',a:'Paste your text or select a PDF, choose short, medium or detailed and paragraph, bullets or simple words, complete the quick verification and press Summarize. The summary can be copied or downloaded as text. No sign up is needed.'},
    {q:'How many free summaries do I get per day?',a:'5 free summaries per day, with no sign up and no watermark. Pasted text can be up to 30,000 characters; one PDF up to 25 MB and 50 pages at a time. When the free limit finishes, come back tomorrow — all other tools stay free and unlimited.'},
    {q:'Is my text stored?',a:'No. Your pasted text, or the text excerpts extracted from your PDF in your browser, are sent to the AI service only to make the summary. ToolsCresta does not store them, and a PDF file itself never leaves your device.'},
    {q:'Which languages are supported?',a:'The summary comes in the language of your input — Roman Urdu input gets a Roman Urdu summary — or you can choose English, Urdu or Roman Urdu before summarizing.'},
    {q:'Can it summarize a scanned PDF?',a:'Not directly. A scan is a picture of each page with no selectable text, so the tool says so plainly. Run the scan through the free OCR PDF tool first to make it searchable, then summarize that PDF here.'},
    {q:'How accurate is the AI summary?',a:'It is built only from what you gave, with no outside information added, and PDF facts can cite the page. AI can still make mistakes, so read the original before important decisions.'}
  ],
  '/chat-with-pdf/': [
    {q:'How do I chat with a PDF for free?',a:'Select your PDF, tap a suggested question or type your own, complete the quick verification and press Ask. Answers cite the page, like [p. 3]. No sign up is needed.'},
    {q:'How many free questions do I get per day?',a:'10 free questions per day, one PDF up to 25 MB and 100 pages. When the free limit finishes, come back tomorrow — all other tools stay free and unlimited.'},
    {q:'Is my PDF stored?',a:'No. Your PDF file stays on your device and its text is extracted in your browser; only the excerpts needed for your question are sent to the AI service, and ToolsCresta does not store them. The chat history lives only in this page session.'},
    {q:'What if the answer is not in the PDF?',a:'The AI says plainly that it is not in the PDF instead of guessing or answering from outside knowledge, and suggests what to ask instead.'},
    {q:'Can it read a scanned PDF?',a:'Not directly. A scan has no selectable text, so run it through the free OCR PDF tool first to make it searchable, then chat with that PDF here.'},
    {q:'Which languages can I ask in?',a:'Ask in English, Urdu or Roman Urdu; answers follow your question language, or pick English, Urdu or Roman Urdu before asking.'}
  ],
  '/edit-pdf/': [
    {
      q: 'Is the PDF Editor free?',
      a: 'Yes. The core browser-based tools, including the PDF Editor, are available without a subscription.'
    },
    {
      q: 'What can I change in a PDF?',
      a: 'Upload a PDF to reorder, rotate, duplicate, delete or add blank pages; add text, signatures, images, highlights, stamps, a watermark and page numbers; fill in form fields; and undo or redo changes before downloading the edited document.'
    },
    {
      q: 'Can I preview my edits before downloading?',
      a: 'Yes. Preview the pages and annotations, then download the resulting PDF and check the changes in a PDF reader.'
    },
    {
      q: 'Does ToolsCresta store my PDF?',
      a: 'Many ToolsCresta utilities process files in your browser. Some optional services may transmit data for server-side processing. Please check the privacy notice shown by each tool before uploading sensitive content.'
    },
    {
      q: 'How do I edit a PDF online for free?',
      a: 'Upload a PDF, arrange its pages and add text or signature annotations, then preview your edits and download the finished document. The core tool is available without a subscription.'
    },
    {
      q: 'How do I sign a PDF online?',
      a: 'Upload the PDF, add your signature as an annotation, preview the page, then download the signed document. You can also add text annotations for notes and labels.'
    },
    {
      q: 'Can I add Urdu text or emoji to a PDF?',
      a: 'Yes. Latin text is added as selectable text. Urdu, Arabic, emoji and other scripts the PDF standard fonts cannot encode are placed as a crisp image instead, so they render correctly in the exported PDF.'
    },
    {
      q: 'Can I edit a password-protected PDF?',
      a: 'No. Remove the password in your PDF reader first, then upload the unlocked file. ToolsCresta never asks for your PDF password, and files up to 25 MB are processed in your browser.'
    },
    {
      q: 'Can I fill in a PDF form online?',
      a: 'Yes. Upload the PDF and use the text and form tools to fill fields, add notes and place your signature, then download the completed document. Password-protected PDFs must be unlocked first.'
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
      a: 'The AI model and its runtime are about 54MB, downloaded once from this site on first use and then cached by your browser. Later uses reuse the cached model, and your photo is never uploaded.'
    },
    {
      q: 'What if the edges of my cutout are not clean?',
      a: 'Refine difficult edges manually if necessary. PNG supports transparency, while JPEG does not, so export as PNG to keep the transparent background.'
    },
    {
      q: 'How do I remove the background from an image for free?',
      a: 'Select a photo and let the browser process its background, then export the cutout as a transparent PNG or WebP, or a solid-background JPG. The core tool is available without a subscription; the first use downloads the AI model (about 54MB, then cached).'
    },
    {
      q: 'How do I make a transparent PNG?',
      a: 'Remove the background from a photo and export it as PNG, which supports transparency. JPEG does not support transparency, so a JPG export flattens the subject onto a solid background.'
    },
    {
      q: 'Can I remove the background from a product photo?',
      a: 'Yes. Upload the product photo, let the AI background remover cut out the product, refine the edges if needed, then export a transparent PNG or a solid-background JPG for your shop listing.'
    }
  ],
  '/visiting-card-generator/': [
    {q:'Can I add a QR code to my visiting card?',a:'Yes. Add a QR vCard so one scan offers to save your contact details. Scan the exported card yourself before printing a batch.'},
    {
      q: 'Is the Visiting Card Maker free?',
      a: 'Yes. The core browser-based tools, including the Visiting Card Maker, are available without a subscription.'
    },
    {
      q: 'What can I put on my visiting card?',
      a: 'Enter your business contact details, design the front and back with 48 templates and layouts, and add a QR code so people can save your contact in one scan.'
    },
    {
      q: 'What format can I export my card in?',
      a: 'Export print-ready 300 DPI PNG or JPG, or a two-page print PDF with front and back.'
    },
    {
      q: 'What should I check before exporting my card?',
      a: 'Check the QR code, the spelling of every detail, and the print dimensions before exporting the design.'
    },
    {
      q: 'How do I make a visiting card online for free?',
      a: 'Enter your contact details, choose a layout, typography and card size, then export a print-friendly image or PDF. The core tool is available without a subscription.'
    },
    {
      q: 'How do I send my visiting card to a print shop?',
      a: 'Export the finished card as a print-friendly image or PDF file, then send that file to your print shop. Check the QR code, spelling and print dimensions before exporting.'
    },
    {
      q: 'Can I design a business card online for free?',
      a: 'Yes. Design front and back with 48 templates, add a QR vCard, and export 300 DPI PNG, JPG or a two-page print PDF — free, with no watermark.'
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
      a: 'Visiting, wedding and birthday cards, from 18 ready designs per card type, free templates and guided prompts.'
    },
    {
      q: 'What format can I download my card in?',
      a: 'Download a real PNG, JPG or PDF file of your finished card.'
    },
    {
      q: 'How do I make a card with AI?',
      a: 'Pick a visiting, wedding or birthday template and follow the guided prompts to design your card. Optional AI assistance needs an available provider and is not required — the free templates work without AI.'
    },
    {
      q: 'Can AI generate a wedding invitation card?',
      a: 'You can design a wedding invitation from an editable template with guided prompts, and optional AI assistance is available when a provider is configured. The finished card downloads as a real PNG, JPG or PDF.'
    },
    {
      q: 'Can I make a greeting card with AI for free?',
      a: 'Yes. Start from a free template or a style suggestion and edit everything yourself. Optional AI design is verified and rate-limited, and is never required to finish a card.'
    }
  ],
  '/wedding-card-maker/': [
    {q:'Is this a free wedding invitation maker?',a:'Yes. Choose one of 18 invitation templates, add your photo, names, date and venue, then download a print or WhatsApp 1080x1920 card free, with no sign up and no watermark.'},
    {
      q: 'What can I customize on a wedding invitation?',
      a: 'Choose one of 18 wedding designs, add your photo, names, date, time and venue, then preview the result.'
    },
    {
      q: 'What should I check before sharing my invitation?',
      a: 'Verify the event details and the print dimensions before sharing.'
    },
    {
      q: 'Can I preview the invitation before downloading it?',
      a: 'Yes. Preview the invitation with your names, date and venue filled in, then download it.'
    },
    {
      q: 'How do I make a wedding invitation card online for free?',
      a: 'Choose a wedding invitation design, enter the names, date, time and location, preview the result, then download the card. The core tool is available without a subscription.'
    },
    {
      q: 'Can I make a wedding invitation for WhatsApp?',
      a: 'Yes. Choose the WhatsApp 1080x1920 export size, download the PNG or JPG, and send it to your guests on WhatsApp. A print-size invitation is also available.'
    },
    {
      q: 'Can I make an animated wedding invitation link?',
      a: 'Yes, free. The Animated Invitation Link builder creates a shareable page with a tap-to-open cover, music, a scratch-to-reveal date, countdown and venue map. The invitation details travel inside the link itself, so there is no account and nothing is stored on a server. Anyone with the link can open it, so send it only to your guests.'
    }
  ],
  '/birthday-card-maker/': [
    {q:'Can I make a birthday card with name and photo?',a:'Yes. Choose one of 18 designs, add the name, age and photo, then download a WhatsApp 1080x1920 card or a print PNG, JPG or PDF, with no watermark.'},
    {
      q: 'What can I customize on a birthday invitation?',
      a: 'Select one of 18 birthday designs and customize the name, age, photo, date, venue and message.'
    },
    {
      q: 'What should I check before exporting my card?',
      a: 'Export a card after checking the date, location and message.'
    },
    {
      q: 'What format can I export my card in?',
      a: 'Export your finished invitation as JPG, PNG or PDF.'
    },
    {
      q: 'How do I make a birthday invitation for WhatsApp?',
      a: 'Choose the WhatsApp 1080x1920 export size, download the PNG or JPG, and send it to your guests on WhatsApp. A print-size invitation is also available.'
    },
    {
      q: 'How do I make a birthday invitation card online?',
      a: 'Select one of 18 designs, enter the name, age, date and venue, add a photo if you like, preview the card, then export it as JPG, PNG or PDF. The core tool is available without a subscription.'
    },
    {
      q: 'Can I make an animated birthday invitation link?',
      a: 'Yes, free. The Animated Invitation Link builder creates a shareable page with a tap-to-open cover, music, a scratch-to-reveal date, countdown and venue map. The details travel inside the link itself with no account and no server storage, and anyone with the link can open it.'
    },
    {
      q: 'Can I add a photo and age to a birthday card?',
      a: 'Yes. Add the age and upload a photo, then enter the name, date and venue. Download a print card, a WhatsApp 1080x1920 card, or share an animated invitation link.'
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
    },
    {
      q: 'How do I convert PDF to Word for free?',
      a: 'Choose a text-based PDF that contains selectable text, and the tool extracts the text into an editable DOCX file in your browser. The core tool is available without a subscription. Scanned PDFs are not supported.'
    },
    {
      q: 'Can I convert PDF to Word without uploading?',
      a: 'Yes. The conversion runs in your browser, so your PDF is not uploaded to a server. Some optional services may transmit data for server-side processing, so check the privacy notice shown by the tool before converting sensitive content.'
    },
    {
      q: 'Can I convert PDF to DOCX without sign up?',
      a: 'Yes. The free browser conversion needs no account: choose a text-based PDF and download the editable DOCX. Scanned PDFs need OCR first — use the free OCR PDF tool on this site, then convert the searchable PDF.'
    }
  ],
  '/word-to-pdf/': [
    {
      q: 'Is the Word to PDF Converter free?',
      a: 'Yes. The core browser-based tools, including the Word to PDF Converter, are available without a subscription.'
    },
    {
      q: 'What can I convert to PDF?',
      a: 'A DOCX Word document, converted into a downloadable PDF without uploading files. Headings, colour, lists, tables, images and headers/footers are preserved.'
    },
    {
      q: 'Will complex formatting survive the conversion?',
      a: 'Most formatting survives: headings, bold/italic, colour, sizes, alignment, lists, tables, images, page size, margins, headers/footers and Urdu/Arabic text. Exact Word fonts, floating text boxes, shapes and footnotes may differ, so check the PDF after converting.'
    },
    {
      q: 'Do I need to upload my Word file?',
      a: 'No. The conversion runs in your browser on your DOCX file without uploading it.'
    },
    {
      q: 'How do I convert a Word document to PDF for free?',
      a: 'Select a DOCX file and the tool converts it — formatting, tables and images included — into a downloadable PDF in your browser. The core tool is available without a subscription.'
    },
    {
      q: 'Can I convert Word to PDF without uploading?',
      a: 'Yes. The conversion runs in your browser, so your Word file is not uploaded to a server. Check the resulting PDF after converting, since exact Word fonts and floating shapes may differ.'
    },
    {
      q: 'Can I convert DOCX to PDF on my phone?',
      a: 'Yes. Open this Word to PDF converter in your phone browser, select the DOCX file, and download the PDF. Headings, tables and images are preserved; check the result before sending.'
    }
  ],
  '/compress-video/': [
    {
      q: 'Is the Video Compressor free?',
      a: 'Yes. The core browser-based tools, including the Video Compressor, are available without a subscription.'
    },
    {
      q: 'How does video compression work here?',
      a: 'Choose a supported video (up to 500 MB) and a preset. Your browser re-encodes it in real time — about as long as the video — to MP4 where supported, otherwise WebM, with the output format and estimated size shown before you start.'
    },
    {
      q: 'How do I know the compressed video is good enough?',
      a: 'Verify playback and the actual output size before saving. The tool shows the real resulting file size, so you can check it before you keep the file.'
    },
    {
      q: 'Will every video compress by the same amount?',
      a: 'No. Compression depends on browser codecs and device memory, so results vary by video and device.'
    },
    {
      q: 'How do I compress MP4 to smaller size online for free?',
      a: 'Select a video, choose the available size or quality options, then check the real resulting file size and play the video back before saving. The core tool is available without a subscription. Compression depends on browser codecs and device memory.'
    },
    {
      q: 'How do I compress a video for WhatsApp?',
      a: 'Compress the video with the tool, verify the playback and the actual output size, then share the saved file on WhatsApp yourself.'
    },
    {
      q: 'How do I reduce video file size without an app?',
      a: 'Open this video compressor in your browser, select the video, choose a preset such as Balanced 720p, and download the smaller MP4 or WebM. Encoding runs in real time on your device.'
    }
  ],
  '/image-compressor/': [
    { q: 'How do I compress an image to under 100 KB?', a: 'Select the image, choose Target size mode, enter 100 KB, and press Compress. The tool lowers quality first and only reduces dimensions if it has to, then shows the real resulting size.' },
    { q: 'Why is the output JPG or WebP instead of PNG?', a: 'PNG cannot shrink by quality, so a PNG photo re-encoded as JPG or WebP is usually far smaller. WebP keeps transparency; JPG flattens it onto white.' },
    { q: 'What quality should I choose for photos?', a: 'Around 80 percent is a good balance for photos. Below about 60 percent, softness and blocky edges start to show.' },
    { q: 'Can I compress several images at once?', a: 'Yes, up to 20 images in one batch, 25 MB each. Download them one by one or together in one ZIP.' },
    { q: 'What if the compressed image is not smaller?', a: 'The result list says so plainly with the real sizes, so you can keep the original instead. Already-optimized images sometimes cannot shrink further.' }
  ],
  '/image-resizer/': [
    { q: 'How do I resize an image to 1080x1080 for Instagram?', a: 'Select the image, choose Preset size, pick Instagram post, and press Resize. The image is fitted inside 1080x1080 without cropping or stretching, so a wide photo comes out 1080 pixels wide with its height scaled to match.' },
    { q: 'How do I resize without stretching the picture?', a: 'Keep the aspect ratio lock on and type only a width or only a height. The other side follows automatically.' },
    { q: 'Can I set exact width and height for a form?', a: 'Yes. Turn the aspect lock off and type both sides. The tool warns you that the image will stretch to exactly that size.' },
    { q: 'Does resizing keep PNG transparency?', a: 'Yes, when output format is Same as original or PNG. Converting to JPG flattens transparency onto white.' },
    { q: 'Can I enlarge a small image?', a: 'Percentage mode goes up to 200 percent, but enlarged pixels are interpolated and can look soft. The tool cannot invent detail that was not in the original.' }
  ],
  '/image-converter/': [
    { q: 'How do I convert PNG to JPG?', a: 'Select the PNG, choose Convert to JPG, set the quality and background color, and download. Dimensions stay the same.' },
    { q: 'What happens to transparency when I convert to JPG?', a: 'JPG cannot store transparency, so transparent areas are flattened onto the background color you pick. The tool warns you before converting; choose PNG or WebP output to keep transparency.' },
    { q: 'Should I convert JPG to WebP or PNG?', a: 'WebP is usually smaller and suits websites. PNG is lossless but makes photos large; it suits logos and screenshots.' },
    { q: 'Can I convert several images at once?', a: 'Yes, up to 20 images in one batch, 25 MB each, downloaded singly or in one ZIP.' },
    { q: 'Does converting change the image size in pixels?', a: 'No. Width and height stay exactly the same; use the Image Resizer if you also need different dimensions.' }
  ],
  '/heic-to-jpg/': [
    { q: 'How do I convert HEIC to JPG for free?', a: 'Select your HEIC or HEIF photos on this page, choose JPG or PNG, set the JPG quality, and press Convert. Each photo is decoded in your browser and downloaded at the same dimensions, with before/after sizes shown. No sign up and no watermark.' },
    { q: 'Can I convert several HEIC photos at once?', a: 'Yes, up to 20 photos in one batch, 50 MB per photo. Download them one by one or all together in one ZIP.' },
    { q: 'Will the JPG be the same size and quality as the HEIC?', a: 'Pixel dimensions stay exactly the same. At 90% quality the JPG looks as sharp as the original for normal viewing, but the file can be larger than the HEIC because HEIC compresses harder than JPG.' },
    { q: 'Should I choose JPG or PNG?', a: 'JPG is smaller and opens everywhere — right for sharing, email and upload forms. PNG is lossless and keeps every pixel, but photo files become much larger. Both keep the same dimensions.' },
    { q: 'Why will my iPhone photo not open on Windows?', a: 'iPhones save photos as HEIC, which Windows, older Android phones and many websites cannot open. Converting to JPG here fixes that without uploading the photo.' },
    { q: 'Is my photo uploaded?', a: 'No. Decoding and conversion happen in your browser on your own device; the photo is never uploaded, and EXIF/location data is not copied into the output.' },
    { q: 'What happens to a Live Photo?', a: 'Only the main still photo is converted to JPG. The short video part of a Live Photo is not included.' },
    { q: 'How do I stop my iPhone saving HEIC photos?', a: 'Open Settings, then Camera, then Formats, and choose Most Compatible. New photos will be saved as JPG; existing HEIC photos still need converting here.' }
  ],
  '/pdf-to-text/': [
    { q: 'How do I extract text from a PDF for free?', a: 'Select your PDF on this page, choose all pages or a range like 1-3, 5, and press Extract text. Copy the result or download it as a TXT file. No sign up and no watermark.' },
    { q: 'Does it work on scanned PDFs?', a: 'No. A scanned PDF is a picture of words with no text layer, so there is nothing to extract. The tool tells you plainly and links to OCR PDF, which reads scanned pages in English and Urdu.' },
    { q: 'Can I extract specific pages only?', a: 'Yes. Type a page range such as 1-3, 5 and only those pages are extracted, each with its page marker.' },
    { q: 'What are the limits?', a: 'One PDF up to 200 pages and 50 MB, so your browser stays responsive. Split a larger PDF first, then extract each part.' }
  ],
  '/fill-pdf-form/': [
    { q: 'How do I fill a PDF form for free?', a: 'Select your PDF form, type into the blue form fields or click anywhere on the page to add text, a tick mark or today\'s date, preview the result, and download. No printing and no sign up.' },
    { q: 'Can I fill a form with no fields?', a: 'Yes. Choose Text, Tick mark or Today\'s date and click exactly where the answer belongs on the page. Zoom helps on a phone, and Undo removes a misplaced item.' },
    { q: 'Can I add a tick mark and the date?', a: 'Yes. The Tick mark tool places a clear check mark where you click, and Today\'s date inserts the current date in YYYY-MM-DD form, which you can edit.' },
    { q: 'Can I write Urdu in the form?', a: 'Click-anywhere text supports Urdu and is drawn exactly as your browser shapes it. A built-in form field can only hold English/Latin text in this free tool; Urdu typed there is refused with a clear message rather than saved as broken text.' },
    { q: 'Will the preview match the download?', a: 'Yes. The preview is rendered from the same filled file that downloads, and filled form fields are flattened into the page so every reader shows the same result.' }
  ],
  '/invitation-maker/': [
    { q: 'Who can open my invitation link?', a: 'Anyone with the link can open it, so send it only to your guests. Invitation pages are not indexed by search engines.' },
    { q: 'How long does the invitation link live?', a: 'Links live for 180 days from publishing.' },
    { q: 'Are RSVP replies public?', a: 'No. RSVP replies are private to the host and are not shown to other guests.' },
    { q: 'Can I add music and a venue map?', a: 'Yes. Choose a music track, and guests get a countdown, a scratch-to-reveal date and a venue map link in the same invitation.' }
  ]
};

// One privacy question per tool, worded for that tool and answered with
// its real processing model — never a blanket claim, and never the same
// copy-pasted question on every page.
const safetyFaqs = {
  '/qr-code-generator/': 'Yes. The QR code is generated in your browser from the content you enter; it is not sent to a server, and the static code has no redirect tracker.',
  '/merge-pdf/': 'Yes. Your PDFs are merged in your browser on your own device and are not uploaded. Up to 20 files, 25 MB each and 100 MB in total.',
  '/split-pdf/': 'Yes. Your PDF is split in your browser on your own device and is not uploaded. One PDF up to 25 MB and 500 pages.',
  '/rotate-pdf/': 'Yes. Your PDF is rotated in your browser on your own device and is not uploaded. One PDF up to 25 MB and 500 pages.',
  '/pdf-to-excel/': 'Yes. Your PDF is converted to Excel in your browser on your own device and is not uploaded. One PDF up to 25 MB and 200 pages; scanned PDFs need OCR.',
  '/excel-to-pdf/': 'Yes. Your spreadsheet is converted to PDF in your browser on your own device and is not uploaded. One .xlsx or .csv file up to 25 MB.',
  '/ocr-pdf/': 'Yes. Your PDF is OCR\'d in your browser on your own device and is not uploaded; the first use downloads the OCR engine (about 6 MB) from this site. One PDF up to 25 MB and 20 pages, English and Urdu. Accuracy depends on scan quality and handwriting is not recognised.',
  '/sign-pdf/': 'Yes. Your PDF is signed in your browser on your own device; the document and signature are not uploaded. One PDF up to 25 MB and 200 pages. It is a visible signature, not a certified digital signature.',
  '/organize-pdf/': 'Yes. Your PDF is organized in your browser on your own device and is not uploaded. One PDF up to 25 MB and 200 pages.',
  '/compress-pdf/': 'Yes. Your PDF is compressed in your browser on your own device and is not uploaded. Files up to 25 MB are supported.',
  '/protect-pdf/': 'Yes. Your PDF is encrypted in your browser on your own device; the file and password are not uploaded. One PDF up to 25 MB and 500 pages.',
  '/unlock-pdf/': 'Yes. Your PDF is decrypted in your browser on your own device; the file and password are not uploaded. It only works with the correct password.',
  '/pdf-to-jpg/': 'Yes. Your PDF pages are rendered to images in your browser on your own device and are not uploaded. One PDF up to 25 MB and 200 pages.',
  '/image-to-pdf/': 'Yes. Your images are combined into a PDF in your browser on your own device and are not uploaded.',
  '/ai-summarizer/': 'Your pasted text, or excerpts extracted from your PDF in your browser, are sent to the AI service only to make the summary, and ToolsCresta does not store them. A PDF file itself stays on your device. 5 free summaries a day; text up to 30,000 characters, PDF up to 25 MB and 50 pages.',
  '/chat-with-pdf/': 'Your PDF file stays on your device and its text is extracted in your browser; only the excerpts needed for your question are sent to the AI service, and ToolsCresta does not store them. 10 free questions a day, up to 25 MB and 100 pages.',
  '/scan-to-pdf/': 'Yes. Your camera captures and photos are scanned into a PDF in your browser on your own device and are not uploaded. Up to 50 pages, 25 MB per photo.',
  '/edit-pdf/': 'Yes. Your PDF is edited in your browser and is not uploaded or stored. Password-protected PDFs must be unlocked first; the tool never asks for your password.',
  '/background-remover/': 'Yes. Your photo is processed on your device by the downloaded AI model and is never uploaded. The model (about 54MB) downloads from this site on first use and is then cached.',
  '/visiting-card-generator/': 'Yes. Your card is designed in your browser and the contact details you type stay on your device. Fields start empty, so only details you enter appear on the card.',
  '/ai-card-generator/': 'The free templates run in your browser with no sign up. Optional AI features are verified, rate-limited and labelled before use, and they are never required to finish a card.',
  '/wedding-card-maker/': 'Yes. Your card is designed in your browser. The animated invitation link carries the details inside the link itself with no server storage, so send it only to your guests.',
  '/birthday-card-maker/': 'Yes. Your card is designed in your browser. The animated invitation link carries the details inside the link itself with no server storage, so send it only to your guests.',
  '/pdf-to-word/': 'The free browser conversion runs on your device and does not upload your PDF. The optional Adobe cloud conversion does upload the file to Adobe and is clearly labelled before you choose it.',
  '/word-to-pdf/': 'The free browser conversion runs on your device and does not upload your Word file. The optional Adobe cloud conversion does upload the file to Adobe and is clearly labelled before you choose it.',
  '/compress-video/': 'Yes. Your video is compressed in your browser on your own device and is not uploaded. Files up to 500 MB are accepted.',
  '/image-compressor/': 'Yes. Your images are compressed in your browser on your own device and are not uploaded. Up to 20 images, 25 MB each.',
  '/image-resizer/': 'Yes. Your images are resized in your browser on your own device and are not uploaded. Up to 20 images, 25 MB each.',
  '/image-converter/': 'Yes. Your images are converted in your browser on your own device and are not uploaded. Up to 20 images, 25 MB each.',
  '/heic-to-jpg/': 'Yes. Your HEIC photos are decoded and converted to JPG or PNG in your browser on your own device and are not uploaded; EXIF and location data are not copied into the output. Up to 20 photos, 50 MB per photo. The first conversion downloads the free decoder from this site.',
  '/watermark-pdf/': 'Yes. Your PDF and watermark text or logo are stamped in your browser on your own device and are not uploaded. One PDF up to 25 MB and 200 pages.',
  '/add-page-numbers/': 'Yes. Page numbers are printed in your browser on your own device and the file is not uploaded. One PDF up to 25 MB and 200 pages.',
  '/crop-pdf/': 'Yes. Your PDF is cropped in your browser on your own device and is not uploaded. One PDF up to 25 MB and 200 pages.',
  '/html-to-pdf/': 'Yes. Your pasted HTML or text is converted in your browser on your own device and is not uploaded. Paste up to 500,000 characters.',
  '/repair-pdf/': 'Yes. Your damaged PDF is rebuilt in your browser on your own device and is not uploaded. One PDF up to 25 MB and 200 pages; unreadable pages cannot be recovered.',
  '/compare-pdf/': 'Yes. Both PDF versions are compared in your browser on your own device and neither is uploaded. Two PDFs, each up to 25 MB and 200 pages.',
  '/redact-pdf/': 'Yes. Redaction runs in your browser on your own device, so the unredacted original is never uploaded. One PDF up to 25 MB and 200 pages.',
  '/pdf-to-text/': 'Yes. Your PDF text is extracted in your browser on your own device and is not uploaded. One PDF up to 200 pages and 50 MB; scanned PDFs need OCR PDF instead.',
  '/fill-pdf-form/': 'Yes. Your form is filled in your browser on your own device and is not uploaded, which matters because forms hold personal details. One PDF up to 50 MB; password-protected forms must be unlocked first.',
  '/invitation-maker/': 'Your invitation details are stored only so the link you publish can open, and guest pages are not indexed. Anyone with the link can view it, so share it only with your guests.'
};
const toolNames = {
  '/qr-code-generator/': 'QR Code Generator', '/merge-pdf/': 'Merge PDF',
  '/split-pdf/': 'Split PDF', '/rotate-pdf/': 'Rotate PDF',
  '/pdf-to-excel/': 'PDF to Excel', '/excel-to-pdf/': 'Excel to PDF',
  '/ocr-pdf/': 'OCR PDF', '/sign-pdf/': 'Sign PDF',
  '/organize-pdf/': 'Organize PDF', '/compress-pdf/': 'Compress PDF',
  '/protect-pdf/': 'Protect PDF', '/unlock-pdf/': 'Unlock PDF',
  '/pdf-to-jpg/': 'PDF to JPG', '/image-to-pdf/': 'Image to PDF', '/scan-to-pdf/': 'Scan to PDF', '/ai-summarizer/': 'AI Summarizer', '/chat-with-pdf/': 'Chat with PDF',
  '/edit-pdf/': 'PDF Editor', '/background-remover/': 'Background Remover',
  '/visiting-card-generator/': 'Visiting Card Maker',
  '/ai-card-generator/': 'AI Card Generator',
  '/wedding-card-maker/': 'Wedding Card Maker',
  '/birthday-card-maker/': 'Birthday Card Maker',
  '/pdf-to-word/': 'PDF to Word', '/word-to-pdf/': 'Word to PDF',
  '/compress-video/': 'Video Compressor',
  '/image-compressor/': 'Image Compressor', '/image-resizer/': 'Image Resizer',
  '/image-converter/': 'JPG PNG WebP Converter', '/heic-to-jpg/': 'HEIC to JPG Converter',
  '/invitation-maker/': 'Animated Invitation Maker',
  '/pdf-to-powerpoint/': 'PDF to PowerPoint',
  '/powerpoint-to-pdf/': 'PowerPoint to PDF',
  '/extract-images-from-pdf/': 'Extract Images from PDF',
  '/watermark-pdf/': 'Watermark PDF', '/add-page-numbers/': 'Add Page Numbers',
  '/crop-pdf/': 'Crop PDF', '/html-to-pdf/': 'HTML to PDF',
  '/repair-pdf/': 'Repair PDF', '/compare-pdf/': 'Compare PDF',
  '/redact-pdf/': 'Redact PDF', '/pdf-to-text/': 'PDF to Text Converter',
  '/fill-pdf-form/': 'Fill PDF Form'
};
Object.assign(routeFaqs, phase1Faqs);
Object.assign(routeFaqs, phase2Faqs);
Object.assign(routeFaqs, phase4Faqs);
for (const tool of PHASE4_TOOLS) {
  const route = '/' + tool.id + '/';
  toolNames[route] = tool.name;
  safetyFaqs[route] = tool.privacy;
}
for (const tool of PHASE2_TOOLS) {
  const route = '/' + tool.id + '/';
  toolNames[route] = tool.name;
  safetyFaqs[route] = tool.privacy;
}
for (const tool of PHASE1_TOOLS) {
  const route = '/' + tool.id + '/';
  toolNames[route] = tool.name;
  safetyFaqs[route] = tool.id === 'password-generator'
    ? 'Yes. Passwords are generated in your browser with crypto.getRandomValues and are never sent or stored; refreshing the page removes them.'
    : tool.id === 'word-counter'
      ? 'Yes. Your text is counted in your browser and is never sent or stored.'
      : 'Yes. The numbers you type are calculated in your browser and are never sent or stored. No sign up and no daily limit.';
}
// De-duplicate questions that used to repeat verbatim across tool pages:
// the appended privacy answer replaces the generic upload question, and
// password questions are worded for the tool they sit on.
for (const [route, faqs] of Object.entries(routeFaqs)) {
  routeFaqs[route] = faqs
    .filter(faq => !(safetyFaqs[route] &&
      (faq.q === 'Is my PDF uploaded to a server?' ||
       faq.q === 'Is my PDF or password uploaded to a server?')))
    .map(faq => {
      if (faq.q === 'Is my PDF uploaded to a server?' && toolNames[route]) {
        return { ...faq, q: 'Is my file uploaded when I use the ' + toolNames[route] + '?' };
      }
      if ((faq.q === 'Can I use it on a password-protected PDF?' ||
           faq.q === 'Can I convert a password-protected PDF?') && toolNames[route]) {
        return { ...faq, q: 'Does the ' + toolNames[route] + ' work on a password-protected PDF?' };
      }
      return faq;
    });
}
for (const [route, answer] of Object.entries(safetyFaqs)) {
  routeFaqs[route].push({
    q: 'Is my file uploaded when I use the ' + toolNames[route] + '?',
    a: answer
  });
}
