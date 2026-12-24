import type { CardKind } from './aiCard';

export const ASSISTANT_PATHS = [
  '/ai-card-generator', '/wedding-card-maker', '/birthday-card-maker',
  '/visiting-card-generator', '/edit-pdf', '/compress-pdf', '/pdf-to-word',
  '/word-to-pdf', '/image-to-pdf', '/merge-pdf', '/split-pdf', '/rotate-pdf', '/organize-pdf', '/pdf-to-excel', '/excel-to-pdf', '/sign-pdf', '/ocr-pdf', '/pdf-to-powerpoint', '/powerpoint-to-pdf', '/extract-images-from-pdf', '/watermark-pdf', '/add-page-numbers', '/crop-pdf', '/html-to-pdf', '/repair-pdf', '/compare-pdf', '/redact-pdf', '/pdf-to-jpg', '/protect-pdf', '/unlock-pdf', '/background-remover', '/qr-code-generator'
] as const;
export type AssistantPath = typeof ASSISTANT_PATHS[number];

export interface AssistantAdvice {
  reply: string;
  toolPath?: AssistantPath;
  actionLabel?: string;
  cardKind?: CardKind;
  cardPrompt?: string;
}

const CARD_ROUTES: Record<CardKind, AssistantPath> = {
  visiting: '/ai-card-generator',
  wedding: '/wedding-card-maker',
  birthday: '/birthday-card-maker'
};

export const QUICK_QUESTIONS = [
  'Visiting card kaise banayein?',
  'Wedding card design ideas',
  'Birthday invitation banao',
  'PDF edit aur sign kaise karein?',
  'PDF ko Word mein convert karo',
  'PDF file compress karni hai'
] as const;

const includesAny = (value: string, words: string[]) => words.some(word => value.includes(word));

export function makeCardPrompt(kind: CardKind, details = ''): string {
  const base: Record<CardKind, string> = {
    visiting: 'Create a clean modern blue and white visiting card. Name: [your name]. Title: [your job title]. Company: [company]. Phone: [number]. Email: [email]. Website: [website].',
    wedding: 'Create an elegant floral wedding invitation. Couple: [both names]. Date: [wedding date]. Time: [time]. Venue: [venue]. RSVP: [contact]. Use rose and cream colors.',
    birthday: 'Create a colorful birthday invitation with a playful design. Name: [celebrant]. Age: [age]. Date: [date]. Time: [time]. Venue: [venue]. RSVP: [contact].'
  };
  const cleaned = details.trim().replace(/[\u0000-\u001F\u007F]/g, ' ').slice(0, 480);
  const generic = /^(visiting card|wedding card|birthday card|birthday invitation|wedding invitation|birthday invitation banao|.*kaise banayein\??|.*design ideas)$/i.test(cleaned);
  if (!cleaned || generic) return base[kind];
  // Keep user-supplied details ahead of defaults so local extraction never
  // mistakes placeholder names for actual names in a personalized request.
  const intro: Record<CardKind, string> = {
    visiting: 'Create a clean modern blue and white visiting card.',
    wedding: 'Create an elegant floral wedding invitation in rose and cream colors.',
    birthday: 'Create a colorful playful birthday invitation.'
  };
  return (intro[kind] + '\n' + cleaned + '\nUse only the details supplied above. Leave missing names, dates and contact fields blank for editing.').slice(0, 1400);
}

export function isAssistantPath(value: unknown): value is AssistantPath {
  return typeof value === 'string' && (ASSISTANT_PATHS as readonly string[]).includes(value);
}

export function suggestTool(input: string): AssistantAdvice {
  const raw = input.trim().slice(0, 900);
  const s = raw.toLowerCase().replace(/[’]/g, "'");
  const card = (kind: CardKind, reply: string, actionLabel: string): AssistantAdvice => ({
    reply,
    toolPath: CARD_ROUTES[kind],
    actionLabel,
    cardKind: kind,
    cardPrompt: makeCardPrompt(kind, raw)
  });
  if (!s) return { reply: 'Aap visiting/wedding/birthday card ya PDF tool ke bare mein sawal pooch sakte hain. Neeche se ek suggestion choose karein.' };

  if (includesAny(s, ['wedding', 'shaadi', 'shadi', 'nikah', 'marriage', 'walima', 'mehndi', 'bride', 'groom'])) {
    return card('wedding', 'Wedding card ke liye couple ke names, date, time, venue aur RSVP likhein. Elegant floral/rose theme achhi rahegi. Main aapko editable prompt de raha hoon; details review karke PNG, JPG ya PDF download karein.', 'Wedding card banayein');
  }
  if (includesAny(s, ['birthday', 'bday', 'salgirah', 'janam din', 'janamdin', 'سالگرہ'])) {
    return card('birthday', 'Birthday invitation ke liye name, age, date, time, venue aur RSVP add karein. Colorful balloons/playful style choose kar sakte hain. Template editable hai aur PNG, JPG, PDF export available hai.', 'Birthday card banayein');
  }
  if (includesAny(s, ['visiting', 'business card', 'name card', 'contact card', 'professional card', 'business ka card'])) {
    return card('visiting', 'Professional visiting card ke liye name, job title, business, phone, email aur website likhein. Navy-blue/white minimalist style readable hoti hai. Prompt ready karke editable card maker khol sakte hain.', 'Visiting card banayein');
  }
  const pdf = includesAny(s, ['pdf', 'document', 'file', 'scan', 'signature', 'sign ', 'dastkhat', 'docx', 'word']);
  if (includesAny(s, ['pdf to powerpoint', 'pdf to ppt', 'powerpoint banana', 'slides banana', 'ppt banana'])) {
    return { reply: 'PDF to PowerPoint: PDF select karein, har page ek slide ban jayega jo asal page jaisa dikhega, aur page ka text editable text box mein bhi aayega. Sab browser mein hota hai, file upload nahi hoti. Ek PDF, 25 MB aur 200 pages tak.', toolPath: '/pdf-to-powerpoint', actionLabel: 'PDF to PowerPoint kholein' };
  }
  if (includesAny(s, ['powerpoint to pdf', 'ppt to pdf', 'pptx to pdf', 'slides to pdf'])) {
    return { reply: 'PowerPoint to PDF: .pptx file select karein, har slide ek PDF page ban jayegi text aur pictures ke saath. Animations aur exact design nahi aata, ye saaf reading copy hai. Sab browser mein hota hai. Ek file, 25 MB aur 200 slides tak.', toolPath: '/powerpoint-to-pdf', actionLabel: 'PowerPoint to PDF kholein' };
  }

  if (includesAny(s, ['watermark'])) {
    return { reply: 'Watermark PDF: text ya logo image har page par lagayein, transparency aur angle set karke. Sab browser mein hota hai.', toolPath: '/watermark-pdf', actionLabel: 'Watermark PDF kholein' };
  }
  if (includesAny(s, ['page number', 'page numbers', 'numbering'])) {
    return { reply: 'Add Page Numbers: position, format aur starting number chun kar har page par number lagayein. Sab browser mein hota hai.', toolPath: '/add-page-numbers', actionLabel: 'Page Numbers kholein' };
  }
  if (includesAny(s, ['crop pdf', 'margin trim', 'margins'])) {
    return { reply: 'Crop PDF: har side se margin percentage trim karke pages chotay karein. Sab browser mein hota hai.', toolPath: '/crop-pdf', actionLabel: 'Crop PDF kholein' };
  }
  if (includesAny(s, ['html to pdf', 'html se pdf'])) {
    return { reply: 'HTML to PDF: HTML code ya text paste karein, saaf A4 PDF download hogi. Sab browser mein hota hai.', toolPath: '/html-to-pdf', actionLabel: 'HTML to PDF kholein' };
  }
  if (includesAny(s, ['repair pdf', 'damaged pdf', 'corrupt pdf', 'pdf kharab', 'pdf nahi khul'])) {
    return { reply: 'Repair PDF: kharab PDF ke readable pages saaf nayi file mein rebuild ho jayen ge. Sab browser mein hota hai.', toolPath: '/repair-pdf', actionLabel: 'Repair PDF kholein' };
  }
  if (includesAny(s, ['compare pdf', 'difference', 'farq'])) {
    return { reply: 'Compare PDF: do PDFs select karein, changed pages aur added/removed words nazar aayen ge. Sab browser mein hota hai.', toolPath: '/compare-pdf', actionLabel: 'Compare PDF kholein' };
  }
  if (includesAny(s, ['redact', 'black out', 'hide text', 'chhupana', 'chupana'])) {
    return { reply: 'Redact PDF: sensitive hisay par black box banayein, hidden text asal mein remove ho jata hai. Sab browser mein hota hai.', toolPath: '/redact-pdf', actionLabel: 'Redact PDF kholein' };
  }
  if (includesAny(s, ['extract images', 'images nikaal', 'images nikal', 'pdf se tasveer', 'pdf se image', 'images from pdf'])) {
    return { reply: 'Extract Images from PDF: PDF select karein, andar ki saari embedded images asal resolution mein PNG ban kar download hongi, ek ek ya ZIP mein. Sab browser mein hota hai. Ek PDF, 25 MB aur 200 pages tak.', toolPath: '/extract-images-from-pdf', actionLabel: 'Extract Images kholein' };
  }
  if (includesAny(s, ['ocr', 'scanned pdf', 'scan pdf', 'scanned document', 'pdf to text', 'text nikaal', 'text nikal', 'searchable pdf', 'searchable banana'])) {
    return { reply: 'OCR PDF: scanned PDF select karein, language choose karein (English, Urdu ya dono) aur Run OCR dabayein. Searchable PDF aur text file dono download hongay. Sab browser mein hota hai, file upload nahi hoti. Saaf, seedha scan sab se achha parha jata hai; handwriting nahi parhi jati. Ek PDF, 25 MB aur 20 pages tak.', toolPath: '/ocr-pdf', actionLabel: 'OCR PDF kholein' };
  }
  if (pdf && includesAny(s, ['word to pdf', 'word ko pdf', 'word se pdf', 'docx to pdf', 'docx ko pdf'])) {
    return { reply: 'Word to PDF: DOCX upload karein aur browser mein PDF download karein — headings, colour, tables, images, lists, header/footer aur Urdu text preserve hota hai. Exact Word fonts aur floating shapes farq ho sakte hain, PDF check kar lein.', toolPath: '/word-to-pdf', actionLabel: 'Word to PDF kholein' };
  }
  if (pdf && includesAny(s, ['pdf to word', 'pdf ko word', 'pdf se word', 'pdf into word', 'pdf to docx', 'pdf edit in word', 'word mein'])) {
    return { reply: 'PDF to Word: Text-based PDF upload karein aur editable DOCX download karein. Scanned/photo PDF ho to pehle OCR PDF tool se searchable banayein; tables aur complex layouts badal sakte hain. Adobe cloud mode alag se activate karna hota hai.', toolPath: '/pdf-to-word', actionLabel: 'PDF to Word kholein' };
  }
  if (pdf && includesAny(s, ['merge', 'combine', 'join pdf', 'pdf jod', 'pdf jorna', 'aik pdf', 'ek pdf banana', 'one pdf'])) {
    return { reply: 'Merge PDF: do ya zyada PDF files select karein, order drag karke set karein, aur ek combined PDF download karein. Sab browser mein hota hai, files upload nahi hotin. Password wali PDF pehle unlock karni hogi.', toolPath: '/merge-pdf', actionLabel: 'Merge PDF kholein' };
  }
  if (pdf && includesAny(s, ['split', 'extract page', 'pages nikaal', 'page nikaal', 'alag karo', 'separate page'])) {
    return { reply: 'Split PDF: ek PDF select karein, pages extract karein (masalan 1-3, 5), har page alag PDF banayein, ya ranges mein kaatein — zyada files ZIP mein milti hain. Sab browser mein hota hai, file upload nahi hoti. Password wali PDF pehle unlock karni hogi.', toolPath: '/split-pdf', actionLabel: 'Split PDF kholein' };
  }
  if (pdf && !includesAny(s, ['edit']) && includesAny(s, ['sign', 'signature', 'dastakhat', 'sign karo', 'sign karna'])) {
    return { reply: 'Sign PDF: PDF select karein, signature draw karein, type karein ya image upload karein, page preview par sahi jagah drag karke signed PDF download karein. Sab browser mein hota hai, document aur signature upload nahi hotay. Ye visible signature hai, certified digital signature nahi.', toolPath: '/sign-pdf', actionLabel: 'Sign PDF kholein' };
  }
  if (pdf && includesAny(s, ['unlock', 'remove password', 'password remove', 'password hatao', 'password khatam'])) {
    return { reply: 'Unlock PDF: apni PDF select karein aur sahi password likhein, password hat jayega. Ye sirf sahi password se kaam karta hai — unknown password crack ya bypass nahi hota. Sab browser mein hota hai.', toolPath: '/unlock-pdf', actionLabel: 'Unlock PDF kholein' };
  }
  if (pdf && includesAny(s, ['protect', 'add password', 'password lagao', 'password set', 'encrypt', 'lock pdf'])) {
    return { reply: 'Protect PDF: PDF select karein, password likhein aur AES-256 encryption ke saath protected PDF download karein. Password yaad rakhein — bhool gaye to file nahi khulegi. Sab browser mein hota hai.', toolPath: '/protect-pdf', actionLabel: 'Protect PDF kholein' };
  }
  if (includesAny(s, ['excel', 'xlsx', 'spreadsheet', 'csv']) && includesAny(s, ['to pdf', 'pdf banana', 'pdf banao', 'pdf mein', 'pdf ma', 'convert to pdf', 'excel to pdf'])) {
    return { reply: 'Excel to PDF: apni .xlsx ya .csv file select karein, har sheet saaf PDF table ban jayegi, wide table khud landscape ho jayegi. Sab browser mein hota hai, file upload nahi hoti. Formula ka last calculated value aayega, chart nahi bane ga.', toolPath: '/excel-to-pdf', actionLabel: 'Excel to PDF kholein' };
  }
  if (pdf && includesAny(s, ['excel', 'xlsx', 'spreadsheet', 'csv', 'table to excel'])) {
    return { reply: 'PDF to Excel: PDF select karein, table rows/columns mein badal kar Excel (.xlsx) ya CSV download karein, har page ki alag sheet. Sab browser mein hota hai, file upload nahi hoti. Scanned PDF ho to pehle OCR PDF tool istemal karein.', toolPath: '/pdf-to-excel', actionLabel: 'PDF to Excel kholein' };
  }
  if (pdf && includesAny(s, ['organize', 'reorder', 'page order', 'pages ki tarteeb', 'tarteeb badal', 'delete page', 'page delete', 'pages delete', 'remove page'])) {
    return { reply: 'Organize PDF: PDF select karein, har page ki preview dekhein, pages drag karke tarteeb badlein, extra pages delete karein, sideways page rotate karein aur organized PDF download karein. Sab browser mein hota hai, file upload nahi hoti. Password wali PDF pehle unlock karni hogi.', toolPath: '/organize-pdf', actionLabel: 'Organize PDF kholein' };
  }
  if (pdf && includesAny(s, ['rotate', 'sideways', 'upside down', 'ulta', 'terha', 'ghumao', 'seedha karo'])) {
    return { reply: 'Rotate PDF: PDF select karein, 90, 180 ya 270 degree choose karein, saaray pages ya sirf selected pages ghumayein aur fixed PDF download karein. Sab browser mein hota hai, file upload nahi hoti. Password wali PDF pehle unlock karni hogi.', toolPath: '/rotate-pdf', actionLabel: 'Rotate PDF kholein' };
  }
  if (pdf && includesAny(s, ['compress', 'reduce', 'small', 'smaller', 'chota', 'chhota', 'size', 'mb', 'kb', 'kam karo', 'ghata'])) {
    return { reply: 'PDF Compressor upload ke baad actual before/after file size dikhata hai. Har PDF chhoti nahi hoti, khaas kar pehle se optimized files. Download se pehle readability aur file size check karein.', toolPath: '/compress-pdf', actionLabel: 'PDF Compressor kholein' };
  }
  if (pdf && includesAny(s, ['jpg', 'jpeg', 'png', 'pdf to image', 'page ki tasveer', 'photo banana'])) {
    return { reply: 'PDF to JPG: PDF select karein, JPG ya PNG aur DPI choose karein, har page ki image download karein ya saari ZIP mein lein. Sab browser mein hota hai, file upload nahi hoti.', toolPath: '/pdf-to-jpg', actionLabel: 'PDF to JPG kholein' };
  }
  if (pdf && includesAny(s, ['edit', 'signature', 'sign', 'dastkhat', 'text add', 'write', 'likh', 'rotate', 'reorder', 'page number', 'watermark', 'fill'])) {
    return { reply: 'PDF Editor mein file upload karke text, signature, watermark aur page changes add kar sakte hain. Preview karein, phir edited PDF download karein. Yeh browser mein hota hai; agent aapki file khud read nahi karta.', toolPath: '/edit-pdf', actionLabel: 'PDF Editor kholein' };
  }
  if (includesAny(s, ['image to pdf', 'photo to pdf', 'jpg to pdf', 'png to pdf', 'image ko pdf', 'photo ko pdf', 'tasveer ko pdf'])) {
    return { reply: 'Image to PDF tool mein JPG, PNG ya WebP photos select karein, order aur page layout choose karein, phir ek PDF download karein.', toolPath: '/image-to-pdf', actionLabel: 'Image to PDF kholein' };
  }
  if (includesAny(s, ['background', 'bg remove', 'cutout', 'transparent image', 'photo ka background'])) {
    return { reply: 'Background Remover se image ka background hata kar transparent PNG export karein. Processing aapke browser/device par hoti hai aur device speed par depend karti hai.', toolPath: '/background-remover', actionLabel: 'Background Remover kholein' };
  }
  if (includesAny(s, ['qr code', 'qr generator', 'wifi qr', 'wi-fi qr'])) {
    return { reply: 'QR Generator mein URL, text, Wi-Fi ya contact details enter karein. QR code browser mein banta hai; PNG ya SVG download kar sakte hain.', toolPath: '/qr-code-generator', actionLabel: 'QR Generator kholein' };
  }
  if (pdf) {
    return { reply: 'PDF ke liye aap edit/sign, compress, PDF-to-Word, Word-to-PDF ya images-to-PDF use kar sakte hain. Bata dein aapko file ke saath kya karna hai. Agent files ko khud upload ya edit nahi karta.', toolPath: '/edit-pdf', actionLabel: 'PDF tools dekhein' };
  }
  if (includesAny(s, ['card', 'invitation', 'design', 'poster'])) {
    return { reply: 'ToolsCresta par visiting, wedding aur birthday cards ke editable templates hain. Aap kis type ka card banana chahte hain? Name, date, venue aur color preferences bata dein.', toolPath: '/ai-card-generator', actionLabel: 'Card Maker kholein' };
  }
  return {
    reply: 'Main ToolsCresta ke card aur PDF tools ke liye guide hoon. Misal: “wedding card banana hai”, “PDF ko Word mein badalna hai” ya “PDF par sign karna hai”. Main relevant tool aur steps suggest karunga. Local guide ke liye API key ki zaroorat nahi.',
    toolPath: '/ai-card-generator',
    actionLabel: 'Card tools dekhein'
  };
}
