/**
 * PowerPoint tools, entirely in the browser:
 *  - PDF to PowerPoint: each PDF page rendered to a slide image, with the
 *    page's selectable text optionally added as an editable text box.
 *  - PowerPoint to PDF: slide text and pictures read from the .pptx
 *    package and laid out as PDF pages (honest limits in the UI copy).
 *  - Extract Images from PDF: embedded images pulled out at their stored
 *    resolution and downloaded singly or as a ZIP.
 * No file is uploaded for any of the three.
 */
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { validatePdfBytes } from './pdf';
import { createZip } from './splitPdf';
import { baseName } from './pdfToJpg';

export const PPT_MAX_BYTES = 25 * 1024 * 1024;
export const PPT_MAX_PAGES = 200;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const enc = (s: string) => new TextEncoder().encode(s);

async function loadPdf(name: string, bytes: Uint8Array) {
  const v = validatePdfBytes(bytes, PPT_MAX_BYTES);
  if (!v.valid) throw new Error(`${name}: ${v.error || 'Not a valid PDF file.'}`);
  const pdfjs = await import('pdfjs-dist');
  const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  try {
    return await pdfjs.getDocument({ data: bytes.slice(), useSystemFonts: true }).promise;
  } catch {
    throw new Error(`${name}: this PDF is damaged or password-protected. Remove the password first, then try again.`);
  }
}

// ---------------------------------------------------------------- PPTX write
export interface SlidePage { image: Uint8Array; width: number; height: number; text: string }

const THEME = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="ToolsCresta"><a:themeElements><a:clrScheme name="ToolsCresta"><a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="1F3864"/></a:dk2><a:lt2><a:srgbClr val="D9E2F3"/></a:lt2><a:accent1><a:srgbClr val="059669"/></a:accent1><a:accent2><a:srgbClr val="ED7D31"/></a:accent2><a:accent3><a:srgbClr val="A5A5A5"/></a:accent3><a:accent4><a:srgbClr val="FFC000"/></a:accent4><a:accent5><a:srgbClr val="5B9BD5"/></a:accent5><a:accent6><a:srgbClr val="70AD47"/></a:accent6><a:hlink><a:srgbClr val="0563C1"/></a:hlink><a:folHlink><a:srgbClr val="954F72"/></a:folHlink></a:clrScheme><a:fontScheme name="ToolsCresta"><a:majorFont><a:latin typeface="Calibri"/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/></a:minorFont></a:fontScheme><a:fmtScheme name="ToolsCresta"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;

const MASTER = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle><a:lvl1pPr><a:defRPr sz="3200"/></a:lvl1pPr></p:titleStyle><p:bodyStyle><a:lvl1pPr><a:defRPr sz="1800"/></a:lvl1pPr></p:bodyStyle><p:otherStyle><a:lvl1pPr><a:defRPr sz="1800"/></a:lvl1pPr></p:otherStyle></p:txStyles></p:sldMaster>`;

const LAYOUT = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank" preserve="1"><p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;

const rels = (items: [string, string, string][]) =>
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${items.map(([id, type, target]) => `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/>`).join('')}</Relationships>`;

/** Build a real .pptx: one slide per page image, optional editable text box. */
export function buildPptx(pages: SlidePage[], withText: boolean): Uint8Array {
  const W = 12192000, H = 6858000; // 13.333 x 7.5 in
  const files: { name: string; data: Uint8Array }[] = [];
  const overrides = [
    '/ppt/presentation.xml|application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml',
    '/ppt/slideMasters/slideMaster1.xml|application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml',
    '/ppt/slideLayouts/slideLayout1.xml|application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml',
    '/ppt/theme/theme1.xml|application/vnd.openxmlformats-officedocument.theme+xml',
    ...pages.map((_, i) => `/ppt/slides/slide${i + 1}.xml|application/vnd.openxmlformats-officedocument.presentationml.slide+xml`)
  ];
  files.push({ name: '[Content_Types].xml', data: enc(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/>${overrides.map(o => { const [p, t] = o.split('|'); return `<Override PartName="${p}" ContentType="${t}"/>`; }).join('')}</Types>`) });
  files.push({ name: '_rels/.rels', data: enc(rels([['rId1', 'officeDocument', 'ppt/presentation.xml']])) });
  files.push({
    name: 'ppt/presentation.xml',
    data: enc(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${pages.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`).join('')}</p:sldIdLst><p:sldSz cx="${W}" cy="${H}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`)
  });
  files.push({
    name: 'ppt/_rels/presentation.xml.rels',
    data: enc(rels([['rId1', 'slideMaster', 'slideMasters/slideMaster1.xml'], ...pages.map((_, i): [string, string, string] => [`rId${i + 2}`, 'slide', `slides/slide${i + 1}.xml`])]))
  });
  files.push({ name: 'ppt/slideMasters/slideMaster1.xml', data: enc(MASTER) });
  files.push({ name: 'ppt/slideMasters/_rels/slideMaster1.xml.rels', data: enc(rels([['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'], ['rId2', 'theme', '../theme/theme1.xml']])) });
  files.push({ name: 'ppt/slideLayouts/slideLayout1.xml', data: enc(LAYOUT) });
  files.push({ name: 'ppt/slideLayouts/_rels/slideLayout1.xml.rels', data: enc(rels([['rId1', 'slideMaster', '../slideMasters/slideMaster1.xml']])) });
  files.push({ name: 'ppt/theme/theme1.xml', data: enc(THEME) });

  pages.forEach((page, i) => {
    const imgW = withText ? Math.round(W * 0.68) : W;
    // Fit page image inside its area, centred, keeping aspect.
    const scale = Math.min(imgW / page.width, H / page.height);
    const cw = Math.round(page.width * scale), ch = Math.round(page.height * scale);
    const cx = Math.round((imgW - cw) / 2), cy = Math.round((H - ch) / 2);
    const paragraphs = page.text.split(/\n+/).map(l => l.trim()).filter(Boolean).slice(0, 60)
      .map(l => `<a:p><a:r><a:rPr lang="en-GB" sz="1200"/><a:t>${esc(l.slice(0, 500))}</a:t></a:r></a:p>`).join('');
    const textBox = withText && paragraphs ? `<p:sp><p:nvSpPr><p:cNvPr id="3" name="Page text"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${imgW + 182880}" y="274320"/><a:ext cx="${W - imgW - 365760}" cy="${H - 548640}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr wrap="square"><a:normAutofit/></a:bodyPr><a:lstStyle/>${paragraphs}</p:txBody></p:sp>` : '';
    files.push({
      name: `ppt/slides/slide${i + 1}.xml`,
      data: enc(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr><p:pic><p:nvPicPr><p:cNvPr id="2" name="Page ${i + 1}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="${cx}" y="${cy}"/><a:ext cx="${cw}" cy="${ch}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>${textBox}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`)
    });
    files.push({ name: `ppt/slides/_rels/slide${i + 1}.xml.rels`, data: enc(rels([['rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'], ['rId2', 'image', `../media/image${i + 1}.jpeg`]])) });
    files.push({ name: `ppt/media/image${i + 1}.jpeg`, data: page.image });
  });
  return createZip(files);
}

export interface PdfToPptxResult { data: Uint8Array; fileName: string; slideCount: number }

export async function convertPdfToPowerpoint(
  name: string, bytes: Uint8Array, withText: boolean,
  onProgress?: (done: number, total: number) => void
): Promise<PdfToPptxResult> {
  const doc = await loadPdf(name, bytes);
  const total = doc.numPages;
  if (total === 0 || total > PPT_MAX_PAGES) {
    await doc.loadingTask.destroy();
    throw new Error(total === 0 ? `${name}: this PDF has no pages.` : `${name}: this PDF has ${total} pages. PDF to PowerPoint supports up to ${PPT_MAX_PAGES} pages at a time.`);
  }
  const pages: SlidePage[] = [];
  try {
    for (let p = 1; p <= total; p++) {
      const page = await doc.getPage(p);
      const viewport = page.getViewport({ scale: 2 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Your browser could not create an image canvas.');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: ctx, viewport } as never).promise;
      const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/jpeg', 0.88));
      if (!blob) throw new Error(`Page ${p} could not be rendered.`);
      let text = '';
      if (withText) {
        const content = await page.getTextContent();
        let lastY: number | null = null;
        for (const item of content.items) {
          if (!('str' in item)) continue;
          const y = Math.round(item.transform[5]);
          if (lastY !== null && Math.abs(y - lastY) > 2) text += '\n';
          text += item.str + ' ';
          lastY = y;
        }
      }
      pages.push({ image: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height, text: text.trim() });
      onProgress?.(p, total);
    }
  } finally { await doc.loadingTask.destroy(); }
  return { data: buildPptx(pages, withText), fileName: `${baseName(name)}.pptx`, slideCount: total };
}

// ----------------------------------------------------------------- PPTX read
async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function unzipPackage(bytes: Uint8Array, fileName: string, kind: string): Promise<Map<string, Uint8Array>> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 22 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    throw new Error(`${fileName}: this is not a ${kind} file.`);
  }
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd === -1) throw new Error(`${fileName}: this ${kind} file is damaged. Re-save it and try again.`);
  const count = view.getUint16(eocd + 10, true);
  let offset = view.getUint32(eocd + 16, true);
  const files = new Map<string, Uint8Array>();
  let total = 0;
  for (let n = 0; n < count; n++) {
    if (offset + 46 > bytes.length || view.getUint32(offset, true) !== 0x02014b50) break;
    const method = view.getUint16(offset + 10, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const uncompressedSize = view.getUint32(offset + 24, true);
    const nameLen = view.getUint16(offset + 28, true);
    const extraLen = view.getUint16(offset + 30, true);
    const commentLen = view.getUint16(offset + 32, true);
    const localOffset = view.getUint32(offset + 42, true);
    const entryName = new TextDecoder().decode(bytes.subarray(offset + 46, offset + 46 + nameLen));
    total += uncompressedSize;
    if (total > 250 * 1024 * 1024) throw new Error(`${fileName}: expands to more than 250 MB and is too large for browser conversion.`);
    if (localOffset + 30 <= bytes.length && view.getUint32(localOffset, true) === 0x04034b50) {
      const localNameLen = view.getUint16(localOffset + 26, true);
      const localExtraLen = view.getUint16(localOffset + 28, true);
      const start = localOffset + 30 + localNameLen + localExtraLen;
      const data = bytes.subarray(start, start + compressedSize);
      try {
        files.set(entryName, method === 0 ? new Uint8Array(data) : method === 8 ? await inflateRaw(data) : new Uint8Array());
      } catch {
        throw new Error(`${fileName}: this ${kind} file is damaged and could not be opened.`);
      }
    }
    offset += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

const unesc = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, '&');

/** Text paragraphs of one slide, in document order. */
export function slideParagraphs(slideXml: string): string[] {
  const paragraphs: string[] = [];
  for (const p of slideXml.matchAll(/<a:p>([\s\S]*?)<\/a:p>/g)) {
    const runs = [...p[1].matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)].map(m => unesc(m[1]));
    const line = runs.join('').trim();
    if (line) paragraphs.push(line);
  }
  return paragraphs;
}

/** Slide part names in presentation order (falls back to numeric order). */
export function orderedSlideNames(files: Map<string, Uint8Array>): string[] {
  const dec = new TextDecoder();
  const pres = files.get('ppt/presentation.xml');
  const presRels = files.get('ppt/_rels/presentation.xml.rels');
  if (pres && presRels) {
    const relMap = new Map<string, string>();
    for (const m of dec.decode(presRels).matchAll(/Id="([^"]+)"[^>]*Target="([^"]+)"/g)) relMap.set(m[1], m[2]);
    const names: string[] = [];
    for (const m of dec.decode(pres).matchAll(/<p:sldId[^>]*r:id="([^"]+)"/g)) {
      const target = relMap.get(m[1]);
      if (target) names.push(target.startsWith('ppt/') ? target : `ppt/${target.replace(/^\.\//, '')}`);
    }
    if (names.length && names.every(n => files.has(n))) return names;
  }
  return [...files.keys()]
    .filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n))
    .sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]));
}

export interface PptxToPdfResult { data: Uint8Array; fileName: string; slideCount: number; preview: string[] }

export async function convertPowerpointToPdf(
  name: string, bytes: Uint8Array,
  onProgress?: (done: number, total: number) => void
): Promise<PptxToPdfResult> {
  if (bytes.byteLength > PPT_MAX_BYTES) throw new Error(`${name}: file is larger than 25 MB.`);
  if (/\.ppt$/i.test(name)) throw new Error(`${name}: old .ppt files are not supported. Open it in PowerPoint, save as .pptx, then try again.`);
  const files = await unzipPackage(bytes, name, 'PowerPoint .pptx');
  const slideNames = orderedSlideNames(files);
  if (!slideNames.length) throw new Error(`${name}: no slides found. This does not look like a PowerPoint .pptx file.`);
  if (slideNames.length > PPT_MAX_PAGES) throw new Error(`${name}: this presentation has ${slideNames.length} slides. PowerPoint to PDF supports up to ${PPT_MAX_PAGES} slides at a time.`);
  const dec = new TextDecoder();
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const W = 960, H = 540, margin = 48;
  const preview: string[] = [];

  const wrap = (text: string, f: typeof font, size: number, maxWidth: number): string[] => {
    const lines: string[] = [];
    let line = '';
    for (const word of text.split(/\s+/)) {
      const test = line ? `${line} ${word}` : word;
      let width = 0;
      try { width = f.widthOfTextAtSize(test, size); } catch { width = test.length * size * 0.5; }
      if (width > maxWidth && line) { lines.push(line); line = word; } else line = test;
    }
    if (line) lines.push(line);
    return lines;
  };
  const safe = (s: string) => s.replace(/[^\x20-\x7E\u00A0-\u00FF]/g, '');

  for (let i = 0; i < slideNames.length; i++) {
    const slideName = slideNames[i];
    const xml = dec.decode(files.get(slideName)!);
    const paragraphs = slideParagraphs(xml);
    if (i === 0) preview.push(...paragraphs.slice(0, 6));
    const page = pdf.addPage([W, H]);
    page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(1, 1, 1) });

    // Pictures referenced by this slide, placed under the text.
    const relsName = slideName.replace('ppt/slides/', 'ppt/slides/_rels/') + '.rels';
    const relsXml = files.get(relsName) ? dec.decode(files.get(relsName)!) : '';
    const imageTargets = [...relsXml.matchAll(/Target="([^"]*media\/[^"]+)"/g)]
      .map(m => `ppt/media/${m[1].split('/').pop()}`);
    let imageY = H - margin;
    const embedded: { img: Awaited<ReturnType<typeof pdf.embedPng>>; w: number; h: number }[] = [];
    for (const target of imageTargets.slice(0, 4)) {
      const data = files.get(target);
      if (!data) continue;
      try {
        const img = /\.png$/i.test(target) ? await pdf.embedPng(data) : await pdf.embedJpg(data);
        const scale = Math.min((W - margin * 2) / img.width, 220 / img.height, 1);
        embedded.push({ img, w: img.width * scale, h: img.height * scale });
      } catch { /* unsupported image type (gif/emf) skipped honestly */ }
    }

    let y = H - margin;
    paragraphs.forEach((para, idx) => {
      const isTitle = idx === 0;
      const size = isTitle ? 30 : 17;
      const f = isTitle ? bold : font;
      for (const line of wrap(safe(para), f, size, W - margin * 2)) {
        if (y < margin + 40) break;
        page.drawText(line, { x: margin, y: y - size, size, font: f, color: rgb(0.06, 0.09, 0.16) });
        y -= size * 1.35;
      }
      y -= isTitle ? 14 : 6;
    });
    imageY = Math.min(y - 10, H - margin);
    let x = margin;
    for (const { img, w, h } of embedded) {
      if (x + w > W - margin) { x = margin; imageY -= h + 12; }
      if (imageY - h < margin) break;
      page.drawImage(img, { x, y: imageY - h, width: w, height: h });
      x += w + 12;
    }
    page.drawText(`${i + 1} / ${slideNames.length}`, { x: W - margin - 40, y: 24, size: 10, font, color: rgb(0.45, 0.5, 0.58) });
    onProgress?.(i + 1, slideNames.length);
  }
  const data = await pdf.save();
  return { data, fileName: `${baseName(name.replace(/\.pptx$/i, '.pdf'))}.pdf`, slideCount: slideNames.length, preview };
}

// ----------------------------------------------------------- Extract images
export interface ExtractedImage { name: string; data: Uint8Array; width: number; height: number; page: number }
export interface ExtractImagesResult { images: ExtractedImage[]; zipData: Uint8Array | null; zipName: string }

export async function extractImagesFromPdf(
  name: string, bytes: Uint8Array,
  onProgress?: (done: number, total: number) => void
): Promise<ExtractImagesResult> {
  const doc = await loadPdf(name, bytes);
  const total = doc.numPages;
  if (total === 0 || total > PPT_MAX_PAGES) {
    await doc.loadingTask.destroy();
    throw new Error(total === 0 ? `${name}: this PDF has no pages.` : `${name}: this PDF has ${total} pages. Extract Images supports up to ${PPT_MAX_PAGES} pages at a time.`);
  }
  const pdfjs = await import('pdfjs-dist');
  const images: ExtractedImage[] = [];
  const seen = new Set<string>();
  try {
    for (let p = 1; p <= total; p++) {
      const page = await doc.getPage(p);
      const ops = await page.getOperatorList();
      const names: string[] = [];
      ops.fnArray.forEach((fn: number, idx: number) => {
        if (fn === pdfjs.OPS.paintImageXObject || fn === pdfjs.OPS.paintInlineImageXObject) {
          const arg = ops.argsArray[idx]?.[0];
          if (typeof arg === 'string' && !seen.has(arg)) { seen.add(arg); names.push(arg); }
        }
      });
      for (const objName of names) {
        const img = await new Promise<any>(resolve => {
          try { page.objs.get(objName, resolve); } catch { resolve(null); }
        }).catch(() => null);
        if (!img || !img.width || !img.height) continue;
        if (img.width < 8 || img.height < 8) continue; // spacers/masks
        const canvas = document.createElement('canvas');
        canvas.width = img.width; canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        try {
          if (img.bitmap) ctx.drawImage(img.bitmap, 0, 0);
          else if (img.data) {
            const kind = img.kind; // 1=grayscale 2=RGB 3=RGBA (pdf.js ImageKind)
            const rgba = new Uint8ClampedArray(img.width * img.height * 4);
            const src = img.data as Uint8Array;
            for (let px = 0; px < img.width * img.height; px++) {
              if (kind === 3) rgba.set(src.subarray(px * 4, px * 4 + 4), px * 4);
              else if (kind === 2) { rgba.set(src.subarray(px * 3, px * 3 + 3), px * 4); rgba[px * 4 + 3] = 255; }
              else { const g = src[px]; rgba.set([g, g, g, 255], px * 4); }
            }
            ctx.putImageData(new ImageData(rgba, img.width, img.height), 0, 0);
          } else continue;
        } catch { continue; }
        const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/png'));
        if (!blob) continue;
        images.push({
          name: `${baseName(name)}-page-${p}-image-${images.length + 1}.png`,
          data: new Uint8Array(await blob.arrayBuffer()),
          width: img.width, height: img.height, page: p
        });
      }
      onProgress?.(p, total);
    }
  } finally { await doc.loadingTask.destroy(); }
  if (!images.length) {
    throw new Error(`${name}: no embedded images found in this PDF. Pages that are scanned pictures contain one big image — try PDF to JPG to save whole pages instead.`);
  }
  return { images, zipData: images.length > 1 ? createZip(images) : null, zipName: `${baseName(name)}-images.zip` };
}
