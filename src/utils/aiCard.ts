import { PDFDocument } from 'pdf-lib';

export type CardKind = 'visiting' | 'wedding' | 'birthday';
export type CardStyle = 'modern' | 'classic' | 'floral' | 'playful' | 'arch' | 'botanical' | 'confetti' | 'geometric' | 'minimal' | 'luxe';
export type CardFont = 'sans' | 'serif' | 'display' | 'rounded' | 'mono';
export const CARD_STYLES: CardStyle[] = ['modern','classic','floral','playful','arch','botanical','confetti','geometric','minimal','luxe'];
export const CARD_FONTS: CardFont[] = ['sans','serif','display','rounded','mono'];

export interface CardDraft {
  kind: CardKind;
  headline: string;
  subheading: string;
  organization: string;
  message: string;
  date: string;
  time: string;
  venue: string;
  contact: string;
  email: string;
  website: string;
  rsvp: string;
  age: string;
  designId: string;
  primary: string;
  accent: string;
  background: string;
  style: CardStyle;
  font: CardFont;
  imageData: string;
  // Independently generated artwork behind editable text. Not the logo/photo.
  backgroundImageData: string;
}

/**
 * Placeholder guidance for the prompt box. Deliberately contains no sample
 * names, dates or phone numbers: the prompt starts empty and every detail
 * on the card is written by the user themselves.
 */
export const PROMPT_PLACEHOLDERS: Record<CardKind, string> = {
  visiting: 'Describe your visiting card in your own words — your name, title, company, phone and the colours or style you like…',
  wedding: 'Describe your wedding invitation in your own words — both names, date, time, venue and the colours or style you like…',
  birthday: 'Describe your birthday invitation in your own words — the name, age, date, time, venue and the colours or style you like…'
};

export const PALETTES = [
  { label: 'Royal Navy', primary: '#11264B', accent: '#D4AE69', background: '#F8F5EF' },
  { label: 'Rose Garden', primary: '#6C284A', accent: '#C78C96', background: '#FFF5F7' },
  { label: 'Modern Blue', primary: '#123D78', accent: '#3A94EA', background: '#EFF7FF' },
  { label: 'Forest Green', primary: '#204D3C', accent: '#A4BE92', background: '#F1F7EF' },
  { label: 'Birthday Pop', primary: '#4A2688', accent: '#FB7B67', background: '#FFF8EF' },
  { label: 'Charcoal Gold', primary: '#1F2937', accent: '#C9A227', background: '#FAFAF9' },
  { label: 'Blush Ivory', primary: '#7A3B4F', accent: '#E3B7A0', background: '#FFFBF5' },
  { label: 'Teal Fresh', primary: '#0F4C4C', accent: '#2BA8A2', background: '#EFFAF8' },
  { label: 'Terracotta', primary: '#7C2D12', accent: '#E07856', background: '#FFF7ED' },
  { label: 'Lavender', primary: '#4C1D95', accent: '#A78BFA', background: '#F5F3FF' },
  { label: 'Sage Cream', primary: '#3F6212', accent: '#A3B18A', background: '#F7FEE7' },
  { label: 'Coral Party', primary: '#9D2C4A', accent: '#FF8FA3', background: '#FFF1F2' },
  { label: 'Midnight Silver', primary: '#1E293B', accent: '#94A3B8', background: '#F8FAFC' },
  { label: 'Burgundy Rose', primary: '#5B1F2E', accent: '#C08497', background: '#FBF3F4' },
  { label: 'Ocean Blue', primary: '#0C3B5D', accent: '#38B2C4', background: '#EFF8FB' },
  { label: 'Sunny Citrus', primary: '#8A4B00', accent: '#F2B705', background: '#FFF9E8' },
  { label: 'Emerald Garden', primary: '#14532D', accent: '#C9A227', background: '#F3F8F1' },
  { label: 'Peach Blush', primary: '#7C3F2C', accent: '#F2A65A', background: '#FFF6EE' }
] as const;

export interface CardDesign {
  id: string;
  label: string;
  primary: string;
  accent: string;
  background: string;
  style: CardStyle;
  font: CardFont;
}

const design = (kind: CardKind, n: number, label: string, palette: number, style: CardStyle, font: CardFont): CardDesign => ({
  id: kind + '-' + n, label,
  primary: PALETTES[palette].primary, accent: PALETTES[palette].accent, background: PALETTES[palette].background,
  style, font
});

/** Eighteen ready designs per card type, drawn in code on canvas — no stock art. */
export const CARD_DESIGNS: Record<CardKind, CardDesign[]> = {
  visiting: [
    design('visiting', 1, 'Modern Blue', 2, 'modern', 'sans'),
    design('visiting', 2, 'Royal Navy', 0, 'classic', 'serif'),
    design('visiting', 3, 'Charcoal Gold', 5, 'luxe', 'display'),
    design('visiting', 4, 'Forest Studio', 3, 'botanical', 'sans'),
    design('visiting', 5, 'Teal Fresh', 7, 'geometric', 'sans'),
    design('visiting', 6, 'Minimal Ink', 5, 'minimal', 'mono'),
    design('visiting', 7, 'Rose Brand', 1, 'arch', 'serif'),
    design('visiting', 8, 'Terracotta Craft', 8, 'geometric', 'rounded'),
    design('visiting', 9, 'Lavender Tech', 9, 'modern', 'sans'),
    design('visiting', 10, 'Sage Natural', 10, 'botanical', 'serif'),
    design('visiting', 11, 'Coral Creative', 11, 'confetti', 'rounded'),
    design('visiting', 12, 'Ivory Classic', 6, 'classic', 'display'),
    design('visiting', 13, 'Midnight Silver', 12, 'minimal', 'sans'),
    design('visiting', 14, 'Burgundy Studio', 13, 'arch', 'serif'),
    design('visiting', 15, 'Ocean Corporate', 14, 'geometric', 'sans'),
    design('visiting', 16, 'Citrus Creative', 15, 'confetti', 'rounded'),
    design('visiting', 17, 'Emerald Premium', 16, 'luxe', 'display'),
    design('visiting', 18, 'Peach Boutique', 17, 'floral', 'serif')
  ],
  wedding: [
    design('wedding', 1, 'Rose Garden', 1, 'floral', 'serif'),
    design('wedding', 2, 'Royal Navy Gold', 0, 'luxe', 'display'),
    design('wedding', 3, 'Blush Ivory', 6, 'arch', 'serif'),
    design('wedding', 4, 'Sage Botanical', 10, 'botanical', 'serif'),
    design('wedding', 5, 'Charcoal Luxe', 5, 'luxe', 'serif'),
    design('wedding', 6, 'Lavender Dream', 9, 'floral', 'display'),
    design('wedding', 7, 'Forest Vows', 3, 'botanical', 'display'),
    design('wedding', 8, 'Modern Minimal', 2, 'minimal', 'sans'),
    design('wedding', 9, 'Terracotta Sunset', 8, 'arch', 'serif'),
    design('wedding', 10, 'Teal Elegance', 7, 'geometric', 'serif'),
    design('wedding', 11, 'Coral Romance', 11, 'floral', 'rounded'),
    design('wedding', 12, 'Classic Ivory', 6, 'classic', 'display'),
    design('wedding', 13, 'Midnight Silver', 12, 'luxe', 'serif'),
    design('wedding', 14, 'Burgundy Rose', 13, 'floral', 'display'),
    design('wedding', 15, 'Ocean Vows', 14, 'arch', 'serif'),
    design('wedding', 16, 'Golden Hour', 15, 'botanical', 'serif'),
    design('wedding', 17, 'Emerald Garden', 16, 'botanical', 'display'),
    design('wedding', 18, 'Peach Blush', 17, 'floral', 'rounded')
  ],
  birthday: [
    design('birthday', 1, 'Birthday Pop', 4, 'playful', 'rounded'),
    design('birthday', 2, 'Coral Party', 11, 'confetti', 'rounded'),
    design('birthday', 3, 'Lavender Fun', 9, 'confetti', 'display'),
    design('birthday', 4, 'Teal Splash', 7, 'playful', 'sans'),
    design('birthday', 5, 'Sunny Terracotta', 8, 'geometric', 'rounded'),
    design('birthday', 6, 'Rose Celebration', 1, 'floral', 'serif'),
    design('birthday', 7, 'Modern Blue Bash', 2, 'geometric', 'display'),
    design('birthday', 8, 'Forest Adventure', 3, 'botanical', 'rounded'),
    design('birthday', 9, 'Gold Milestone', 5, 'luxe', 'display'),
    design('birthday', 10, 'Sage Garden Party', 10, 'botanical', 'serif'),
    design('birthday', 11, 'Blush Sweet', 6, 'arch', 'rounded'),
    design('birthday', 12, 'Navy Classic', 0, 'classic', 'serif'),
    design('birthday', 13, 'Silver Star', 12, 'confetti', 'display'),
    design('birthday', 14, 'Berry Bash', 13, 'playful', 'rounded'),
    design('birthday', 15, 'Ocean Party', 14, 'confetti', 'sans'),
    design('birthday', 16, 'Sunny Citrus', 15, 'playful', 'rounded'),
    design('birthday', 17, 'Garden Picnic', 16, 'botanical', 'rounded'),
    design('birthday', 18, 'Peach Sweet', 17, 'arch', 'rounded')
  ]
};

export function applyCardDesign(current: CardDraft, designId: string): CardDraft {
  const found = CARD_DESIGNS[current.kind].find(d => d.id === designId);
  if (!found) return current;
  return { ...current, designId: found.id, primary: found.primary, accent: found.accent, background: found.background, style: found.style, font: found.font };
}

export interface PromptChip { label: string; text: string; designId: string; }

/**
 * Style-only prompt suggestions. They add design direction words to the
 * prompt and apply a matching ready design — they never add sample names,
 * dates, venues or contact details.
 */
export const PROMPT_CHIPS: Record<CardKind, PromptChip[]> = {
  visiting: [
    { label: 'Minimal corporate', text: 'minimal corporate style, clean layout, lots of white space', designId: 'visiting-13' },
    { label: 'Elegant gold', text: 'elegant gold accents, luxury serif typography', designId: 'visiting-3' },
    { label: 'Modern blue', text: 'modern blue geometric shapes, bold sans-serif type', designId: 'visiting-1' },
    { label: 'Botanical natural', text: 'botanical leaves, natural green tones, calm and organic', designId: 'visiting-10' },
    { label: 'Creative colorful', text: 'creative colorful confetti, playful rounded type', designId: 'visiting-11' },
    { label: 'Classic serif', text: 'classic timeless layout, refined serif typography', designId: 'visiting-2' }
  ],
  wedding: [
    { label: 'Elegant gold floral', text: 'elegant gold floral frame, romantic serif typography', designId: 'wedding-2' },
    { label: 'Blush arch', text: 'soft blush arch shape, delicate and romantic', designId: 'wedding-3' },
    { label: 'Emerald garden', text: 'emerald green botanical garden theme with gold details', designId: 'wedding-17' },
    { label: 'Minimal ivory', text: 'minimal ivory design, clean lines, modern typography', designId: 'wedding-8' },
    { label: 'Burgundy rose', text: 'deep burgundy roses, rich and luxurious', designId: 'wedding-14' },
    { label: 'Lavender dream', text: 'lavender dreamy florals, soft pastel tones', designId: 'wedding-6' }
  ],
  birthday: [
    { label: 'Confetti pop', text: 'colorful confetti party style, bold playful type', designId: 'birthday-2' },
    { label: 'Balloon playful', text: 'playful balloons, bright and cheerful', designId: 'birthday-1' },
    { label: 'Elegant gold', text: 'elegant gold milestone style, refined typography', designId: 'birthday-9' },
    { label: 'Ocean party', text: 'ocean blue party theme, fresh and fun', designId: 'birthday-15' },
    { label: 'Sunny citrus', text: 'sunny citrus colours, warm and happy', designId: 'birthday-16' },
    { label: 'Garden picnic', text: 'garden picnic botanical style, soft green tones', designId: 'birthday-17' }
  ]
};

export interface CardMood { id: string; label: string; style: CardStyle; font: CardFont; palette: number; words: string; }

/** One-tap mood presets: layout motif + font + palette together. */
export const CARD_MOODS: CardMood[] = [
  { id: 'elegant', label: 'Elegant', style: 'luxe', font: 'display', palette: 0, words: 'elegant luxury gold' },
  { id: 'romantic', label: 'Romantic', style: 'floral', font: 'serif', palette: 1, words: 'romantic floral blush' },
  { id: 'modern', label: 'Modern', style: 'geometric', font: 'sans', palette: 14, words: 'modern geometric clean' },
  { id: 'minimal', label: 'Minimal', style: 'minimal', font: 'sans', palette: 12, words: 'minimal clean white space' },
  { id: 'playful', label: 'Playful', style: 'confetti', font: 'rounded', palette: 4, words: 'playful colorful confetti' },
  { id: 'natural', label: 'Natural', style: 'botanical', font: 'serif', palette: 16, words: 'botanical natural green' }
];

export function applyCardMood(current: CardDraft, moodId: string): CardDraft {
  const mood = CARD_MOODS.find(m => m.id === moodId);
  if (!mood) return current;
  const palette = PALETTES[mood.palette];
  return { ...current, style: mood.style, font: mood.font, primary: palette.primary, accent: palette.accent, background: palette.background };
}

/** Style direction sent with AI requests so on-screen controls affect AI too. */
export function styleDirection(draft: CardDraft): string {
  const palette = PALETTES.find(p => p.primary === draft.primary && p.accent === draft.accent);
  return 'Design direction: ' + draft.style + ' layout, ' + draft.font + ' typography'
    + (palette ? ', ' + palette.label.toLowerCase() + ' colour palette' : '')
    + '. Do not invent any names, dates or contact details that are not in the prompt.';
}

const clean = (text: unknown, max = 130): string =>
  typeof text === 'string' ? text.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, max) : '';

const HEX = /^#[0-9A-Fa-f]{6}$/;
const color = (value: unknown, fallback: string) => typeof value === 'string' && HEX.test(value) ? value : fallback;

export function blankCard(kind: CardKind): CardDraft {
  const palette = kind === 'wedding' ? PALETTES[1] : kind === 'birthday' ? PALETTES[4] : PALETTES[2];
  return {
    kind, headline: '', subheading: '', organization: '', message: '', date: '', time: '',
    venue: '', contact: '', email: '', website: '', rsvp: '', age: '', designId: CARD_DESIGNS[kind][0].id,
    primary: palette.primary, accent: palette.accent, background: palette.background,
    style: kind === 'wedding' ? 'floral' : kind === 'birthday' ? 'playful' : 'modern',
    font: kind === 'wedding' ? 'serif' : 'sans', imageData: '', backgroundImageData: ''
  };
}

export function sanitizeCardDraft(payload: unknown, kind: CardKind): CardDraft {
  const data = payload && typeof payload === 'object' && !Array.isArray(payload) ? payload as Record<string, unknown> : {};
  const base = blankCard(kind);
  return {
    ...base,
    headline: clean(data.headline, 90), subheading: clean(data.subheading, 110),
    organization: clean(data.organization, 90), message: clean(data.message, 180),
    date: clean(data.date, 60), time: clean(data.time, 60), venue: clean(data.venue, 120),
    contact: clean(data.contact, 90), email: clean(data.email, 110), website: clean(data.website, 100),
    rsvp: clean(data.rsvp, 110), age: clean(data.age, 12).replace(/[^0-9]/g, '').slice(0, 3),
    designId: CARD_DESIGNS[kind].some(d => d.id === data.designId) ? String(data.designId) : base.designId,
    primary: color(data.primary, base.primary), accent: color(data.accent, base.accent),
    background: color(data.background, base.background),
    style: (CARD_STYLES as string[]).includes(String(data.style)) ? data.style as CardStyle : base.style,
    font: (CARD_FONTS as string[]).includes(String(data.font)) ? data.font as CardFont : base.font,
    imageData: '', backgroundImageData: ''
  };
}

function capture(prompt: string, names: string[]): string {
  for (const name of names) {
    const regex = new RegExp('(?:^|[\\n.;])\\s*' + name + '\\s*[:=]\\s*([^\\n;]+)', 'i');
    const match = prompt.match(regex);
    if (match) {
      const raw = match[1].split(/\.\s*(?=(?:name|full name|title|job|designation|role|company|business|organization|phone|mobile|whatsapp|contact|email|website|web|date|time|venue|location|address|rsvp|message|tagline|details|subtitle|heading)\s*[:=])/i)[0];
      return clean(raw, 110).replace(/\.$/, '');
    }
  }
  return '';
}

/** Deterministic local template helper, explicitly NOT Gemini or AI. */
export function draftFromPrompt(kind: CardKind, promptInput: string): CardDraft {
  const prompt = promptInput.slice(0, 2000);
  const base = blankCard(kind);
  const lower = prompt.toLowerCase();
  const palette = /burgundy|wine|maroon/.test(lower) ? PALETTES[13]
    : /emerald/.test(lower) ? PALETTES[16]
    : /ocean|sea|aqua/.test(lower) ? PALETTES[14]
    : /citrus|sunny|yellow|lemon/.test(lower) ? PALETTES[15]
    : /peach/.test(lower) ? PALETTES[17]
    : /silver|midnight|charcoal/.test(lower) ? PALETTES[12]
    : /lavender|purple|violet/.test(lower) ? PALETTES[9]
    : /terracotta|rust|sunset/.test(lower) ? PALETTES[8]
    : /teal|turquoise/.test(lower) ? PALETTES[7]
    : /sage/.test(lower) ? PALETTES[10]
    : /coral/.test(lower) ? PALETTES[11]
    : /blush|ivory|cream/.test(lower) ? PALETTES[6]
    : /gold|royal|luxury|black|navy/.test(lower) ? PALETTES[0]
    : /pink|rose|floral/.test(lower) ? PALETTES[1]
    : /green|nature|forest|botanical|garden/.test(lower) ? PALETTES[3]
    : /colorful|party|balloon|rainbow|fun|confetti/.test(lower) ? PALETTES[4]
    : PALETTES[2];
  const style: CardStyle = /confetti/.test(lower) ? 'confetti'
    : /botanical|leaves|garden|nature/.test(lower) ? 'botanical'
    : /arch/.test(lower) ? 'arch'
    : /minimal|clean|white space/.test(lower) ? 'minimal'
    : /geometric|corporate/.test(lower) ? 'geometric'
    : /luxe|luxury|gold frame/.test(lower) ? 'luxe'
    : /floral|flower|rose/.test(lower) ? 'floral'
    : /classic|elegant|royal|timeless/.test(lower) ? 'classic'
    : /balloon|cartoon|colorful|party|playful/.test(lower) ? 'playful'
    : base.style;
  const font: CardFont = /rounded/.test(lower) ? 'rounded'
    : /mono|typewriter/.test(lower) ? 'mono'
    : /display|playfair/.test(lower) ? 'display'
    : /serif|classic|royal|elegant|romantic/.test(lower) ? 'serif'
    : /sans|modern|minimal|corporate/.test(lower) ? 'sans'
    : base.font;
  const matchedDesign = CARD_DESIGNS[kind].find(d => d.primary === palette.primary && d.accent === palette.accent && d.style === style)
    || CARD_DESIGNS[kind].find(d => d.primary === palette.primary && d.accent === palette.accent);
  const matchedNames = kind === 'wedding' ? prompt.match(/(?:for|of)\s+([\p{L} .'-]{2,40}?)\s+(?:and|&)\s+([\p{L} .'-]{2,40}?)(?=[.,\n]| on\b| at\b| date\b|$)/iu)
    : kind === 'birthday' ? prompt.match(/(?:for|of)\s+([\p{L} .'-]{2,50}?)(?:['’]s)?\s+\d*(?:st|nd|rd|th)?\s*birthday/iu)
    : null;
  const headline = capture(prompt, kind === 'visiting' ? ['name', 'full name'] : kind === 'wedding' ? ['couple', 'names', 'bride and groom'] : ['name', 'birthday person', 'celebrant'])
    || (matchedNames ? kind === 'wedding' ? clean(matchedNames[1] + ' & ' + matchedNames[2]) : clean(matchedNames[1]) : '');
  const email = capture(prompt, ['email']) || (prompt.match(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/)?.[0] || '');
  const phone = capture(prompt, ['phone', 'mobile', 'whatsapp', 'contact']);
  const website = capture(prompt, ['website', 'web']);
  const eventDate = capture(prompt, ['date']);
  const eventTime = capture(prompt, ['time']);
  const eventVenue = capture(prompt, ['venue', 'location', 'address']);
  const rsvp = capture(prompt, ['rsvp']);
  const title = capture(prompt, ['title', 'job', 'designation', 'role']);
  const ageMatch = kind === 'birthday'
    ? prompt.match(/(?:age\s*[:=]\s*|turning\s+)(\d{1,3})/i) || prompt.match(/(\d{1,3})(?:st|nd|rd|th)\s+birthday/i)
    : null;
  return {
    ...base,
    headline,
    subheading: title || capture(prompt, ['subtitle', 'heading']),
    organization: capture(prompt, ['company', 'business', 'organization']),
    message: capture(prompt, ['message', 'tagline', 'details']),
    date: eventDate, time: eventTime, venue: eventVenue,
    contact: phone, email, website, rsvp, age: ageMatch ? ageMatch[1] : '',
    designId: matchedDesign ? matchedDesign.id : base.designId,
    primary: palette.primary, accent: palette.accent, background: palette.background,
    style, font
  };
}


const CONTENT_FIELDS = ['headline','subheading','organization','message','date','time','venue','contact','email','website','rsvp','age'] as const;

/**
 * Merge a template/AI-suggested draft into the user's draft without ever
 * overwriting details the user typed. Only empty fields are filled, uploaded
 * images are always kept, and the suggested design (colors/style/font) is
 * applied only when the card has no user content yet.
 */
export function mergeCardDraft(current: CardDraft, suggested: CardDraft, options: { preserveDesign?: boolean } = {}): { draft: CardDraft; keptUserContent: boolean } {
  const keptUserContent = CONTENT_FIELDS.some(field => current[field].trim().length > 0);
  const draft: CardDraft = { ...current };
  for (const field of CONTENT_FIELDS) {
    if (!current[field].trim() && suggested[field].trim()) draft[field] = suggested[field];
  }
  if (!keptUserContent && !options.preserveDesign) {
    draft.primary = suggested.primary;
    draft.accent = suggested.accent;
    draft.background = suggested.background;
    draft.style = suggested.style;
    draft.font = suggested.font;
    draft.designId = suggested.designId;
  }
  return { draft, keptUserContent };
}

export type CardExportSize = 'standard' | 'whatsapp';
export function cardSize(kind: CardKind, size: CardExportSize = 'standard'): { width: number; height: number; pdfWidth: number; pdfHeight: number } {
  if (kind !== 'visiting' && size === 'whatsapp') {
    return { width: 1080, height: 1920, pdfWidth: 324, pdfHeight: 576 };
  }
  return kind === 'visiting'
    ? { width: 1050, height: 600, pdfWidth: 252, pdfHeight: 144 }
    : { width: 1200, height: 1680, pdfWidth: 360, pdfHeight: 504 };
}

function lineWrap(ctx: CanvasRenderingContext2D, text: string, width: number, maxLines = 3): string[] {
  const lines: string[] = [];
  let current = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = current ? current + ' ' + word : word;
    if (current && ctx.measureText(next).width > width) { lines.push(current); current = word; }
    else current = next;
    if (lines.length >= maxLines) break;
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}
function multiline(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, lineHeight: number, maxLines = 2) {
  if (!text) return;
  for (const line of lineWrap(ctx, text, width, maxLines)) {
    ctx.fillText(line, x, y);
    y += lineHeight;
  }
}
function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rotation: number) {
  ctx.beginPath(); ctx.ellipse(x, y, w, h, rotation, 0, Math.PI * 2); ctx.fill();
}
function fitFont(ctx: CanvasRenderingContext2D, text: string, weight: string, startSize: number, family: string, maxWidth: number, minSize = 30): number {
  let size = startSize;
  ctx.font = weight + ' ' + size + 'px ' + family;
  while (size > minSize && ctx.measureText(text).width > maxWidth) {
    size -= 4;
    ctx.font = weight + ' ' + size + 'px ' + family;
  }
  return size;
}
function wrappedLines(ctx: CanvasRenderingContext2D, text: string, width: number, maxLines: number): string[] {
  return lineWrap(ctx, text, width, maxLines);
}
export function drawCardCanvas(canvas: HTMLCanvasElement, draft: CardDraft, image: HTMLImageElement | null = null, backgroundImage: HTMLImageElement | null = null, size: CardExportSize = 'standard') {
  const dims = cardSize(draft.kind, size);
  const base = cardSize(draft.kind);
  canvas.width = dims.width; canvas.height = dims.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas rendering not supported by this browser.');
  // Draw in the standard coordinate space, scaled to the export size
  // (e.g. WhatsApp 1080x1920), so layout and text stay identical.
  ctx.scale(dims.width / base.width, dims.height / base.height);
  const { width: w, height: h } = base;
  const primary = color(draft.primary, '#123D78');
  const accent = color(draft.accent, '#3A94EA');
  const bg = color(draft.background, '#EFF7FF');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  if (backgroundImage) {
    ctx.save();
    // Fill the printable card without stretching the generated artwork.
    const scale = Math.max(w / backgroundImage.width, h / backgroundImage.height);
    const iw = backgroundImage.width * scale, ih = backgroundImage.height * scale;
    ctx.drawImage(backgroundImage, (w - iw) / 2, (h - ih) / 2, iw, ih);
    // Keep exact user-entered text legible; never ask image models to spell it.
    if (draft.kind === 'visiting') {
      const overlay = ctx.createLinearGradient(0, 0, w, 0);
      overlay.addColorStop(0, 'rgba(255,255,255,0.95)');
      overlay.addColorStop(0.65, 'rgba(255,255,255,0.86)');
      overlay.addColorStop(1, 'rgba(255,255,255,0.38)');
      ctx.fillStyle = overlay;
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.73)';
    }
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  ctx.save();
  // Abstract, print-safe vector decorations, not AI-generated imagery.
  if (backgroundImage) {
    // AI background already contains visual decoration; avoid duplicate vectors.
  } else if (draft.style === 'playful') {
    const positions = [[125, 140, 36], [w-140, 200, 46], [180, h-230, 25], [w-175, h-300, 33]];
    positions.forEach(([x,y,r], i) => {
      ctx.globalAlpha = 0.38; ctx.fillStyle = i % 2 ? primary : accent;
      ellipse(ctx, x, y, r, r * 1.25, 0);
      ctx.strokeStyle = accent; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x,y+r); ctx.lineTo(x+8,y+r+85); ctx.stroke();
    });
  } else if (draft.style === 'floral') {
    ctx.globalAlpha = 0.23; ctx.fillStyle = accent;
    for (const [cx,cy] of [[160,180],[w-165,175],[150,h-185],[w-150,h-175]]) {
      for (let i=0;i<7;i++) {
        const t = i * (Math.PI*2/7);
        ellipse(ctx,cx+Math.cos(t)*43,cy+Math.sin(t)*43,27,51,t);
      }
      ellipse(ctx,cx,cy,24,24,0);
    }
  } else if (draft.style === 'confetti') {
    const pieces = [[90,120],[220,80],[w-120,150],[w-240,90],[140,h-160],[w-160,h-220],[w/2-260,110],[w/2+280,h-140]];
    pieces.forEach(([x,y], i) => {
      ctx.globalAlpha = 0.5; ctx.fillStyle = i % 3 === 0 ? primary : accent;
      ctx.save(); ctx.translate(x, y); ctx.rotate(i * 0.7);
      if (i % 2) { ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill(); }
      else ctx.fillRect(-16, -6, 32, 12);
      ctx.restore();
    });
  } else if (draft.style === 'botanical') {
    ctx.globalAlpha = 0.28; ctx.fillStyle = accent;
    for (const [cx, cy, flip] of [[110, 190, 1], [w - 110, 190, -1], [110, h - 190, 1], [w - 110, h - 190, -1]] as const) {
      for (let i = 0; i < 5; i++) {
        ellipse(ctx, cx + flip * i * 16, cy + (i - 2) * 44, 16, 42, flip * (0.5 + i * 0.12));
      }
    }
  } else if (draft.style === 'arch') {
    ctx.globalAlpha = 0.16; ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(w * 0.16, h); ctx.lineTo(w * 0.16, h * 0.34);
    ctx.arc(w / 2, h * 0.34, w * 0.34, Math.PI, 0);
    ctx.lineTo(w * 0.84, h); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 0.35; ctx.strokeStyle = accent; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w * 0.20, h); ctx.lineTo(w * 0.20, h * 0.36);
    ctx.arc(w / 2, h * 0.36, w * 0.30, Math.PI, 0);
    ctx.lineTo(w * 0.80, h); ctx.stroke();
  } else if (draft.style === 'geometric') {
    ctx.globalAlpha = 0.20; ctx.fillStyle = primary;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w * 0.42, 0); ctx.lineTo(0, h * 0.30); ctx.closePath(); ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.moveTo(w, h); ctx.lineTo(w * 0.58, h); ctx.lineTo(w, h * 0.70); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 0.30; ctx.strokeStyle = accent; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(w - 130, 150, 62, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(130, h - 150, 44, 0, Math.PI * 2); ctx.stroke();
  } else if (draft.style === 'luxe') {
    ctx.globalAlpha = 0.9; ctx.strokeStyle = accent; ctx.lineWidth = 3;
    ctx.strokeRect(38, 38, w - 76, h - 76);
    ctx.lineWidth = 1.5; ctx.strokeRect(52, 52, w - 104, h - 104);
    ctx.fillStyle = accent;
    for (const [x, y] of [[38, 38], [w - 38, 38], [38, h - 38], [w - 38, h - 38]]) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillRect(-9, -9, 18, 18); ctx.restore();
    }
  } else if (draft.style === 'minimal') {
    ctx.globalAlpha = 0.85; ctx.fillStyle = accent;
    ctx.fillRect(w / 2 - 60, 120, 120, 5);
    ctx.fillRect(w / 2 - 60, h - 125, 120, 5);
  } else {
    const gradient = ctx.createLinearGradient(0,0,w,h);
    gradient.addColorStop(0,primary);gradient.addColorStop(1,accent);
    ctx.fillStyle=gradient;ctx.globalAlpha=draft.style === 'classic' ? 0.09 : 0.15;
    ellipse(ctx,w+90,0,w*0.42,h*0.85,-0.5);
    ellipse(ctx,-50,h,w*0.27,h*0.72,-0.6);
  }
  ctx.restore();
  ctx.strokeStyle = accent;ctx.lineWidth = draft.kind === 'visiting' ? 5 : 6;
  ctx.strokeRect(draft.kind === 'visiting' ? 28 : 55,draft.kind === 'visiting' ? 28 : 65,w-(draft.kind === 'visiting' ? 56 : 110),h-(draft.kind === 'visiting' ? 56 : 130));
  ctx.fillStyle = accent;
  const family = draft.font === 'serif' ? 'Georgia, "Times New Roman", serif'
    : draft.font === 'display' ? '"Playfair Display", Georgia, serif'
    : draft.font === 'rounded' ? '"Comic Sans MS", "Chalkboard SE", Arial, sans-serif'
    : draft.font === 'mono' ? '"Courier New", Courier, monospace'
    : 'Arial, "Helvetica Neue", sans-serif';
  if (draft.kind === 'visiting') {
    ctx.textAlign='left';
    ctx.font = '600 27px Arial, sans-serif';ctx.fillStyle=accent;if(draft.organization)ctx.fillText(draft.organization.slice(0,60).toUpperCase(),75,130,720);
    ctx.fillStyle=primary;
    let nameY = 250;
    if (draft.headline) {
      const nameSize = fitFont(ctx, draft.headline, 'bold', 72, family, 850, 40);
      const nameLines = wrappedLines(ctx, draft.headline, 850, 2);
      nameLines.forEach((line, i) => ctx.fillText(line, 75, 235 + i * (nameSize + 8), 850));
      nameY = 235 + (nameLines.length - 1) * (nameSize + 8);
    }
    ctx.font = '32px ' + family;ctx.fillStyle=primary;
    if (draft.subheading) ctx.fillText(draft.subheading, 77, nameY + 58, 770);
    ctx.strokeStyle=accent;ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(77,nameY+92);ctx.lineTo(350,nameY+92);ctx.stroke();
    ctx.font = '24px Arial, sans-serif';ctx.fillStyle=primary;
    const items = [draft.contact,draft.email,draft.website,draft.venue].filter(Boolean);
    items.slice(0,4).forEach((txt,i)=>ctx.fillText(txt,78,nameY+142+i*36,820));
    if(draft.message) {ctx.textAlign='right';ctx.font='italic 22px '+family;ctx.fillText(draft.message,w-62,h-64,550);}
  } else {
    ctx.textAlign='center';ctx.fillStyle=accent;
    const topShift = image ? 95 : 0;
    ctx.font='600 29px Arial, sans-serif';
    ctx.fillText(draft.kind==='wedding'?'THE WEDDING INVITATION':'YOU ARE INVITED',w/2,235+topShift,750);
    ctx.font='normal 42px '+family;ctx.fillStyle=primary;
    ctx.fillText(draft.kind==='wedding'?'Together with our families':'Let’s Celebrate!',w/2,355+topShift,900);
    let cursorY = 575;
    if (draft.headline) {
      const headSize = fitFont(ctx, draft.headline, 'bold', 86, family, 960, 44);
      const headLines = wrappedLines(ctx, draft.headline, 960, 2);
      ctx.fillStyle=primary;
      headLines.forEach((line, i) => ctx.fillText(line, w/2, cursorY + i * (headSize + 10), 960));
      cursorY += (headLines.length - 1) * (headSize + 10);
    }
    cursorY += 92;
    if (draft.subheading) {
      ctx.font='34px '+family;ctx.fillStyle=primary;
      const subLines = wrappedLines(ctx, draft.subheading, 900, 2);
      subLines.forEach((line, i) => ctx.fillText(line, w/2, cursorY + i * 47, 900));
      cursorY += (subLines.length - 1) * 47 + 62;
    }
    if (draft.kind === 'birthday' && draft.age) {
      ctx.font='bold 44px '+family;ctx.fillStyle=accent;
      ctx.fillText('Turning ' + draft.age + '!', w/2, cursorY, 900);
      cursorY += 58;
    }
    const dividerY = Math.max(cursorY + 6, 815);
    ctx.strokeStyle=accent;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(350,dividerY);ctx.lineTo(w-350,dividerY);ctx.stroke();
    let detailY = dividerY + 102;
    if (draft.date) {
      ctx.font='bold 39px '+family;ctx.fillStyle=primary;
      const dateLines = wrappedLines(ctx, draft.date, 880, 2);
      dateLines.forEach((line, i) => ctx.fillText(line, w/2, detailY + i * 50, 880));
      detailY += (dateLines.length - 1) * 50 + 78;
    }
    if (draft.time) { ctx.font='32px '+family;ctx.fillStyle=primary;ctx.fillText(draft.time,w/2,detailY,880); detailY += 82; }
    if (draft.venue) {
      ctx.font='32px '+family;ctx.fillStyle=primary;
      const venueLines = wrappedLines(ctx, draft.venue, 880, 3);
      venueLines.forEach((line, i) => ctx.fillText(line, w/2, detailY + i * 45, 880));
      detailY += (venueLines.length - 1) * 45 + 92;
    }
    if(draft.message){ctx.font='italic 29px '+family;ctx.fillStyle=primary;multiline(ctx,draft.message,w/2,Math.max(detailY,1285),900,42,2);}
    if(draft.rsvp || draft.contact){ctx.font='26px Arial, sans-serif';ctx.fillText('RSVP: '+(draft.rsvp||draft.contact),w/2,h-185,920);}
  }
  if (image) {
    const size = draft.kind==='visiting' ? 115 : 190;
    const x = draft.kind==='visiting' ? w-size-68 : (w-size)/2;
    const y = draft.kind==='visiting' ? 70 : 44;
    ctx.save();
    ctx.beginPath();
    if (draft.kind==='visiting') ctx.roundRect(x,y,size,size,18);
    else ctx.arc(x+size/2, y+size/2, size/2, 0, Math.PI*2);
    ctx.clip();
    ctx.fillStyle='#ffffff';ctx.fillRect(x,y,size,size);
    const scale = draft.kind==='visiting'
      ? Math.min(size/image.width,size/image.height)
      : Math.max(size/image.width,size/image.height);
    ctx.drawImage(image,x+(size-image.width*scale)/2,y+(size-image.height*scale)/2,image.width*scale,image.height*scale);
    ctx.restore();
    if (draft.kind!=='visiting') {
      ctx.save();ctx.strokeStyle=accent;ctx.lineWidth=5;
      ctx.beginPath();ctx.arc(x+size/2,y+size/2,size/2,0,Math.PI*2);ctx.stroke();ctx.restore();
    }
  }
}

export async function exportCardFile(canvas: HTMLCanvasElement, draft: CardDraft, format: 'png'|'jpg'|'pdf', size: CardExportSize = 'standard'): Promise<Blob> {
  if (format === 'pdf') {
    const png = await new Promise<Blob>((resolve,reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('PNG export failed')), 'image/png'));
    const bytes = await png.arrayBuffer();
    const doc = await PDFDocument.create();
    const embedded = await doc.embedPng(bytes);
    const dims = cardSize(draft.kind, size);
    const page = doc.addPage([dims.pdfWidth, dims.pdfHeight]);
    page.drawImage(embedded,{x:0,y:0,width:dims.pdfWidth,height:dims.pdfHeight});
    const output=await doc.save();
    return new Blob([new Uint8Array(output)],{type:'application/pdf'});
  }
  return new Promise<Blob>((resolve,reject)=>{
    canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Image export failed')),format==='jpg'?'image/jpeg':'image/png',0.95);
  });
}
