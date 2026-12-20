// Styled DOCX -> PDF conversion that runs entirely in the browser.
//
// The DOCX (Office Open XML) package is parsed directly: document, styles,
// numbering, relationships, theme, headers/footers and embedded images.
// Paragraphs, headings, bold/italic/underline, colour, font size, alignment,
// lists, tables (borders, shading, merged cells), images, page size,
// margins and headers/footers are laid out with pdf-lib. Text the PDF
// standard fonts cannot represent (Urdu, Arabic, CJK, emoji, ...) is
// rendered with the browser's own fonts onto a canvas and embedded as a
// crisp image, so it is never dropped or replaced with placeholders.
//
// Honest limits (also stated in the UI): exact Word font metrics, floating
// text boxes/shapes/SmartArt/charts, footnotes/endnotes and tracked-change
// display are not reproduced; floating images are placed inline where they
// are anchored. Fonts map to the nearest standard family (serif/sans/mono).

type XmlNode = {
  tag: string;
  attrs: Record<string, string>;
  children: XmlNode[];
  text: string;
};

const local = (name: string) => name.includes(':') ? name.split(':').pop()! : name;

export function parseXml(xml: string): XmlNode {
  const root: XmlNode = { tag: '#root', attrs: {}, children: [], text: '' };
  const stack: XmlNode[] = [root];
  let i = 0;
  const decode = (s: string) => s
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  while (i < xml.length) {
    const lt = xml.indexOf('<', i);
    if (lt === -1) { stack[stack.length - 1].text += decode(xml.slice(i)); break; }
    if (lt > i) stack[stack.length - 1].text += decode(xml.slice(i, lt));
    if (xml.startsWith('<!--', lt)) { const end = xml.indexOf('-->', lt); i = end === -1 ? xml.length : end + 3; continue; }
    if (xml.startsWith('<![CDATA[', lt)) {
      const end = xml.indexOf(']]>', lt);
      stack[stack.length - 1].text += end === -1 ? xml.slice(lt + 9) : xml.slice(lt + 9, end);
      i = end === -1 ? xml.length : end + 3; continue;
    }
    if (xml.startsWith('<?', lt) || xml.startsWith('<!', lt)) {
      const end = xml.indexOf('>', lt); i = end === -1 ? xml.length : end + 1; continue;
    }
    const gt = xml.indexOf('>', lt);
    if (gt === -1) break;
    let inside = xml.slice(lt + 1, gt);
    i = gt + 1;
    if (inside.startsWith('/')) {
      if (stack.length > 1) stack.pop();
      continue;
    }
    const selfClose = inside.endsWith('/');
    if (selfClose) inside = inside.slice(0, -1);
    const spaceAt = inside.search(/\s/);
    const rawTag = spaceAt === -1 ? inside : inside.slice(0, spaceAt);
    const node: XmlNode = { tag: local(rawTag), attrs: {}, children: [], text: '' };
    if (spaceAt !== -1) {
      const attrSrc = inside.slice(spaceAt);
      const re = /([^\s=]+)\s*=\s*"([^"]*)"|([^\s=]+)\s*=\s*'([^']*)'/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(attrSrc))) node.attrs[m[1] || m[3]] = decode(m[2] ?? m[4] ?? '');
    }
    stack[stack.length - 1].children.push(node);
    if (!selfClose) stack.push(node);
  }
  return root.children[0] || root;
}

const kids = (node: XmlNode | undefined, tag: string) => node ? node.children.filter(c => c.tag === tag) : [];
const kid = (node: XmlNode | undefined, tag: string) => node?.children.find(c => c.tag === tag);
const attr = (node: XmlNode | undefined, name: string): string | undefined => {
  if (!node) return undefined;
  if (node.attrs[name] !== undefined) return node.attrs[name];
  for (const key of Object.keys(node.attrs)) if (local(key) === name) return node.attrs[key];
  return undefined;
};
const val = (node: XmlNode | undefined) => attr(node, 'val');
const numAttr = (node: XmlNode | undefined, name: string) => {
  const raw = attr(node, name);
  const parsed = raw === undefined ? NaN : Number(raw);
  return Number.isFinite(parsed) ? parsed : undefined;
};
// WordprocessingML units: twips (1/20 pt), half-points, eighth-points, EMU.
const twips = (node: XmlNode | undefined, name = 'val') => {
  const n = numAttr(node, name);
  return n === undefined ? undefined : n / 20;
};
const onOff = (node: XmlNode | undefined): boolean | undefined => {
  if (!node) return undefined;
  const v = val(node);
  if (v === undefined) return true;
  return !['false', '0', 'off', 'none'].includes(v.toLowerCase());
};

// ---------- ZIP (DOCX package) reading ----------
async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream()
    .pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function unzipDocx(bytes: ArrayBuffer): Promise<Map<string, Uint8Array>> {
  const view = new DataView(bytes);
  const all = new Uint8Array(bytes);
  if (all.length < 22) throw new Error('This file is not a valid DOCX document.');
  // Old binary .doc (and password-encrypted DOCX) use the OLE compound format.
  if (all[0] === 0xd0 && all[1] === 0xcf && all[2] === 0x11 && all[3] === 0xe0) {
    throw new Error('This looks like an old .doc file or a password-protected document. Open it in Word, remove any password, save it as .docx, then convert again.');
  }
  if (all[0] !== 0x50 || all[1] !== 0x4b) {
    throw new Error('This file is not a DOCX document. Choose a .docx file saved from Word or a compatible editor.');
  }
  let eocd = -1;
  for (let i = all.length - 22; i >= Math.max(0, all.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd === -1) throw new Error('This DOCX file is damaged (its package index is missing). Re-save it in Word and try again.');
  const count = view.getUint16(eocd + 10, true);
  let offset = view.getUint32(eocd + 16, true);
  const files = new Map<string, Uint8Array>();
  let totalUncompressed = 0;
  for (let n = 0; n < count; n++) {
    if (offset + 46 > all.length || view.getUint32(offset, true) !== 0x02014b50) break;
    const method = view.getUint16(offset + 10, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const uncompressedSize = view.getUint32(offset + 24, true);
    const nameLen = view.getUint16(offset + 28, true);
    const extraLen = view.getUint16(offset + 30, true);
    const commentLen = view.getUint16(offset + 32, true);
    const localOffset = view.getUint32(offset + 42, true);
    const name = new TextDecoder().decode(all.subarray(offset + 46, offset + 46 + nameLen));
    totalUncompressed += uncompressedSize;
    if (totalUncompressed > 250 * 1024 * 1024) {
      throw new Error('This document expands to more than 250 MB and is too large for browser conversion.');
    }
    if (localOffset + 30 <= all.length && view.getUint32(localOffset, true) === 0x04034b50) {
      const localNameLen = view.getUint16(localOffset + 26, true);
      const localExtraLen = view.getUint16(localOffset + 28, true);
      const dataStart = localOffset + 30 + localNameLen + localExtraLen;
      const data = all.subarray(dataStart, dataStart + compressedSize);
      try {
        files.set(name, method === 0 ? new Uint8Array(data) : method === 8 ? await inflateRaw(data) : new Uint8Array());
      } catch {
        throw new Error('This DOCX file is damaged and could not be opened. Re-save it in Word and try again.');
      }
    }
    offset += 46 + nameLen + extraLen + commentLen;
  }
  if (!files.has('word/document.xml')) {
    throw new Error('This file is not a Word document (word/document.xml is missing). Choose a .docx file.');
  }
  return files;
}

const xmlText = (files: Map<string, Uint8Array>, path: string) => {
  const data = files.get(path);
  return data ? new TextDecoder('utf-8').decode(data) : undefined;
};

// ---------- Document model ----------
export interface RunStyle {
  size: number; bold: boolean; italic: boolean; underline: boolean; strike: boolean;
  color: string; font: string; vertAlign: 'baseline' | 'superscript' | 'subscript';
  highlight?: string; allCaps: boolean; smallCaps: boolean;
}
export interface ParaStyle {
  align: 'left' | 'center' | 'right' | 'justify';
  spaceBefore: number; spaceAfter: number;
  lineMultiple?: number; lineExact?: number; lineAtLeast?: number;
  indentLeft: number; indentRight: number; firstLine: number; hanging: number;
  numId?: number; numLevel: number; shading?: string; borderBottom?: Border;
  keepNext: boolean; pageBreakBefore: boolean; rtl: boolean;
  tabStops: { pos: number; align: string }[];
}
export interface Border { width: number; color: string; style: string }
type Inline =
  | { kind: 'text'; text: string; style: RunStyle; href?: string }
  | { kind: 'image'; part: string; width: number; height: number }
  | { kind: 'break'; type: 'line' | 'page' }
  | { kind: 'tab' };
interface Paragraph { kind: 'p'; inlines: Inline[]; style: ParaStyle; markStyle: RunStyle }
interface Cell {
  blocks: Block[]; gridSpan: number; vMerge: 'restart' | 'continue' | null;
  shading?: string; borders: Partial<Record<string, Border | null>>;
  vAlign: 'top' | 'center' | 'bottom';
}
interface Table {
  kind: 'tbl'; rows: { cells: Cell[]; header: boolean; height?: number }[];
  grid: number[]; borders: Partial<Record<string, Border | null>>;
  cellMargins: { top: number; left: number; bottom: number; right: number };
  align: 'left' | 'center' | 'right'; indent: number; shading?: string;
}
type Block = Paragraph | Table;
interface SectionProps {
  pageWidth: number; pageHeight: number;
  marginTop: number; marginRight: number; marginBottom: number; marginLeft: number;
  headerDist: number; footerDist: number; titlePage: boolean;
  headers: Partial<Record<'default' | 'first' | 'even', Block[]>>;
  footers: Partial<Record<'default' | 'first' | 'even', Block[]>>;
  breakType: string;
}
interface Section { props: SectionProps; blocks: Block[] }

const defaultRun = (): RunStyle => ({
  size: 11, bold: false, italic: false, underline: false, strike: false,
  color: '000000', font: 'Calibri', vertAlign: 'baseline', allCaps: false, smallCaps: false,
});
const defaultPara = (): ParaStyle => ({
  align: 'left', spaceBefore: 0, spaceAfter: 0, indentLeft: 0, indentRight: 0,
  firstLine: 0, hanging: 0, numLevel: 0, keepNext: false, pageBreakBefore: false,
  rtl: false, tabStops: [],
});

export function classifyFontFamily(font: string): 'serif' | 'sans' | 'mono' {
  const f = font.toLowerCase();
  if (/(courier|consolas|mono|menlo|andale)/.test(f)) return 'mono';
  if (/(times|georgia|garamond|serif|book antiqua|palatino|cambria|century|baskerville|didot|playfair|merriweather|lora|noto serif|source serif|libre)/.test(f)) return 'serif';
  return 'sans';
}

const HIGHLIGHTS: Record<string, string> = {
  yellow: 'FFFF00', green: '00FF00', cyan: '00FFFF', magenta: 'FF00FF', blue: '0000FF',
  red: 'FF0000', darkBlue: '000080', darkCyan: '008080', darkGray: '808080',
  darkGreen: '008000', darkMagenta: '800080', darkRed: '800000', darkYellow: '808000',
  lightGray: 'C0C0C0', black: '000000', white: 'FFFFFF',
};

interface StyleDef { id: string; type: string; name: string; basedOn?: string; rPr?: XmlNode; pPr?: XmlNode; tblPr?: XmlNode }
interface DocContext {
  files: Map<string, Uint8Array>;
  styles: Map<string, StyleDef>;
  defaultParaStyleId?: string;
  docDefaultRun: Partial<RunStyle>;
  docDefaultPara: Partial<ParaStyle>;
  themeColors: Record<string, string>;
  themeFonts: { major: string; minor: string };
  numbering: Map<number, Map<number, { format: string; text: string; start: number; indentLeft?: number; hanging?: number }>>;
  counters: Map<string, number>;
}

function parseTheme(files: Map<string, Uint8Array>, ctx: DocContext) {
  const xml = xmlText(files, 'word/theme/theme1.xml');
  if (!xml) return;
  const theme = parseXml(xml);
  const scheme = kid(kid(theme, 'themeElements'), 'clrScheme');
  for (const entry of scheme?.children || []) {
    const srgb = kid(entry, 'srgbClr');
    const sys = kid(entry, 'sysClr');
    const hex = attr(srgb, 'val') || attr(sys, 'lastClr');
    if (hex) ctx.themeColors[entry.tag] = hex.toUpperCase();
  }
  const fonts = kid(kid(theme, 'themeElements'), 'fontScheme');
  const major = attr(kid(kid(fonts, 'majorFont'), 'latin'), 'typeface');
  const minor = attr(kid(kid(fonts, 'minorFont'), 'latin'), 'typeface');
  if (major) ctx.themeFonts.major = major;
  if (minor) ctx.themeFonts.minor = minor;
}

function resolveColor(node: XmlNode | undefined, ctx: DocContext): string | undefined {
  if (!node) return undefined;
  const direct = val(node);
  if (direct && direct !== 'auto' && /^[0-9A-Fa-f]{6}$/.test(direct)) return direct.toUpperCase();
  const theme = attr(node, 'themeColor');
  if (theme && ctx.themeColors[theme]) {
    let hex = ctx.themeColors[theme];
    const tint = numAttr(node, 'themeTint');
    const shade = numAttr(node, 'themeShade');
    const mix = (channel: number, target: number, amount: number) =>
      Math.round(channel + (target - channel) * amount);
    const rgb = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
    if (tint !== undefined) hex = rgb.map(c => mix(c, 255, 1 - tint / 255).toString(16).padStart(2, '0')).join('');
    if (shade !== undefined) hex = rgb.map(c => mix(c, 0, 1 - shade / 255).toString(16).padStart(2, '0')).join('');
    return hex.toUpperCase();
  }
  if (direct === 'auto') return '000000';
  return undefined;
}

function applyRunProps(style: RunStyle, rPr: XmlNode | undefined, ctx: DocContext) {
  if (!rPr) return;
  const fonts = kid(rPr, 'rFonts');
  if (fonts) {
    const themeFont = attr(fonts, 'asciiTheme') || attr(fonts, 'hAnsiTheme');
    const named = attr(fonts, 'ascii') || attr(fonts, 'hAnsi') || attr(fonts, 'cs') || attr(fonts, 'eastAsia');
    if (named) style.font = named;
    else if (themeFont) style.font = themeFont.startsWith('major') ? ctx.themeFonts.major : ctx.themeFonts.minor;
  }
  const sz = numAttr(kid(rPr, 'sz'), 'val');
  const szCs = numAttr(kid(rPr, 'szCs'), 'val');
  if (sz) style.size = sz / 2;
  else if (szCs) style.size = szCs / 2;
  const b = onOff(kid(rPr, 'b')); if (b !== undefined) style.bold = b;
  const i = onOff(kid(rPr, 'i')); if (i !== undefined) style.italic = i;
  const u = kid(rPr, 'u');
  if (u) style.underline = val(u) !== 'none';
  const strike = onOff(kid(rPr, 'strike')); if (strike !== undefined) style.strike = strike;
  const color = resolveColor(kid(rPr, 'color'), ctx);
  if (color) style.color = color;
  const vert = val(kid(rPr, 'vertAlign'));
  if (vert === 'superscript' || vert === 'subscript') style.vertAlign = vert;
  else if (vert === 'baseline') style.vertAlign = 'baseline';
  const highlight = val(kid(rPr, 'highlight'));
  if (highlight && highlight !== 'none') style.highlight = HIGHLIGHTS[highlight] || undefined;
  const shdFill = attr(kid(rPr, 'shd'), 'fill');
  if (shdFill && shdFill !== 'auto' && /^[0-9A-Fa-f]{6}$/.test(shdFill)) style.highlight = shdFill.toUpperCase();
  const caps = onOff(kid(rPr, 'caps')); if (caps !== undefined) style.allCaps = caps;
  const smallCaps = onOff(kid(rPr, 'smallCaps')); if (smallCaps !== undefined) style.smallCaps = smallCaps;
  if (onOff(kid(rPr, 'vanish'))) style.size = 0.01; // hidden text stays effectively invisible
}

function parseBorder(node: XmlNode | undefined, ctx: DocContext): Border | null | undefined {
  if (!node) return undefined;
  const style = val(node) || 'single';
  if (style === 'none' || style === 'nil' || style === 'hidden') return null;
  const sz = numAttr(node, 'sz');
  return {
    width: Math.max(0.25, (sz ?? 4) / 8),
    color: resolveColor(node, ctx) || '000000',
    style,
  };
}

function applyParaProps(style: ParaStyle, pPr: XmlNode | undefined, ctx: DocContext) {
  if (!pPr) return;
  const jc = val(kid(pPr, 'jc'));
  if (jc === 'center') style.align = 'center';
  else if (jc === 'right' || jc === 'end') style.align = 'right';
  else if (jc === 'both' || jc === 'distribute') style.align = 'justify';
  else if (jc === 'left' || jc === 'start') style.align = 'left';
  const spacing = kid(pPr, 'spacing');
  if (spacing) {
    const before = twips(spacing, 'before'); if (before !== undefined) style.spaceBefore = before;
    const after = twips(spacing, 'after'); if (after !== undefined) style.spaceAfter = after;
    const line = numAttr(spacing, 'line');
    const rule = attr(spacing, 'lineRule');
    if (line !== undefined) {
      if (rule === 'exact') style.lineExact = line / 20;
      else if (rule === 'atLeast') style.lineAtLeast = line / 20;
      else style.lineMultiple = line / 240;
    }
  }
  const ind = kid(pPr, 'ind');
  if (ind) {
    const left = twips(ind, 'left') ?? twips(ind, 'start');
    const right = twips(ind, 'right') ?? twips(ind, 'end');
    if (left !== undefined) style.indentLeft = left;
    if (right !== undefined) style.indentRight = right;
    const first = twips(ind, 'firstLine'); if (first !== undefined) { style.firstLine = first; style.hanging = 0; }
    const hanging = twips(ind, 'hanging'); if (hanging !== undefined) { style.hanging = hanging; style.firstLine = 0; }
  }
  const numPr = kid(pPr, 'numPr');
  if (numPr) {
    const numId = numAttr(kid(numPr, 'numId'), 'val');
    const level = numAttr(kid(numPr, 'ilvl'), 'val');
    if (numId !== undefined) style.numId = numId;
    if (level !== undefined) style.numLevel = level;
  }
  const shdFill = attr(kid(pPr, 'shd'), 'fill');
  if (shdFill && shdFill !== 'auto' && /^[0-9A-Fa-f]{6}$/.test(shdFill)) style.shading = shdFill.toUpperCase();
  const bottom = parseBorder(kid(kid(pPr, 'pBdr'), 'bottom'), ctx);
  if (bottom !== undefined) style.borderBottom = bottom || undefined;
  const keepNext = onOff(kid(pPr, 'keepNext')); if (keepNext !== undefined) style.keepNext = keepNext;
  const pageBreakBefore = onOff(kid(pPr, 'pageBreakBefore'));
  if (pageBreakBefore !== undefined) style.pageBreakBefore = pageBreakBefore;
  const bidi = onOff(kid(pPr, 'bidi'));
  if (bidi !== undefined) {
    style.rtl = bidi;
    if (bidi && !jc) style.align = 'right';
  }
  const tabs = kid(pPr, 'tabs');
  if (tabs) {
    style.tabStops = kids(tabs, 'tab')
      .filter(t => val(t) !== 'clear')
      .map(t => ({ pos: twips(t, 'pos') || 0, align: val(t) || 'left' }))
      .filter(t => t.pos > 0);
  }
}

function styleChain(ctx: DocContext, id: string | undefined): StyleDef[] {
  const chain: StyleDef[] = [];
  const seen = new Set<string>();
  let current = id ? ctx.styles.get(id) : undefined;
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    chain.unshift(current);
    current = current.basedOn ? ctx.styles.get(current.basedOn) : undefined;
  }
  return chain;
}

const HEADING_FALLBACK: Record<string, { size: number; bold: boolean; color: string; before: number; after: number }> = {
  heading1: { size: 16, bold: true, color: '2E74B5', before: 12, after: 4 },
  heading2: { size: 13, bold: true, color: '2E74B5', before: 10, after: 4 },
  heading3: { size: 12, bold: true, color: '1F4E79', before: 8, after: 4 },
  heading4: { size: 11, bold: true, color: '2E74B5', before: 6, after: 2 },
  heading5: { size: 11, bold: true, color: '2E74B5', before: 6, after: 2 },
  heading6: { size: 11, bold: true, color: '595959', before: 6, after: 2 },
  title: { size: 28, bold: false, color: '000000', before: 0, after: 4 },
  subtitle: { size: 14, bold: false, color: '595959', before: 0, after: 8 },
  quote: { size: 11, bold: false, color: '404040', before: 6, after: 6 },
};

function parseStyles(files: Map<string, Uint8Array>, ctx: DocContext) {
  const xml = xmlText(files, 'word/styles.xml');
  if (!xml) return;
  const styles = parseXml(xml);
  const defaults = kid(styles, 'docDefaults');
  const runDefault = defaultRun();
  applyRunProps(runDefault, kid(kid(defaults, 'rPrDefault'), 'rPr'), ctx);
  ctx.docDefaultRun = runDefault;
  const paraDefault = defaultPara();
  applyParaProps(paraDefault, kid(kid(defaults, 'pPrDefault'), 'pPr'), ctx);
  ctx.docDefaultPara = paraDefault;
  for (const styleNode of kids(styles, 'style')) {
    const id = attr(styleNode, 'styleId');
    if (!id) continue;
    const type = attr(styleNode, 'type') || 'paragraph';
    const def: StyleDef = {
      id, type,
      name: val(kid(styleNode, 'name')) || id,
      basedOn: val(kid(styleNode, 'basedOn')),
      rPr: kid(styleNode, 'rPr'),
      pPr: kid(styleNode, 'pPr'),
      tblPr: kid(styleNode, 'tblPr'),
    };
    ctx.styles.set(id, def);
    if (type === 'paragraph' && onOff(kid(styleNode, 'default')) && attr(styleNode, 'default') !== undefined) {
      ctx.defaultParaStyleId = id;
    }
    if (attr(styleNode, 'default') === '1' && type === 'paragraph') ctx.defaultParaStyleId = id;
  }
}

function parseNumbering(files: Map<string, Uint8Array>, ctx: DocContext) {
  const xml = xmlText(files, 'word/numbering.xml');
  if (!xml) return;
  const numbering = parseXml(xml);
  const abstracts = new Map<number, Map<number, { format: string; text: string; start: number; indentLeft?: number; hanging?: number }>>();
  for (const abs of kids(numbering, 'abstractNum')) {
    const absId = numAttr(abs, 'abstractNumId');
    if (absId === undefined) continue;
    const levels = new Map<number, { format: string; text: string; start: number; indentLeft?: number; hanging?: number }>();
    for (const lvl of kids(abs, 'lvl')) {
      const level = numAttr(lvl, 'ilvl') ?? 0;
      const ind = kid(kid(lvl, 'pPr'), 'ind');
      levels.set(level, {
        format: val(kid(lvl, 'numFmt')) || 'bullet',
        text: val(kid(lvl, 'lvlText')) ?? '•',
        start: numAttr(kid(lvl, 'start'), 'val') ?? 1,
        indentLeft: twips(ind, 'left'),
        hanging: twips(ind, 'hanging'),
      });
    }
    abstracts.set(absId, levels);
  }
  for (const num of kids(numbering, 'num')) {
    const numId = numAttr(num, 'numId');
    const absId = numAttr(kid(num, 'abstractNumId'), 'val');
    if (numId === undefined || absId === undefined) continue;
    const levels = new Map(abstracts.get(absId) || []);
    // Per-instance level overrides (start-at etc.)
    for (const override of kids(num, 'lvlOverride')) {
      const level = numAttr(override, 'ilvl') ?? 0;
      const startOverride = numAttr(kid(override, 'startOverride'), 'val');
      const existing = levels.get(level);
      if (existing && startOverride !== undefined) levels.set(level, { ...existing, start: startOverride });
    }
    ctx.numbering.set(numId, levels);
  }
}

type Rels = Map<string, { target: string; type: string; external: boolean }>;
function parseRels(files: Map<string, Uint8Array>, partPath: string): Rels {
  const rels = new Map<string, { target: string; type: string; external: boolean }>();
  const dir = partPath.includes('/') ? partPath.slice(0, partPath.lastIndexOf('/')) : '';
  const base = partPath.slice(partPath.lastIndexOf('/') + 1);
  const xml = xmlText(files, `${dir ? dir + '/' : ''}_rels/${base}.rels`);
  if (!xml) return rels;
  for (const rel of kids(parseXml(xml), 'Relationship')) {
    const id = attr(rel, 'Id');
    const target = attr(rel, 'Target') || '';
    if (!id) continue;
    const external = attr(rel, 'TargetMode') === 'External';
    let resolved = target;
    if (!external) {
      if (target.startsWith('/')) resolved = target.slice(1);
      else {
        const parts = (dir ? dir.split('/') : []).concat(target.split('/'));
        const out: string[] = [];
        for (const part of parts) {
          if (part === '..') out.pop();
          else if (part && part !== '.') out.push(part);
        }
        resolved = out.join('/');
      }
    }
    rels.set(id, { target: resolved, type: attr(rel, 'Type') || '', external });
  }
  return rels;
}

function findDescendants(node: XmlNode, tag: string, out: XmlNode[] = []): XmlNode[] {
  for (const child of node.children) {
    if (child.tag === tag) out.push(child);
    findDescendants(child, tag, out);
  }
  return out;
}

function runStyleFor(ctx: DocContext, paraStyleId: string | undefined, rPr: XmlNode | undefined): RunStyle {
  const style: RunStyle = { ...defaultRun(), ...ctx.docDefaultRun };
  for (const def of styleChain(ctx, ctx.defaultParaStyleId)) applyRunProps(style, def.rPr, ctx);
  for (const def of styleChain(ctx, paraStyleId)) applyRunProps(style, def.rPr, ctx);
  const charStyleId = val(kid(rPr, 'rStyle'));
  for (const def of styleChain(ctx, charStyleId)) applyRunProps(style, def.rPr, ctx);
  applyRunProps(style, rPr, ctx);
  if (!Number.isFinite(style.size) || style.size <= 0) style.size = 11;
  style.size = Math.min(200, style.size);
  return style;
}

function paraStyleFor(ctx: DocContext, pPr: XmlNode | undefined, extraPPr?: XmlNode, compact = false): { style: ParaStyle; styleId?: string } {
  const styleId = val(kid(pPr, 'pStyle'));
  const style: ParaStyle = { ...defaultPara(), ...ctx.docDefaultPara, tabStops: [] };
  for (const def of styleChain(ctx, ctx.defaultParaStyleId)) applyParaProps(style, def.pPr, ctx);
  const chain = styleChain(ctx, styleId);
  applyParaProps(style, extraPPr, ctx);
  for (const def of chain) applyParaProps(style, def.pPr, ctx);
  if (compact && !kid(pPr, 'spacing') && !chain.some(def => kid(def.pPr, 'spacing'))) {
    style.spaceBefore = 0; style.spaceAfter = 0;
  }
  // Heading/title fallbacks only when the style itself carries no sizing,
  // so documents relying on Word's built-in look still read as headings.
  const nameKey = (chain[chain.length - 1]?.name || styleId || '').toLowerCase().replace(/[\s_-]/g, '');
  const fallback = HEADING_FALLBACK[nameKey];
  applyParaProps(style, pPr, ctx);
  if (fallback && !chain.some(def => kid(def.pPr, 'spacing'))) {
    if (!kid(pPr, 'spacing')) { style.spaceBefore = fallback.before; style.spaceAfter = fallback.after; }
  }
  if (style.numId !== undefined) {
    const level = ctx.numbering.get(style.numId)?.get(style.numLevel);
    if (level) {
      if (level.indentLeft !== undefined && !kid(kid(pPr, 'ind'), 'left')) style.indentLeft = level.indentLeft;
      if (level.hanging !== undefined && !kid(kid(pPr, 'ind'), 'hanging')) style.hanging = level.hanging;
    }
    if (!style.indentLeft) style.indentLeft = 36 + style.numLevel * 18;
    if (!style.hanging) style.hanging = 18;
  }
  return { style, styleId };
}

function parseInlines(
  ctx: DocContext, node: XmlNode, paraStyleId: string | undefined,
  rels: Rels, href: string | undefined, out: Inline[],
) {
  for (const child of node.children) {
    if (child.tag === 'r') {
      const rPr = kid(child, 'rPr');
      const style = runStyleFor(ctx, paraStyleId, rPr);
      // Heading fallback sizing when the style defines none.
      const chain = styleChain(ctx, paraStyleId);
      const nameKey = (chain[chain.length - 1]?.name || paraStyleId || '').toLowerCase().replace(/[\s_-]/g, '');
      const fallback = HEADING_FALLBACK[nameKey];
      if (fallback && !kid(rPr, 'sz') && !chain.some(def => kid(def.rPr, 'sz'))) {
        style.size = fallback.size;
        if (!kid(rPr, 'b')) style.bold = fallback.bold;
        if (!kid(rPr, 'color')) style.color = fallback.color;
      }
      const linkStyle = href && !kid(rPr, 'color') && !val(kid(rPr, 'rStyle'));
      if (linkStyle) { style.color = '0563C1'; style.underline = true; }
      for (const item of child.children) {
        if (item.tag === 't' || item.tag === 'delText') {
          if (item.tag === 't' && item.text) out.push({ kind: 'text', text: item.text, style, href });
        } else if (item.tag === 'tab') out.push({ kind: 'tab' });
        else if (item.tag === 'br' || item.tag === 'cr') {
          out.push({ kind: 'break', type: attr(item, 'type') === 'page' ? 'page' : 'line' });
        } else if (item.tag === 'lastRenderedPageBreak') {
          // Ignore: pagination is recomputed.
        } else if (item.tag === 'drawing' || item.tag === 'pict') {
          for (const blip of findDescendants(item, 'blip')) {
            const embedId = attr(blip, 'embed');
            const rel = embedId ? rels.get(embedId) : undefined;
            if (!rel || rel.external) continue;
            const extent = findDescendants(item, 'extent')[0] || findDescendants(item, 'ext')[0];
            const cx = numAttr(extent, 'cx');
            const cy = numAttr(extent, 'cy');
            out.push({
              kind: 'image', part: rel.target,
              width: cx ? cx / 12700 : 200,
              height: cy ? cy / 12700 : 150,
            });
          }
        } else if (item.tag === 'instrText') {
          const instr = item.text.trim().toUpperCase();
          if (/^PAGE\b/.test(instr)) out.push({ kind: 'text', text: '\u0001PAGE\u0001', style, href });
          else if (/^NUMPAGES\b/.test(instr)) out.push({ kind: 'text', text: '\u0001NUMPAGES\u0001', style, href });
        } else if (item.tag === 'fldChar' || item.tag === 'footnoteReference' || item.tag === 'endnoteReference') {
          // Field structure / note markers carry no visible text of their own.
        } else if (item.tag === 'sym') {
          const char = attr(item, 'char');
          if (char) out.push({ kind: 'text', text: String.fromCodePoint(parseInt(char, 16) || 0x2022), style, href });
        } else if (item.tag === 'noBreakHyphen') out.push({ kind: 'text', text: '\u2011', style, href });
        else if (item.tag === 'softHyphen') out.push({ kind: 'text', text: '\u00ad', style, href });
      }
    } else if (child.tag === 'hyperlink') {
      const relId = attr(child, 'id');
      const rel = relId ? rels.get(relId) : undefined;
      parseInlines(ctx, child, paraStyleId, rels, rel?.external ? rel.target : href, out);
    } else if (child.tag === 'fldSimple') {
      const instr = (attr(child, 'instr') || '').trim().toUpperCase();
      if (/^PAGE\b/.test(instr) || /^NUMPAGES\b/.test(instr)) {
        const style = runStyleFor(ctx, paraStyleId, kid(kid(child, 'r'), 'rPr'));
        out.push({ kind: 'text', text: instr.startsWith('NUMPAGES') ? '\u0001NUMPAGES\u0001' : '\u0001PAGE\u0001', style, href });
      } else {
        parseInlines(ctx, child, paraStyleId, rels, href, out);
      }
    } else if (child.tag === 'smartTag' || child.tag === 'sdt' || child.tag === 'ins') {
      const content = child.tag === 'sdt' ? kid(child, 'sdtContent') : child;
      if (content) parseInlines(ctx, content, paraStyleId, rels, href, out);
    }
    // Deleted runs (w:del), bookmarks, proofing marks etc. are not rendered.
  }
}

function parseParagraph(ctx: DocContext, node: XmlNode, rels: Rels, extraPPr?: XmlNode, compact = false): Paragraph {
  const pPr = kid(node, 'pPr');
  const { style, styleId } = paraStyleFor(ctx, pPr, extraPPr, compact);
  const inlines: Inline[] = [];
  parseInlines(ctx, node, styleId, rels, undefined, inlines);
  const markStyle = runStyleFor(ctx, styleId, kid(pPr, 'rPr'));
  // Word orders RTL-script text right-to-left even without w:bidi; match it.
  let rtlChars = 0; let latinChars = 0;
  for (const inline of inlines) {
    if (inline.kind !== 'text') continue;
    for (const ch of inline.text) {
      const code = ch.codePointAt(0)!;
      if ((code >= 0x0590 && code <= 0x08ff) || (code >= 0xfb1d && code <= 0xfdff) || (code >= 0xfe70 && code <= 0xfeff)) rtlChars++;
      else if ((code >= 0x41 && code <= 0x5a) || (code >= 0x61 && code <= 0x7a)) latinChars++;
    }
  }
  if (rtlChars > latinChars && rtlChars > 0) {
    style.rtl = true;
    if (style.align === 'left' && !kid(pPr, 'jc')) style.align = 'right';
  }
  return { kind: 'p', inlines, style, markStyle };
}

function parseBorders(node: XmlNode | undefined, ctx: DocContext) {
  const borders: Partial<Record<string, Border | null>> = {};
  if (!node) return borders;
  for (const side of ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']) {
    const parsed = parseBorder(kid(node, side), ctx);
    if (parsed !== undefined) borders[side] = parsed;
  }
  return borders;
}

function parseTable(ctx: DocContext, node: XmlNode, rels: Rels): Table {
  const tblPr = kid(node, 'tblPr');
  const gridNode = kid(node, 'tblGrid');
  const grid = kids(gridNode, 'gridCol').map(col => twips(col, 'w') || 0);
  const tblStyleId = val(kid(tblPr, 'tblStyle'));
  let styleBorders: Partial<Record<string, Border | null>> = {};
  let styleShading: string | undefined;
  let styleCellMar: XmlNode | undefined;
  let styleParaPr: XmlNode | undefined;
  for (const def of styleChain(ctx, tblStyleId)) {
    styleBorders = { ...styleBorders, ...parseBorders(kid(def.tblPr, 'tblBorders'), ctx) };
    const mar = kid(def.tblPr, 'tblCellMar');
    if (mar) styleCellMar = mar;
    if (def.pPr) styleParaPr = def.pPr;
    const fill = attr(kid(def.tblPr, 'shd'), 'fill');
    if (fill && fill !== 'auto') styleShading = fill.toUpperCase();
  }
  const directBorders = parseBorders(kid(tblPr, 'tblBorders'), ctx);
  const borders = { ...styleBorders, ...directBorders };
  if (!Object.keys(borders).length) {
    // Word's default table look has single borders; many documents rely on
    // the table style for them. A light single border matches that intent
    // better than invisible cells, unless borders were explicitly removed.
    const single: Border = { width: 0.5, color: 'BFBFBF', style: 'single' };
    for (const side of ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']) borders[side] = single;
  }
  const cellMar = kid(tblPr, 'tblCellMar') || styleCellMar;
  const cellMargins = {
    top: twips(kid(cellMar, 'top'), 'w') ?? 0,
    left: twips(kid(cellMar, 'left'), 'w') ?? twips(kid(cellMar, 'start'), 'w') ?? 5.4,
    bottom: twips(kid(cellMar, 'bottom'), 'w') ?? 0,
    right: twips(kid(cellMar, 'right'), 'w') ?? twips(kid(cellMar, 'end'), 'w') ?? 5.4,
  };
  const jc = val(kid(tblPr, 'jc'));
  const shdFill = attr(kid(tblPr, 'shd'), 'fill');
  if (shdFill && shdFill !== 'auto') styleShading = shdFill.toUpperCase();
  const rows: Table['rows'] = [];
  for (const tr of kids(node, 'tr')) {
    const trPr = kid(tr, 'trPr');
    const cells: Cell[] = [];
    for (const tc of kids(tr, 'tc')) {
      const tcPr = kid(tc, 'tcPr');
      const vMergeNode = kid(tcPr, 'vMerge');
      const cellShd = attr(kid(tcPr, 'shd'), 'fill');
      cells.push({
        blocks: parseBlocks(ctx, tc, rels, styleParaPr, !styleParaPr),
        gridSpan: numAttr(kid(tcPr, 'gridSpan'), 'val') || 1,
        vMerge: vMergeNode ? (val(vMergeNode) === 'restart' ? 'restart' : 'continue') : null,
        shading: cellShd && cellShd !== 'auto' && /^[0-9A-Fa-f]{6}$/.test(cellShd) ? cellShd.toUpperCase() : undefined,
        borders: parseBorders(kid(tcPr, 'tcBorders'), ctx),
        vAlign: (val(kid(tcPr, 'vAlign')) as Cell['vAlign']) || 'top',
      });
    }
    rows.push({
      cells,
      header: onOff(kid(trPr, 'tblHeader')) === true,
      height: twips(kid(trPr, 'trHeight'), 'val'),
    });
  }
  const maxCols = Math.max(grid.length, ...rows.map(r => r.cells.reduce((sum, c) => sum + c.gridSpan, 0)), 1);
  while (grid.length < maxCols) grid.push(0);
  return {
    kind: 'tbl', rows, grid, borders, cellMargins,
    align: jc === 'center' ? 'center' : jc === 'right' ? 'right' : 'left',
    indent: twips(kid(tblPr, 'tblInd'), 'w') || 0,
    shading: styleShading,
  };
}

function parseBlocks(ctx: DocContext, parent: XmlNode, rels: Rels, extraPPr?: XmlNode, compact = false): Block[] {
  const blocks: Block[] = [];
  for (const child of parent.children) {
    if (child.tag === 'p') blocks.push(parseParagraph(ctx, child, rels, extraPPr, compact));
    else if (child.tag === 'tbl') blocks.push(parseTable(ctx, child, rels));
    else if (child.tag === 'sdt') {
      const content = kid(child, 'sdtContent');
      if (content) blocks.push(...parseBlocks(ctx, content, rels, extraPPr, compact));
    }
  }
  return blocks;
}

function parseSectionProps(
  ctx: DocContext, sectPr: XmlNode | undefined, rels: Rels,
  inherited: SectionProps | undefined,
): SectionProps {
  const base: SectionProps = inherited ? { ...inherited, headers: { ...inherited.headers }, footers: { ...inherited.footers } } : {
    pageWidth: 612, pageHeight: 792,
    marginTop: 72, marginRight: 72, marginBottom: 72, marginLeft: 72,
    headerDist: 36, footerDist: 36, titlePage: false,
    headers: {}, footers: {}, breakType: 'nextPage',
  };
  if (!sectPr) return base;
  const pgSz = kid(sectPr, 'pgSz');
  if (pgSz) {
    const w = twips(pgSz, 'w'); const h = twips(pgSz, 'h');
    if (w) base.pageWidth = w;
    if (h) base.pageHeight = h;
    if (attr(pgSz, 'orient') === 'landscape' && base.pageWidth < base.pageHeight) {
      [base.pageWidth, base.pageHeight] = [base.pageHeight, base.pageWidth];
    }
  }
  const pgMar = kid(sectPr, 'pgMar');
  if (pgMar) {
    const top = twips(pgMar, 'top'); if (top !== undefined) base.marginTop = Math.max(0, top);
    const right = twips(pgMar, 'right'); if (right !== undefined) base.marginRight = Math.max(0, right);
    const bottom = twips(pgMar, 'bottom'); if (bottom !== undefined) base.marginBottom = Math.max(0, bottom);
    const left = twips(pgMar, 'left'); if (left !== undefined) base.marginLeft = Math.max(0, left);
    const header = twips(pgMar, 'header'); if (header !== undefined) base.headerDist = Math.max(0, header);
    const footer = twips(pgMar, 'footer'); if (footer !== undefined) base.footerDist = Math.max(0, footer);
  }
  if (kid(sectPr, 'titlePg')) base.titlePage = onOff(kid(sectPr, 'titlePg')) !== false;
  const type = val(kid(sectPr, 'type'));
  if (type) base.breakType = type;
  const loadPart = (refNode: XmlNode): Block[] | undefined => {
    const relId = attr(refNode, 'id');
    const rel = relId ? rels.get(relId) : undefined;
    if (!rel || rel.external) return undefined;
    const xml = xmlText(ctx.files, rel.target);
    if (!xml) return undefined;
    return parseBlocks(ctx, parseXml(xml), parseRels(ctx.files, rel.target), undefined, true);
  };
  for (const ref of kids(sectPr, 'headerReference')) {
    const kind = (attr(ref, 'type') || 'default') as 'default' | 'first' | 'even';
    const blocks = loadPart(ref);
    if (blocks) base.headers[kind] = blocks;
  }
  for (const ref of kids(sectPr, 'footerReference')) {
    const kind = (attr(ref, 'type') || 'default') as 'default' | 'first' | 'even';
    const blocks = loadPart(ref);
    if (blocks) base.footers[kind] = blocks;
  }
  return base;
}

function parseDocument(ctx: DocContext): Section[] {
  const documentXml = xmlText(ctx.files, 'word/document.xml')!;
  const document = parseXml(documentXml);
  const body = kid(document, 'body') || document;
  const rels = parseRels(ctx.files, 'word/document.xml');
  const sections: Section[] = [];
  let blocks: Block[] = [];
  let inherited: SectionProps | undefined;
  for (const child of body.children) {
    if (child.tag === 'p') {
      blocks.push(parseParagraph(ctx, child, rels));
      const sectPr = kid(kid(child, 'pPr'), 'sectPr');
      if (sectPr) {
        const props = parseSectionProps(ctx, sectPr, rels, inherited);
        sections.push({ props, blocks });
        inherited = props;
        blocks = [];
      }
    } else if (child.tag === 'tbl') {
      blocks.push(parseTable(ctx, child, rels));
    } else if (child.tag === 'sdt') {
      const content = kid(child, 'sdtContent');
      if (content) blocks.push(...parseBlocks(ctx, content, rels));
    } else if (child.tag === 'sectPr') {
      const props = parseSectionProps(ctx, child, rels, inherited);
      sections.push({ props, blocks });
      inherited = props;
      blocks = [];
    }
  }
  if (blocks.length || !sections.length) {
    sections.push({ props: parseSectionProps(ctx, undefined, rels, inherited), blocks });
  }
  return sections;
}

function hasVisibleContent(sections: Section[]): boolean {
  const checkBlocks = (blocks: Block[]): boolean => blocks.some(block => {
    if (block.kind === 'p') {
      return block.inlines.some(inline =>
        inline.kind === 'image' || (inline.kind === 'text' && inline.text.trim().length > 0));
    }
    return block.rows.some(row => row.cells.some(cell => checkBlocks(cell.blocks)));
  });
  return sections.some(section => checkBlocks(section.blocks));
}

// ---------- PDF rendering ----------
const WINANSI_EXTRA = new Set([0x20ac, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6, 0x2030, 0x0160, 0x2039, 0x0152, 0x017d, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x02dc, 0x2122, 0x0161, 0x203a, 0x0153, 0x017e, 0x0178]);
export function isWinAnsiText(text: string): boolean {
  for (const ch of text) {
    const code = ch.codePointAt(0)!;
    if (code === 0x09 || code === 0x0a) continue;
    if (code >= 0x20 && code <= 0x7e) continue;
    if (code >= 0xa0 && code <= 0xff) continue;
    if (WINANSI_EXTRA.has(code)) continue;
    return false;
  }
  return true;
}
const normalizeText = (text: string) => text
  .replace(/\u200b/g, '').replace(/\u00ad/g, '').replace(/\u2011/g, '-')
  .replace(/\u0001PAGE\u0001/g, '\u0001PAGE\u0001');

function hexRgb(hex: string) {
  const clean = /^[0-9A-Fa-f]{6}$/.test(hex) ? hex : '000000';
  return [0, 2, 4].map(i => parseInt(clean.slice(i, i + 2), 16) / 255);
}

function formatNumber(value: number, format: string): string {
  if (format === 'lowerLetter' || format === 'upperLetter') {
    let n = value; let out = '';
    while (n > 0) { n--; out = String.fromCharCode(97 + (n % 26)) + out; n = Math.floor(n / 26); }
    return format === 'upperLetter' ? out.toUpperCase() : out;
  }
  if (format === 'lowerRoman' || format === 'upperRoman') {
    const table: [number, string][] = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']];
    let n = value; let out = '';
    for (const [v, s] of table) while (n >= v) { out += s; n -= v; }
    return format === 'upperRoman' ? out.toUpperCase() : out;
  }
  if (format === 'decimalZero') return String(value).padStart(2, '0');
  return String(value);
}

interface Piece {
  text?: string; style: RunStyle; width: number; href?: string;
  image?: any; imageHeight?: number; placeholder?: string;
}
interface Word { pieces: Piece[]; width: number; spaceWidth: number; tab?: boolean }
interface Line { words: Word[]; width: number; height: number; maxSize: number; pageBreak?: boolean; textImageHeight?: number }

class Renderer {
  doc: any; pdfLib: any;
  fonts = new Map<string, any>();
  images = new Map<string, { image: any; width: number; height: number } | { placeholder: string }>();
  textImages = new Map<string, { image: any; width: number; height: number }>();
  pages: { page: any; section: SectionProps; firstOfSection: boolean }[] = [];
  section!: SectionProps;
  page: any;
  yTop = 0;
  fieldPage = 1; fieldTotal = 1;
  listLabels = new WeakMap<Paragraph, string>();

  constructor(private ctx: DocContext) {}

  fontFor(style: RunStyle) {
    const family = classifyFontFamily(style.font);
    const key = `${family}-${style.bold ? 'b' : ''}${style.italic ? 'i' : ''}`;
    return this.fonts.get(key);
  }
  effectiveSize(style: RunStyle) {
    let size = style.size;
    if (style.vertAlign !== 'baseline') size *= 0.65;
    if (style.smallCaps && !style.allCaps) size *= 0.85;
    return size;
  }
  displayText(text: string, style: RunStyle) {
    let out = normalizeText(text)
      .replace(/\u0001PAGE\u0001/g, String(this.fieldPage))
      .replace(/\u0001NUMPAGES\u0001/g, String(this.fieldTotal));
    if (style.allCaps || style.smallCaps) out = out.toUpperCase();
    return out;
  }
  textImageKey(text: string, style: RunStyle) {
    return [text, style.font, this.effectiveSize(style).toFixed(1), style.bold, style.italic, style.color].join('|');
  }
  pieceWidth(text: string, style: RunStyle): number {
    const size = this.effectiveSize(style);
    if (!isWinAnsiText(text)) {
      const cached = this.textImages.get(this.textImageKey(text, style));
      if (cached) return cached.width;
      return Math.max(size * 0.6, [...text].length * size * 0.55);
    }
    return this.fontFor(style).widthOfTextAtSize(text, size);
  }

  async prepare(sections: Section[]) {
    this.pdfLib = await import('pdf-lib');
    this.doc = await this.pdfLib.PDFDocument.create();
    const { StandardFonts } = this.pdfLib;
    const variants: Record<string, any> = {
      'sans-': StandardFonts.Helvetica, 'sans-b': StandardFonts.HelveticaBold,
      'sans-i': StandardFonts.HelveticaOblique, 'sans-bi': StandardFonts.HelveticaBoldOblique,
      'serif-': StandardFonts.TimesRoman, 'serif-b': StandardFonts.TimesRomanBold,
      'serif-i': StandardFonts.TimesRomanItalic, 'serif-bi': StandardFonts.TimesRomanBoldItalic,
      'mono-': StandardFonts.Courier, 'mono-b': StandardFonts.CourierBold,
      'mono-i': StandardFonts.CourierOblique, 'mono-bi': StandardFonts.CourierBoldOblique,
    };
    for (const [key, font] of Object.entries(variants)) this.fonts.set(key, await this.doc.embedFont(font));

    const allBlocks: Block[] = [];
    const collect = (blocks: Block[]) => {
      for (const block of blocks) {
        allBlocks.push(block);
        if (block.kind === 'tbl') for (const row of block.rows) for (const cell of row.cells) collect(cell.blocks);
      }
    };
    for (const section of sections) {
      collect(section.blocks);
      for (const part of [...Object.values(section.props.headers), ...Object.values(section.props.footers)]) {
        if (part) collect(part);
      }
    }
    // Embed images.
    const imageParts = new Set<string>();
    for (const block of allBlocks) {
      if (block.kind !== 'p') continue;
      for (const inline of block.inlines) if (inline.kind === 'image') imageParts.add(inline.part);
    }
    for (const part of imageParts) {
      const data = this.ctx.files.get(part);
      if (!data?.length) { this.images.set(part, { placeholder: 'Image missing from document' }); continue; }
      const ext = part.split('.').pop()?.toLowerCase() || '';
      try {
        if (ext === 'png') {
          const image = await this.doc.embedPng(data);
          this.images.set(part, { image, width: image.width, height: image.height });
        } else if (ext === 'jpg' || ext === 'jpeg') {
          const image = await this.doc.embedJpg(data);
          this.images.set(part, { image, width: image.width, height: image.height });
        } else if (typeof document !== 'undefined' && ['gif', 'bmp', 'webp'].includes(ext)) {
          const bitmap = await createImageBitmap(new Blob([data as BlobPart]));
          const canvas = document.createElement('canvas');
          canvas.width = bitmap.width; canvas.height = bitmap.height;
          canvas.getContext('2d')!.drawImage(bitmap, 0, 0);
          const png = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
          if (!png) throw new Error('image decode failed');
          const image = await this.doc.embedPng(new Uint8Array(await png.arrayBuffer()));
          this.images.set(part, { image, width: image.width, height: image.height });
        } else {
          this.images.set(part, { placeholder: `Image (${ext.toUpperCase() || 'unknown'} format) could not be converted in the browser` });
        }
      } catch {
        this.images.set(part, { placeholder: 'Image could not be converted' });
      }
    }
    // Render non-WinAnsi words with browser fonts.
    const needed = new Map<string, { text: string; style: RunStyle }>();
    for (const block of allBlocks) {
      if (block.kind !== 'p') continue;
      for (const inline of block.inlines) {
        if (inline.kind !== 'text') continue;
        for (const word of this.displayText(inline.text, inline.style).split(/\s+/)) {
          if (word && !isWinAnsiText(word)) {
            needed.set(this.textImageKey(word, inline.style), { text: word, style: inline.style });
          }
        }
      }
    }
    if (needed.size) {
      if (typeof document === 'undefined') {
        throw new Error('This document contains characters (such as Urdu or Arabic) that need browser font rendering. Open this tool in a web browser to convert it.');
      }
      for (const [key, { text, style }] of needed) {
        const size = this.effectiveSize(style);
        const scale = 4;
        const canvas = document.createElement('canvas');
        const measure = canvas.getContext('2d')!;
        const family = classifyFontFamily(style.font) === 'serif'
          ? `"${style.font}", "Noto Nastaliq Urdu", "Noto Naskh Arabic", serif`
          : `"${style.font}", "Noto Nastaliq Urdu", "Noto Naskh Arabic", "Segoe UI", sans-serif`;
        const fontSpec = `${style.italic ? 'italic ' : ''}${style.bold ? '700 ' : '400 '}${size * scale}px ${family}`;
        measure.font = fontSpec;
        const width = Math.max(1, measure.measureText(text).width / scale);
        const height = size * (/[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/.test(text) ? 2.1 : 1.5);
        canvas.width = Math.ceil(width * scale) + 8;
        canvas.height = Math.ceil(height * scale);
        const context = canvas.getContext('2d')!;
        context.font = fontSpec;
        context.fillStyle = '#' + style.color;
        context.textBaseline = 'middle';
        context.fillText(text, 4, canvas.height / 2);
        const png = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
        if (!png) throw new Error('Could not render some characters in this document.');
        const image = await this.doc.embedPng(new Uint8Array(await png.arrayBuffer()));
        this.textImages.set(key, { image, width: canvas.width / scale, height });
      }
    }
    // Assign list labels in document order (measuring must not advance counters).
    const assign = (blocks: Block[]) => {
      for (const block of blocks) {
        if (block.kind === 'tbl') {
          for (const row of block.rows) for (const cell of row.cells) assign(cell.blocks);
          continue;
        }
        const { numId, numLevel } = block.style;
        if (numId === undefined || numId === 0) continue;
        const level = this.ctx.numbering.get(numId)?.get(numLevel);
        if (!level || level.format === 'none') continue;
        if (level.format === 'bullet') {
          this.listLabels.set(block, (level.text || '•').replace(/[\u0000-\u001f\ue000-\uf8ff]/g, '•'));
          continue;
        }
        const key = `${numId}:${numLevel}`;
        const next = (this.ctx.counters.get(key) ?? level.start - 1) + 1;
        this.ctx.counters.set(key, next);
        for (const counterKey of [...this.ctx.counters.keys()]) {
          const [id, lvl] = counterKey.split(':').map(Number);
          if (id === numId && lvl > numLevel) this.ctx.counters.delete(counterKey);
        }
        let label = level.text || `%${numLevel + 1}.`;
        label = label.replace(/%(\d+)/g, (_, n) => {
          const lvl = Number(n) - 1;
          const lvlDef = this.ctx.numbering.get(numId)?.get(lvl);
          const value = this.ctx.counters.get(`${numId}:${lvl}`) ?? lvlDef?.start ?? 1;
          return formatNumber(value, lvlDef?.format || 'decimal');
        });
        this.listLabels.set(block, label);
      }
    };
    for (const section of sections) assign(section.blocks);
  }

  newPage(firstOfSection = false) {
    this.page = this.doc.addPage([this.section.pageWidth, this.section.pageHeight]);
    this.pages.push({ page: this.page, section: this.section, firstOfSection });
    this.yTop = this.section.marginTop;
  }
  contentWidth() { return this.section.pageWidth - this.section.marginLeft - this.section.marginRight; }
  bottomLimit() { return this.section.pageHeight - this.section.marginBottom; }

  tokenize(paragraph: Paragraph, availWidth: number): Word[] {
    const words: Word[] = [];
    let pendingSpace = 0;
    let current: Word | null = null;
    const flush = () => { if (current) { words.push(current); current = null; } };
    const addPiece = (piece: Piece) => {
      if (!current) current = { pieces: [], width: 0, spaceWidth: pendingSpace };
      current.pieces.push(piece);
      current.width += piece.width;
      pendingSpace = 0;
    };
    for (const inline of paragraph.inlines) {
      if (inline.kind === 'tab') {
        flush();
        words.push({ pieces: [], width: 0, spaceWidth: 0, tab: true });
        pendingSpace = 0;
      } else if (inline.kind === 'break') {
        flush();
        words.push({ pieces: [], width: 0, spaceWidth: 0, tab: false });
        (words[words.length - 1] as any).breakType = inline.type;
        pendingSpace = 0;
      } else if (inline.kind === 'image') {
        const embedded = this.images.get(inline.part);
        let width = inline.width;
        let height = inline.height;
        if (width > availWidth && width > 0) { height *= availWidth / width; width = availWidth; }
        if (embedded && 'image' in embedded) {
          addPiece({ style: paragraph.markStyle, width, image: embedded.image, imageHeight: height });
        } else {
          const label = embedded && 'placeholder' in embedded ? embedded.placeholder : 'Image could not be converted';
          addPiece({ style: paragraph.markStyle, width: Math.min(availWidth, Math.max(width, 180)), imageHeight: Math.max(height, 36), placeholder: label });
        }
      } else {
        const text = this.displayText(inline.text, inline.style);
        for (const token of text.match(/\s+|[^\s]+/g) || []) {
          if (/^\s+$/.test(token)) {
            flush();
            pendingSpace = this.pieceWidth(' ', inline.style) * Math.max(1, token.replace(/\t/g, '    ').length);
          } else if (!isWinAnsiText(token)) {
            const cached = this.textImages.get(this.textImageKey(token, inline.style));
            addPiece({
              text: token, style: inline.style, href: inline.href,
              width: cached?.width ?? this.pieceWidth(token, inline.style),
              image: cached?.image, imageHeight: cached?.height,
            });
          } else {
            // Split very long words so they can wrap instead of overflowing.
            let rest = token;
            while (rest) {
              const width = this.pieceWidth(rest, inline.style);
              if (width <= availWidth || rest.length === 1) {
                addPiece({ text: rest, style: inline.style, href: inline.href, width });
                break;
              }
              let cut = rest.length - 1;
              while (cut > 1 && this.pieceWidth(rest.slice(0, cut), inline.style) > availWidth) cut--;
              addPiece({ text: rest.slice(0, cut), style: inline.style, href: inline.href, width: this.pieceWidth(rest.slice(0, cut), inline.style) });
              flush();
              pendingSpace = 0;
              rest = rest.slice(cut);
            }
          }
        }
      }
    }
    flush();
    return words;
  }

  layoutParagraph(paragraph: Paragraph, availWidth: number): Line[] {
    const style = paragraph.style;
    const words = this.tokenize(paragraph, Math.max(40, availWidth - style.indentLeft - style.indentRight));
    const lines: Line[] = [];
    let lineWords: Word[] = [];
    let lineWidth = 0;
    const lineAvail = (first: boolean) => Math.max(40,
      availWidth - style.indentLeft - style.indentRight
      - (first ? style.firstLine - (style.numId !== undefined ? 0 : style.hanging) : 0));
    const finishLine = () => {
      const maxSize = Math.max(paragraph.markStyle.size,
        ...lineWords.flatMap(w => w.pieces.map(p => p.style.size)));
      const imageHeight = Math.max(0, ...lineWords.flatMap(w => w.pieces.map(p => p.imageHeight || 0)));
      const textImageHeight = Math.max(0, ...lineWords.flatMap(w => w.pieces.filter(p => p.text).map(p => p.imageHeight || 0)));
      let height = style.lineExact ?? Math.max(maxSize * (style.lineMultiple ?? 1.15), imageHeight);
      if (style.lineAtLeast) height = Math.max(height, style.lineAtLeast);
      lines.push({ words: lineWords, width: lineWidth, height, maxSize, textImageHeight });
      lineWords = []; lineWidth = 0;
    };
    for (const word of words) {
      const breakType = (word as any).breakType as string | undefined;
      if (breakType) {
        finishLine();
        if (breakType === 'page') lines.push({ words: [], width: 0, height: 0, maxSize: 0, pageBreak: true });
        continue;
      }
      if (word.tab) {
        const stops = style.tabStops.length ? style.tabStops.map(t => t.pos) : [36, 72, 108, 144, 180, 216, 252, 288, 324, 360, 396, 432, 468];
        const current = lineWidth + style.indentLeft;
        const next = stops.find(stop => stop > current + 2) ?? current + 36;
        const tabWord: Word = { pieces: [], width: Math.max(0, next - current), spaceWidth: 0, tab: true };
        if (lineWords.length && lineWidth + tabWord.width > lineAvail(lines.length === 0)) finishLine();
        lineWords.push(tabWord);
        lineWidth += tabWord.width;
        continue;
      }
      const needed = (lineWords.length ? word.spaceWidth : 0) + word.width;
      if (lineWords.length && lineWidth + needed > lineAvail(lines.length === 0)) {
        finishLine();
        lineWords = [word];
        lineWidth = word.width;
      } else {
        lineWords.push(word);
        lineWidth += needed;
      }
    }
    if (lineWords.length || !lines.length) finishLine();
    return lines;
  }

  measureParagraph(paragraph: Paragraph, availWidth: number): number {
    const lines = this.layoutParagraph(paragraph, availWidth);
    return paragraph.style.spaceBefore + paragraph.style.spaceAfter
      + lines.reduce((sum, line) => sum + line.height, 0);
  }

  drawLine(paragraph: Paragraph, line: Line, x: number, availWidth: number, yTop: number, isFirst: boolean, isLast: boolean) {
    const style = paragraph.style;
    const { rgb } = this.pdfLib;
    let textX = x + style.indentLeft;
    if (isFirst && style.numId === undefined) textX += style.firstLine - style.hanging;
    const innerWidth = availWidth - style.indentLeft - style.indentRight
      - (isFirst && style.numId === undefined ? style.firstLine - style.hanging : 0);
    let startX = textX;
    let extraPerSpace = 0;
    const words = style.rtl ? [...line.words].reverse() : line.words;
    if (style.align === 'center') startX += Math.max(0, (innerWidth - line.width) / 2);
    else if (style.align === 'right') startX += Math.max(0, innerWidth - line.width);
    else if (style.align === 'justify' && !isLast && line.words.length > 1) {
      const spaces = line.words.slice(1).reduce((sum, w) => sum + (w.spaceWidth ? 1 : 0), 0);
      if (spaces) extraPerSpace = Math.max(0, innerWidth - line.width) / spaces;
    }
    const ascent = Math.max(line.maxSize * 0.85,
      (line.textImageHeight || 0) / 2 + line.maxSize * 0.35);
    const baseline = this.section.pageHeight - yTop - ascent;
    let cursor = startX;
    words.forEach((word, wordIndex) => {
      if (wordIndex > 0) cursor += (style.rtl ? words[wordIndex - 1].spaceWidth : word.spaceWidth) + (word.spaceWidth ? extraPerSpace : 0);
      if (word.tab) { cursor += word.width; return; }
      for (const piece of word.pieces) {
        const size = this.effectiveSize(piece.style);
        let pieceBaseline = baseline;
        if (piece.style.vertAlign === 'superscript') pieceBaseline += size * 0.45;
        if (piece.style.vertAlign === 'subscript') pieceBaseline -= size * 0.25;
        if (piece.style.highlight) {
          const [r, g, b] = hexRgb(piece.style.highlight);
          this.page.drawRectangle({
            x: cursor, y: pieceBaseline - size * 0.22, width: piece.width, height: size * 1.15,
            color: rgb(r, g, b),
          });
        }
        if (piece.image) {
          const height = piece.imageHeight || size * 1.5;
          const imageY = piece.text
            ? pieceBaseline - height / 2 + size * 0.35
            : this.section.pageHeight - yTop - height;
          this.page.drawImage(piece.image, { x: cursor, y: imageY, width: piece.width, height });
        } else if (piece.placeholder) {
          const height = piece.imageHeight || 36;
          const boxY = this.section.pageHeight - yTop - height;
          this.page.drawRectangle({ x: cursor, y: boxY, width: piece.width, height, borderColor: rgb(0.7, 0.7, 0.7), borderWidth: 0.75, color: rgb(0.96, 0.96, 0.96) });
          const label = piece.placeholder;
          const labelSize = 8;
          const font = this.fonts.get('sans-');
          const labelWidth = Math.min(piece.width - 8, font.widthOfTextAtSize(label, labelSize));
          this.page.drawText(label, {
            x: cursor + Math.max(4, (piece.width - labelWidth) / 2), y: boxY + height / 2 - 3,
            size: labelSize, font, color: rgb(0.4, 0.4, 0.4), maxWidth: piece.width - 8,
          });
        } else if (piece.text) {
          const [r, g, b] = hexRgb(piece.style.color);
          this.page.drawText(piece.text, {
            x: cursor, y: pieceBaseline, size, font: this.fontFor(piece.style), color: rgb(r, g, b),
          });
        }
        if (piece.style.underline && piece.width) {
          const [r, g, b] = hexRgb(piece.style.color);
          this.page.drawLine({
            start: { x: cursor, y: pieceBaseline - size * 0.14 },
            end: { x: cursor + piece.width, y: pieceBaseline - size * 0.14 },
            thickness: Math.max(0.5, size / 16), color: rgb(r, g, b),
          });
        }
        if (piece.style.strike && piece.width) {
          const [r, g, b] = hexRgb(piece.style.color);
          this.page.drawLine({
            start: { x: cursor, y: pieceBaseline + size * 0.3 },
            end: { x: cursor + piece.width, y: pieceBaseline + size * 0.3 },
            thickness: Math.max(0.5, size / 16), color: rgb(r, g, b),
          });
        }
        if (piece.href && /^https?:\/\//i.test(piece.href)) this.addLink(cursor, pieceBaseline, piece.width, size, piece.href);
        cursor += piece.width;
      }
    });
  }

  addLink(x: number, baseline: number, width: number, size: number, href: string) {
    try {
      const { PDFName, PDFString } = this.pdfLib;
      const annot = this.doc.context.obj({
        Type: 'Annot', Subtype: 'Link',
        Rect: [x, baseline - size * 0.25, x + width, baseline + size],
        Border: [0, 0, 0],
        A: { Type: 'Action', S: 'URI', URI: PDFString.of(href) },
      });
      const existing = this.page.node.get(PDFName.of('Annots'));
      const annots = existing ? [...existing.asArray(), annot] : [annot];
      this.page.node.set(PDFName.of('Annots'), this.doc.context.obj(annots));
    } catch { /* link annotation is best-effort */ }
  }

  drawParagraph(paragraph: Paragraph, x: number, availWidth: number, flow: boolean): number {
    const style = paragraph.style;
    const lines = this.layoutParagraph(paragraph, availWidth);
    let y = this.yTop + (flow ? style.spaceBefore : 0);
    if (flow && style.pageBreakBefore && this.yTop > this.section.marginTop + 1) {
      this.newPage();
      y = this.yTop;
    }
    const startY = y;
    const label = this.listLabels.get(paragraph);
    lines.forEach((line, index) => {
      if (line.pageBreak) {
        if (flow) { this.newPage(); y = this.yTop; }
        return;
      }
      if (flow && y + line.height > this.bottomLimit() && y > this.section.marginTop + 1) {
        this.newPage();
        y = this.yTop;
      }
      if (style.shading) {
        const [r, g, b] = hexRgb(style.shading);
        this.page.drawRectangle({
          x: x + style.indentLeft, y: this.section.pageHeight - y - line.height,
          width: availWidth - style.indentLeft - style.indentRight, height: line.height,
          color: this.pdfLib.rgb(r, g, b),
        });
      }
      if (index === 0 && label) {
        const labelStyle = paragraph.markStyle;
        const labelX = x + style.indentLeft - style.hanging;
        const baseline = this.section.pageHeight - y - Math.max(line.maxSize * 0.85, (line.textImageHeight || 0) / 2 + line.maxSize * 0.35);
        if (isWinAnsiText(label)) {
          const [r, g, b] = hexRgb(labelStyle.color);
          this.page.drawText(label, {
            x: labelX, y: baseline, size: this.effectiveSize(labelStyle),
            font: this.fontFor(labelStyle), color: this.pdfLib.rgb(r, g, b),
          });
        }
      }
      this.drawLine(paragraph, line, x, availWidth, y, index === 0, index === lines.length - 1);
      y += line.height;
    });
    if (style.borderBottom) {
      const [r, g, b] = hexRgb(style.borderBottom.color);
      this.page.drawLine({
        start: { x: x + style.indentLeft, y: this.section.pageHeight - y - 2 },
        end: { x: x + availWidth - style.indentRight, y: this.section.pageHeight - y - 2 },
        thickness: style.borderBottom.width, color: this.pdfLib.rgb(r, g, b),
      });
      y += 4;
    }
    const consumed = (y - startY) + (flow ? style.spaceBefore + style.spaceAfter : 0);
    if (flow) this.yTop = y + style.spaceAfter;
    return consumed;
  }

  columnWidths(table: Table, availWidth: number): number[] {
    const grid = [...table.grid];
    const known = grid.reduce((sum, w) => sum + w, 0);
    const zeros = grid.filter(w => !w).length;
    const filled = grid.map(w => w || (zeros ? Math.max(36, (availWidth - known) / zeros) : 36));
    const total = filled.reduce((sum, w) => sum + w, 0);
    if (total > availWidth) return filled.map(w => w * availWidth / total);
    return filled;
  }

  measureBlocks(blocks: Block[], availWidth: number): number {
    return blocks.reduce((sum, block) => sum + (block.kind === 'p'
      ? this.measureParagraph(block, availWidth)
      : this.measureTable(block, availWidth)), 0);
  }

  rowHeights(table: Table, widths: number[]): number[] {
    return table.rows.map(row => {
      let col = 0;
      let height = row.height || 0;
      for (const cell of row.cells) {
        const cellWidth = widths.slice(col, col + cell.gridSpan).reduce((sum, w) => sum + w, 0);
        col += cell.gridSpan;
        if (cell.vMerge === 'continue') continue;
        const inner = Math.max(20, cellWidth - table.cellMargins.left - table.cellMargins.right);
        const content = this.measureBlocks(cell.blocks, inner)
          + table.cellMargins.top + table.cellMargins.bottom;
        height = Math.max(height, content);
      }
      return Math.max(height, 14);
    });
  }

  measureTable(table: Table, availWidth: number): number {
    const widths = this.columnWidths(table, availWidth - table.indent);
    return this.rowHeights(table, widths).reduce((sum, h) => sum + h, 0) + 6;
  }

  drawBorderLine(x1: number, yTop1: number, x2: number, yTop2: number, border: Border | null | undefined) {
    if (!border) return;
    const [r, g, b] = hexRgb(border.color);
    this.page.drawLine({
      start: { x: x1, y: this.section.pageHeight - yTop1 },
      end: { x: x2, y: this.section.pageHeight - yTop2 },
      thickness: border.width, color: this.pdfLib.rgb(r, g, b),
      dashArray: border.style === 'dashed' ? [4, 3] : border.style === 'dotted' ? [1, 2] : undefined,
    });
  }

  drawTable(table: Table, x: number, availWidth: number, flow: boolean): number {
    const widths = this.columnWidths(table, availWidth - table.indent);
    const tableWidth = widths.reduce((sum, w) => sum + w, 0);
    let tableX = x + table.indent;
    if (table.align === 'center') tableX = x + Math.max(0, (availWidth - tableWidth) / 2);
    else if (table.align === 'right') tableX = x + Math.max(0, availWidth - tableWidth);
    const heights = this.rowHeights(table, widths);
    const headerRows = table.rows.map((row, i) => row.header ? i : -1).filter(i => i >= 0);
    const startY = this.yTop;
    let y = this.yTop;
    let firstRowOnPage = true;

    const drawRow = (rowIndex: number, rowY: number) => {
      const row = table.rows[rowIndex];
      const rowHeight = heights[rowIndex];
      let col = 0;
      let cellX = tableX;
      row.cells.forEach(cell => {
        const cellWidth = widths.slice(col, col + cell.gridSpan).reduce((sum, w) => sum + w, 0);
        const isContinue = cell.vMerge === 'continue';
        let spanHeight = rowHeight;
        if (cell.vMerge === 'restart') {
          for (let r = rowIndex + 1; r < table.rows.length; r++) {
            let c2 = 0; let continues = false;
            for (const other of table.rows[r].cells) {
              if (c2 === col && other.vMerge === 'continue') continues = true;
              c2 += other.gridSpan;
            }
            if (!continues) break;
            spanHeight += heights[r];
          }
        }
        const shading = cell.shading || table.shading;
        if (shading && !isContinue) {
          const [r, g, b] = hexRgb(shading);
          this.page.drawRectangle({
            x: cellX, y: this.section.pageHeight - rowY - spanHeight,
            width: cellWidth, height: spanHeight, color: this.pdfLib.rgb(r, g, b),
          });
        }
        if (!isContinue) {
          const innerWidth = Math.max(20, cellWidth - table.cellMargins.left - table.cellMargins.right);
          const contentHeight = this.measureBlocks(cell.blocks, innerWidth);
          let offset = table.cellMargins.top;
          if (cell.vAlign === 'center') offset = Math.max(0, (spanHeight - contentHeight) / 2);
          else if (cell.vAlign === 'bottom') offset = Math.max(0, spanHeight - contentHeight - table.cellMargins.bottom);
          const savedY = this.yTop;
          this.yTop = rowY + offset;
          this.drawBlocks(cell.blocks, cellX + table.cellMargins.left, innerWidth, false);
          this.yTop = savedY;
        }
        // Borders: cell override, else table inside/outside.
        const topBorder = cell.borders.top !== undefined ? cell.borders.top
          : rowIndex === 0 ? table.borders.top : table.borders.insideH;
        const bottomBorder = cell.borders.bottom !== undefined ? cell.borders.bottom
          : rowIndex === table.rows.length - 1 ? table.borders.bottom : table.borders.insideH;
        const leftBorder = cell.borders.left !== undefined ? cell.borders.left
          : col === 0 ? table.borders.left : table.borders.insideV;
        const rightBorder = cell.borders.right !== undefined ? cell.borders.right
          : col + cell.gridSpan >= widths.length ? table.borders.right : table.borders.insideV;
        if (!isContinue) this.drawBorderLine(cellX, rowY, cellX + cellWidth, rowY, topBorder);
        this.drawBorderLine(cellX, rowY + rowHeight, cellX + cellWidth, rowY + rowHeight, bottomBorder);
        this.drawBorderLine(cellX, rowY, cellX, rowY + rowHeight, leftBorder);
        this.drawBorderLine(cellX + cellWidth, rowY, cellX + cellWidth, rowY + rowHeight, rightBorder);
        col += cell.gridSpan;
        cellX += cellWidth;
      });
    };

    table.rows.forEach((row, rowIndex) => {
      const rowHeight = heights[rowIndex];
      if (flow && !firstRowOnPage && y + rowHeight > this.bottomLimit()) {
        this.newPage();
        y = this.yTop;
        firstRowOnPage = true;
        for (const headerIndex of headerRows) {
          if (headerIndex === rowIndex) continue;
          drawRow(headerIndex, y);
          y += heights[headerIndex];
        }
      }
      drawRow(rowIndex, y);
      y += rowHeight;
      firstRowOnPage = false;
    });
    if (flow) this.yTop = y + 6;
    return y - startY + 6;
  }

  drawBlocks(blocks: Block[], x: number, availWidth: number, flow: boolean) {
    blocks.forEach((block, index) => {
      if (!flow) {
        // Inside a table cell / header: no page breaks, yTop advances locally.
        if (block.kind === 'p') {
          const consumed = this.drawParagraph(block, x, availWidth, false);
          this.yTop += consumed + block.style.spaceBefore + block.style.spaceAfter;
        } else {
          const start = this.yTop;
          this.drawTable(block, x, availWidth, false);
          this.yTop = start + this.measureTable(block, availWidth);
        }
        return;
      }
      if (block.kind === 'p' && block.style.keepNext && index + 1 < blocks.length) {
        const needed = this.measureParagraph(block, availWidth) + 18;
        if (this.yTop + needed > this.bottomLimit() && this.yTop > this.section.marginTop + 1) this.newPage();
      }
      if (block.kind === 'p') this.drawParagraph(block, x, availWidth, true);
      else this.drawTable(block, x, availWidth, true);
    });
  }

  async render(sections: Section[]): Promise<Uint8Array> {
    await this.prepare(sections);
    sections.forEach((section, sectionIndex) => {
      this.section = section.props;
      if (sectionIndex === 0) this.newPage(true);
      else if (section.props.breakType === 'continuous'
        && this.pages[this.pages.length - 1].section.pageWidth === section.props.pageWidth
        && this.pages[this.pages.length - 1].section.pageHeight === section.props.pageHeight) {
        // Continue on the same page with the new section's margins.
        this.pages[this.pages.length - 1].section = section.props;
      } else this.newPage(true);
      this.drawBlocks(section.blocks, section.props.marginLeft, this.contentWidth(), true);
    });
    // Stamp headers/footers now that the total page count is known.
    this.fieldTotal = this.pages.length;
    const sectionFirstPage = new Map<SectionProps, number>();
    this.pages.forEach((entry, index) => {
      if (entry.firstOfSection && !sectionFirstPage.has(entry.section)) sectionFirstPage.set(entry.section, index);
    });
    this.pages.forEach((entry, index) => {
      this.page = entry.page;
      this.section = entry.section;
      this.fieldPage = index + 1;
      const isFirst = entry.firstOfSection;
      const isEven = (index + 1) % 2 === 0;
      const header = (isFirst && entry.section.titlePage && entry.section.headers.first)
        || (isEven && entry.section.headers.even) || entry.section.headers.default;
      const footer = (isFirst && entry.section.titlePage && entry.section.footers.first)
        || (isEven && entry.section.footers.even) || entry.section.footers.default;
      const width = this.contentWidth();
      if (header?.length) {
        this.yTop = entry.section.headerDist;
        this.drawBlocks(header, entry.section.marginLeft, width, false);
      }
      if (footer?.length) {
        const height = this.measureBlocks(footer, width);
        this.yTop = entry.section.pageHeight - entry.section.footerDist - height;
        this.drawBlocks(footer, entry.section.marginLeft, width, false);
      }
    });
    const coreXml = xmlText(this.ctx.files, 'docProps/core.xml');
    if (coreXml) {
      const core = parseXml(coreXml);
      const title = kid(core, 'title')?.text.trim();
      const creator = kid(core, 'creator')?.text.trim();
      if (title) this.doc.setTitle(title);
      if (creator) this.doc.setAuthor(creator);
    }
    this.doc.setProducer('ToolsCresta Word to PDF');
    return this.doc.save({ useObjectStreams: false });
  }
}

export async function convertDocxBytesToPdfBlob(bytes: ArrayBuffer): Promise<Blob> {
  if (bytes.byteLength === 0) throw new Error('This Word file is empty. Choose a .docx file with content.');
  const files = await unzipDocx(bytes);
  const ctx: DocContext = {
    files,
    styles: new Map(),
    docDefaultRun: {},
    docDefaultPara: {},
    themeColors: {},
    themeFonts: { major: 'Calibri Light', minor: 'Calibri' },
    numbering: new Map(),
    counters: new Map(),
  };
  parseTheme(files, ctx);
  parseStyles(files, ctx);
  parseNumbering(files, ctx);
  const sections = parseDocument(ctx);
  if (!hasVisibleContent(sections)) {
    throw new Error('No readable content found in this Word document. Add some text, a table or an image, then convert again.');
  }
  const renderer = new Renderer(ctx);
  const output = await renderer.render(sections);
  if (!output.length) throw new Error('Conversion produced an empty PDF. Please try another document.');
  return new Blob([output as BlobPart], { type: 'application/pdf' });
}
