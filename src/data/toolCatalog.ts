/**
 * Public tool directory backed by a single, non-secret Firestore document.
 * Editing a directory entry cannot add executable code or new API endpoints.
 * Only built and tested routes can be published; new ideas stay as drafts.
 */
export interface ToolEntry {
  id: string;
  title: string;
  description: string;
  path: string;
  enabled: boolean;
  featured: boolean;
  sortOrder: number;
  status: 'installed' | 'draft';
}

type InstalledTool = {
  id: string; title: string; description: string; path: string;
  /** Plan registry fields (PDF section 2) for tools with a kill-switch. */
  category?: string; flag?: string; clientSide?: boolean; dailyLimit?: number | null;
};
export const INSTALLED_TOOLS: readonly InstalledTool[] = [
  { id: 'qr-code-generator', title: 'QR Code Generator', description: 'Generate downloadable QR codes in your browser.', path: '/qr-code-generator' },
  { id: 'compress-pdf', title: 'Compress PDF', description: 'Optimize PDF files and report actual file-size changes.', path: '/compress-pdf' },
  { id: 'merge-pdf', title: 'Merge PDF', description: 'Combine multiple PDF files into one document in your browser.', path: '/merge-pdf' },
  { id: 'split-pdf', title: 'Split PDF', description: 'Extract pages or split a PDF into separate files in your browser.', path: '/split-pdf' },
  { id: 'rotate-pdf', title: 'Rotate PDF', description: 'Turn sideways or upside-down PDF pages the right way up in your browser.', path: '/rotate-pdf' },
  { id: 'organize-pdf', title: 'Organize PDF', description: 'Reorder, delete and rotate PDF pages with previews in your browser.', path: '/organize-pdf' },
  { id: 'pdf-to-excel', title: 'PDF to Excel', description: 'Convert PDF tables to Excel XLSX or CSV in your browser.', path: '/pdf-to-excel' },
  { id: 'excel-to-pdf', title: 'Excel to PDF', description: 'Convert Excel XLSX or CSV spreadsheets to a clean PDF table in your browser.', path: '/excel-to-pdf' },
  { id: 'pdf-to-powerpoint', title: 'PDF to PowerPoint', description: 'Convert PDF pages to PowerPoint slides with editable page text in your browser.', path: '/pdf-to-powerpoint' },
  { id: 'powerpoint-to-pdf', title: 'PowerPoint to PDF', description: 'Convert PowerPoint PPTX slides to a PDF with text and pictures in your browser.', path: '/powerpoint-to-pdf' },
  { id: 'extract-images-from-pdf', title: 'Extract Images from PDF', description: 'Pull embedded images out of a PDF at stored resolution in your browser.', path: '/extract-images-from-pdf' },
  { id: 'watermark-pdf', title: 'Watermark PDF', description: 'Add a text or image watermark to every PDF page in your browser.', path: '/watermark-pdf' },
  { id: 'add-page-numbers', title: 'Add Page Numbers', description: 'Add page numbers to a PDF with position, format and starting number.', path: '/add-page-numbers' },
  { id: 'crop-pdf', title: 'Crop PDF', description: 'Crop PDF margins from every page in your browser.', path: '/crop-pdf' },
  { id: 'html-to-pdf', title: 'HTML to PDF', description: 'Convert pasted HTML or text to a clean A4 PDF in your browser.', path: '/html-to-pdf' },
  { id: 'repair-pdf', title: 'Repair PDF', description: 'Repair a damaged PDF by rebuilding readable pages into a clean file.', path: '/repair-pdf' },
  { id: 'compare-pdf', title: 'Compare PDF', description: 'Compare two PDFs and see changed pages and added or removed words.', path: '/compare-pdf' },
  { id: 'redact-pdf', title: 'Redact PDF', description: 'Black out sensitive parts of a PDF and truly remove the hidden text.', path: '/redact-pdf' },
  { id: 'ocr-pdf', title: 'OCR PDF', description: 'Turn a scanned PDF into searchable text and a searchable PDF in your browser. English and Urdu.', path: '/ocr-pdf' },
  { id: 'sign-pdf', title: 'Sign PDF', description: 'Draw, type or upload a signature and place it on a PDF page in your browser.', path: '/sign-pdf' },
  { id: 'fill-pdf-form', title: 'Fill PDF Form', description: 'Fill PDF form fields or click anywhere to add text, tick marks and dates in your browser.', path: '/fill-pdf-form' },
  { id: 'pdf-to-text', title: 'PDF to Text Converter', description: 'Extract selectable text from a PDF in your browser: copy it or download a TXT file.', path: '/pdf-to-text' },
  { id: 'pdf-to-markdown', title: 'PDF to Markdown Converter', description: 'Convert a PDF to clean Markdown with headings and lists in your browser: preview, copy or download the .md file.', path: '/pdf-to-markdown', category: 'PDF Tools', flag: 'TOOL_PDF_TO_MARKDOWN_ENABLED', clientSide: true, dailyLimit: null },
  { id: 'pdf-to-jpg', title: 'PDF to JPG', description: 'Convert PDF pages to JPG or PNG images in your browser.', path: '/pdf-to-jpg' },
  { id: 'protect-pdf', title: 'Protect PDF', description: 'Add a password to a PDF with AES-256 encryption in your browser.', path: '/protect-pdf' },
  { id: 'unlock-pdf', title: 'Unlock PDF', description: 'Remove a known password from your PDF in your browser.', path: '/unlock-pdf' },
  { id: 'image-to-pdf', title: 'Image to PDF', description: 'Combine JPG, PNG and WebP images into a PDF.', path: '/image-to-pdf' },
  { id: 'ai-summarizer', title: 'AI Summarizer', description: 'Summarize long text or a PDF with AI: short, medium or detailed summary in paragraph, bullet or simple words. 5 free summaries a day.', path: '/ai-summarizer', category: 'AI Tools', flag: 'TOOL_SUMMARIZER_ENABLED', clientSide: false, dailyLimit: 5 },
  { id: 'chat-with-pdf', title: 'Chat with PDF', description: 'Upload a PDF and ask questions about it: answers come only from your document and cite the page. 10 free questions a day.', path: '/chat-with-pdf', category: 'AI Tools', flag: 'TOOL_CHAT_PDF_ENABLED', clientSide: false, dailyLimit: 10 },
  { id: 'scan-to-pdf', title: 'Scan to PDF', description: 'Scan documents to PDF with your camera or photos: drag the corners, perspective correction straightens the page, Magic Color filter, in your browser.', path: '/scan-to-pdf', category: 'PDF Tools', flag: 'TOOL_SCAN_TO_PDF_ENABLED', clientSide: true, dailyLimit: null },
  { id: 'edit-pdf', title: 'PDF Editor', description: 'Edit, sign and organize PDF pages.', path: '/edit-pdf' },
  { id: 'background-remover', title: 'Background Remover', description: 'Remove the background from photos and images.', path: '/background-remover' },
  { id: 'image-compressor', title: 'Image Compressor', description: 'Compress JPG, PNG and WebP images by quality or to a target size in your browser.', path: '/image-compressor' },
  { id: 'image-resizer', title: 'Image Resizer', description: 'Resize images to exact pixels, a percentage or a preset size in your browser.', path: '/image-resizer' },
  { id: 'image-converter', title: 'JPG PNG WebP Converter', description: 'Convert images between JPG, PNG and WebP in your browser.', path: '/image-converter' },
  { id: 'heic-to-jpg', title: 'HEIC to JPG Converter', description: 'Convert iPhone HEIC and HEIF photos to JPG or PNG in your browser, batch up to 20, 50 MB per photo, ZIP download.', path: '/heic-to-jpg', category: 'Image Tools', flag: 'TOOL_HEIC_ENABLED', clientSide: true, dailyLimit: null },
  { id: 'passport-photo-maker', title: 'Passport Photo Maker', description: 'Make passport and ID photos in your browser: Pakistan 35x45mm and 350x467px, US 2x2 inch, UK/EU and India sizes, 300 DPI print sheet.', path: '/passport-photo-maker', category: 'Image Tools', flag: 'TOOL_PASSPORT_PHOTO_ENABLED', clientSide: true, dailyLimit: null },
  { id: 'image-to-text', title: 'Image to Text Converter (OCR)', description: 'Extract English and Urdu text from images and screenshots in your browser with Tesseract OCR: edit, copy or download TXT.', path: '/image-to-text', category: 'Image Tools', flag: 'TOOL_IMAGE_TO_TEXT_ENABLED', clientSide: true, dailyLimit: null },
  { id: 'visiting-card-generator', title: 'Visiting Card Maker', description: 'One Card Maker: business cards with front/back, QR and 300 DPI print export.', path: '/visiting-card-generator' },
  { id: 'ai-card-generator', title: 'AI Card Generator', description: 'Design cards from a prompt with 18 ready designs per type and optional AI.', path: '/ai-card-generator' },
  { id: 'wedding-card-maker', title: 'Wedding Card Maker', description: '18 wedding designs, photo, WhatsApp and print invitation export.', path: '/wedding-card-maker' },
  { id: 'birthday-card-maker', title: 'Birthday Card Maker', description: '18 birthday designs with age and photo, WhatsApp and print export.', path: '/birthday-card-maker' },
  { id: 'invitation-maker', title: 'Animated Invitation Maker', description: 'Animated invitation link with music, scratch reveal, countdown, map and private RSVP.', path: '/invitation-maker' },
  { id: 'compress-video', title: 'Video Compressor', description: 'Compress supported videos locally in the browser.', path: '/compress-video' },
  { id: 'video-to-mp3', title: 'Video to MP3 Converter', description: 'Extract MP3 audio from a video in your browser at 128, 192 or 320 kbps, up to 200 MB, nothing uploaded.', path: '/video-to-mp3', category: 'Video Tools', flag: 'TOOL_VIDEO_TOOLS_ENABLED', clientSide: true, dailyLimit: null },
  { id: 'trim-video', title: 'Trim Video', description: 'Cut a video to the start and end times you choose in your browser, fast stream-copy or frame-accurate, up to 200 MB.', path: '/trim-video', category: 'Video Tools', flag: 'TOOL_VIDEO_TOOLS_ENABLED', clientSide: true, dailyLimit: null },
  { id: 'resize-video', title: 'Resize Video', description: 'Change video resolution to 1080p, 720p, 480p or 360p, crop to 9:16 or 1:1, or set a custom size in your browser.', path: '/resize-video', category: 'Video Tools', flag: 'TOOL_VIDEO_TOOLS_ENABLED', clientSide: true, dailyLimit: null },
  { id: 'video-to-gif', title: 'Video to GIF Maker', description: 'Turn a video clip of up to 15 seconds into an animated GIF in your browser, width and FPS options, no watermark.', path: '/video-to-gif', category: 'Video Tools', flag: 'TOOL_GIF_MAKER_ENABLED', clientSide: true, dailyLimit: null },
  { id: 'pdf-to-word', title: 'PDF to Word', description: 'Convert supported PDFs to editable Word documents.', path: '/pdf-to-word' },
  { id: 'word-to-pdf', title: 'Word to PDF', description: 'Create PDF documents from supported Word files.', path: '/word-to-pdf' },
  { id: 'calculators', title: 'All Calculators', description: '15 free calculators: percentage, GPA, CGPA, age, BMI, EMI, discount, dates, units and more.', path: '/calculators' },
  { id: 'percentage-calculator', title: 'Percentage Calculator', description: 'Calculate percentage, marks percentage and percentage increase or decrease instantly.', path: '/percentage-calculator' },
  { id: 'gpa-calculator', title: 'GPA Calculator', description: 'Calculate semester GPA from subjects, credit hours and grades on the 4.0 scale.', path: '/gpa-calculator' },
  { id: 'cgpa-calculator', title: 'CGPA Calculator', description: 'Calculate cumulative CGPA from semester GPAs weighted by credit hours.', path: '/cgpa-calculator' },
  { id: 'age-calculator', title: 'Age Calculator', description: 'Calculate exact age in years, months and days, with next birthday countdown.', path: '/age-calculator' },
  { id: 'bmi-calculator', title: 'BMI Calculator', description: 'Calculate body mass index in metric or imperial units with healthy weight range.', path: '/bmi-calculator' },
  { id: 'emi-calculator', title: 'EMI / Loan Calculator', description: 'Calculate loan monthly installment, total interest and yearly repayment schedule.', path: '/emi-calculator' },
  { id: 'discount-calculator', title: 'Discount Calculator', description: 'Calculate discount amount, final sale price or discount percent from two prices.', path: '/discount-calculator' },
  { id: 'tip-calculator', title: 'Tip Calculator', description: 'Calculate tip and split the bill equally between people.', path: '/tip-calculator' },
  { id: 'date-difference-calculator', title: 'Date Difference Calculator', description: 'Calculate days, weeks and working days between two dates.', path: '/date-difference-calculator' },
  { id: 'time-calculator', title: 'Time Calculator', description: 'Add and subtract hours, minutes and seconds, or find duration between clock times.', path: '/time-calculator' },
  { id: 'unit-converter', title: 'Unit Converter', description: 'Convert length, weight, temperature, area, volume, speed and data units.', path: '/unit-converter' },
  { id: 'scientific-calculator', title: 'Scientific Calculator', description: 'Scientific calculator with trig, logarithms, powers, roots and factorial.', path: '/scientific-calculator' },
  { id: 'fraction-calculator', title: 'Fraction Calculator', description: 'Add, subtract, multiply, divide and simplify fractions with step-by-step working.', path: '/fraction-calculator' },
  { id: 'average-calculator', title: 'Average Calculator', description: 'Calculate mean, median, mode, sum, minimum and maximum of any number list.', path: '/average-calculator' },
  { id: 'interest-calculator', title: 'Interest Calculator', description: 'Calculate simple and compound interest with a year-by-year breakdown.', path: '/interest-calculator' },
  { id: 'password-generator', title: 'Password Generator', description: 'Generate strong random passwords in your browser; nothing is sent or stored.', path: '/password-generator' },
  { id: 'word-counter', title: 'Word Counter', description: 'Count words, characters, sentences, reading time and keyword density live.', path: '/word-counter' },
  { id: 'text-to-speech', title: 'Text to Speech', description: 'Listen to typed or pasted text read aloud by your browser voices, English and Urdu where available, speed and pitch control.', path: '/text-to-speech', category: 'Utilities', flag: 'TOOL_TTS_ENABLED', clientSide: true, dailyLimit: null },
  { id: 'magic-eraser', title: 'Magic Eraser', description: 'Remove unwanted objects and people from photos with AI: brush the area, only that spot is rebuilt. 3 free photos a day.', path: '/magic-eraser', category: 'AI Tools', flag: 'TOOL_MAGIC_ERASER_ENABLED', clientSide: false, dailyLimit: 3 },
  { id: 'ai-upscaler', title: 'AI Image Upscaler', description: 'Upscale and enhance photos 2x or 4x in your browser with a real Real-ESRGAN model. No upload, no watermark.', path: '/ai-upscaler', category: 'AI Tools', flag: 'TOOL_UPSCALER_ENABLED', clientSide: true, dailyLimit: null },
  { id: 'ai-paraphraser', title: 'AI Paraphraser', description: 'Rewrite text in simple, formal, shorter or fluent style with AI, meaning preserved. 10 free uses a day shared with Grammar Checker.', path: '/ai-paraphraser', category: 'AI Tools', flag: 'TOOL_PARAPHRASER_ENABLED', clientSide: false, dailyLimit: 10 },
  { id: 'grammar-checker', title: 'Grammar Checker', description: 'Fix grammar, spelling and punctuation with AI and see every mistake explained. 10 free uses a day shared with AI Paraphraser.', path: '/grammar-checker', category: 'AI Tools', flag: 'TOOL_GRAMMAR_CHECKER_ENABLED', clientSide: false, dailyLimit: 10 },
  { id: 'audio-to-text', title: 'Audio to Text Converter', description: 'Transcribe audio and video to text in your browser with Whisper AI: English and Urdu, timestamps and SRT download, no upload.', path: '/audio-to-text', category: 'AI Tools', flag: 'TOOL_TRANSCRIBE_ENABLED', clientSide: true, dailyLimit: null },
  { id: 'translate-pdf', title: 'Translate PDF', description: 'Translate a PDF up to 10 pages into Urdu, English, Arabic, Hindi, Spanish and more with AI. 2 free PDFs a day.', path: '/translate-pdf', category: 'AI Tools', flag: 'TOOL_TRANSLATE_PDF_ENABLED', clientSide: false, dailyLimit: 2 }
];

const pathById = new Map(INSTALLED_TOOLS.map(item => [item.id, item.path]));

/** Honest public tool count, derived from the catalog — never hard-code it. */
export const TOOL_COUNT = INSTALLED_TOOLS.length;

export const DEFAULT_TOOLS: ToolEntry[] = INSTALLED_TOOLS.map((tool, index) => ({
  ...tool, enabled: true, featured: index < 8, sortOrder: index, status: 'installed'
}));

const idPattern = /^[a-z][a-z0-9-]{0,62}$/;
const text = (value: unknown, max: number): string =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';

export function validateToolCatalog(raw: unknown): ToolEntry[] | null {
  if (!raw || typeof raw !== 'object' || !('items' in raw) || !Array.isArray(raw.items)) return null;
  const items = raw.items as unknown[];
  if (items.length > 100) return null;
  const seen = new Set<string>();
  const result: ToolEntry[] = [];
  for (const source of items) {
    if (!source || typeof source !== 'object') return null;
    const t = source as Record<string, unknown>;
    const id = text(t.id, 64);
    const title = text(t.title, 100);
    const description = text(t.description, 360);
    const status = t.status;
    if (!idPattern.test(id) || seen.has(id) || !title || !description ||
        typeof t.enabled !== 'boolean' || typeof t.featured !== 'boolean' ||
        typeof t.sortOrder !== 'number' || !Number.isInteger(t.sortOrder) ||
        t.sortOrder < 0 || t.sortOrder > 1000) return null;
    seen.add(id);
    if (status === 'installed') {
      if (pathById.get(id) !== t.path) return null;
    } else if (status === 'draft') {
      if (t.path !== '' || pathById.has(id) || t.enabled !== false) return null;
    } else return null;
    result.push({ id, title, description, status, path: status === 'draft' ? '' : String(t.path),
      enabled: t.enabled, featured: t.featured, sortOrder: t.sortOrder });
  }
  return result.sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title));
}

/**
 * A catalog saved before a tool shipped must not hide that tool: stored
 * entries keep their admin choices (including disabled), and installed
 * tools missing from storage are appended enabled at the end.
 */
export function mergeCatalogWithDefaults(stored: ToolEntry[]): ToolEntry[] {
  const known = new Set(stored.map(item => item.id));
  const maxOrder = stored.reduce((max, item) => Math.max(max, item.sortOrder), -1);
  const missing = DEFAULT_TOOLS
    .filter(tool => !known.has(tool.id))
    .map((tool, index) => ({ ...tool, sortOrder: maxOrder + 1 + index }));
  return [...stored, ...missing]
    .sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title));
}

export function visibleTools(items: ToolEntry[]): ToolEntry[] {
  return items.filter(t => t.status === 'installed' && t.enabled && pathById.get(t.id) === t.path);
}

export function canonicalToolPath(path: string): string {
  if (path === '/visiting-card' || path === '/visiting-card-maker') return '/visiting-card-generator';
  if (path === '/video-compressor') return '/compress-video';
  if (path === '/ai-pdf-summarizer') return '/ai-summarizer';
  return path;
}

export function canVisitTool(items: ToolEntry[], path: string): boolean {
  const canonical = canonicalToolPath(path);
  return visibleTools(items).some(item => item.path === canonical);
}

/** Values are rendered as plain text. No HTML, JS, or arbitrary URLs from Firestore. */
export interface HomeSettings {
  headline: string;
  highlight: string;
  description: string;
  announcement: string;
}

export const DEFAULT_HOME_SETTINGS: HomeSettings = {
  headline: 'Free Online Tools.',
  highlight: 'PDF, QR, Image & Video.',
  description: 'Free online tools to edit and compress PDFs, convert PDF to Word, create QR codes, remove image backgrounds and design cards — fast, secure and private in your browser.',
  announcement: 'Browser-first tools • Server conversion clearly labelled'
};

export function readHomeSettings(raw: unknown): HomeSettings {
  if (!raw || typeof raw !== 'object') return DEFAULT_HOME_SETTINGS;
  const fields = raw as Record<string, unknown>;
  return {
    headline: text(fields.headline, 100) || DEFAULT_HOME_SETTINGS.headline,
    highlight: text(fields.highlight, 100) || DEFAULT_HOME_SETTINGS.highlight,
    description: text(fields.description, 400) || DEFAULT_HOME_SETTINGS.description,
    announcement: text(fields.announcement, 140) || DEFAULT_HOME_SETTINGS.announcement
  };
}
