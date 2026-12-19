/**
 * Styled QR rendering: module shapes, finder-eye shapes, frames and a
 * centre logo, drawn from the raw module matrix so preview, PNG/JPG export
 * and SVG export all show exactly the same code.
 */
import QRCode from 'qrcode';

export type QrModuleShape = 'square' | 'rounded' | 'dots';
export type QrEyeShape = 'square' | 'rounded' | 'circle';
export type QrFrameStyle = 'none' | 'scan-me' | 'rounded-border';

export interface QrStyleOptions {
  fgColor: string;
  bgColor: string;
  margin: number; // quiet zone, in modules
  moduleShape: QrModuleShape;
  eyeShape: QrEyeShape;
  frame: QrFrameStyle;
  frameText?: string;
  errorCorrectionLevel: 'L' | 'M' | 'Q' | 'H';
}

export interface QrMatrix {
  size: number;
  modules: Uint8Array;
}

export function createQrMatrix(payload: string, errorCorrectionLevel: 'L' | 'M' | 'Q' | 'H'): QrMatrix {
  const qr = QRCode.create(payload, { errorCorrectionLevel });
  return { size: qr.modules.size, modules: qr.modules.data as unknown as Uint8Array };
}

function isEyeModule(x: number, y: number, size: number): boolean {
  const inTopLeft = x < 7 && y < 7;
  const inTopRight = x >= size - 7 && y < 7;
  const inBottomLeft = x < 7 && y >= size - 7;
  return inTopLeft || inTopRight || inBottomLeft;
}

/** Layout numbers (in module units) shared by canvas and SVG rendering. */
export function qrLayout(size: number, style: QrStyleOptions) {
  const margin = Math.max(0, style.margin);
  const qrSpan = size + margin * 2;
  const framePad = style.frame === 'none' ? 0 : 1.6;
  const labelSpan = style.frame === 'scan-me' ? 4.2 : 0;
  const width = qrSpan + framePad * 2;
  const height = qrSpan + framePad * 2 + labelSpan;
  return { margin, qrSpan, framePad, labelSpan, width, height };
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number, r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

/**
 * Draws the styled QR onto a canvas sized to `targetWidth` px (height follows
 * the frame). `logo` is drawn in the centre on a padded background plate;
 * callers must use error-correction level H when a logo is present.
 */
export function drawStyledQr(
  canvas: HTMLCanvasElement,
  matrix: QrMatrix,
  style: QrStyleOptions,
  targetWidth: number,
  logo?: HTMLImageElement | null
): void {
  const { size, modules } = matrix;
  const layout = qrLayout(size, style);
  const unit = targetWidth / layout.width;
  canvas.width = Math.round(targetWidth);
  canvas.height = Math.round(layout.height * unit);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background
  ctx.fillStyle = style.bgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const originX = (layout.framePad + layout.margin) * unit;
  const originY = (layout.framePad + layout.margin) * unit;

  // Modules (finder eyes are drawn separately below)
  ctx.fillStyle = style.fgColor;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!modules[y * size + x]) continue;
      if (isEyeModule(x, y, size)) continue;
      const px = originX + x * unit;
      const py = originY + y * unit;
      if (style.moduleShape === 'dots') {
        ctx.beginPath();
        ctx.arc(px + unit / 2, py + unit / 2, unit * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (style.moduleShape === 'rounded') {
        roundedRectPath(ctx, px + unit * 0.04, py + unit * 0.04, unit * 0.92, unit * 0.92, unit * 0.32);
        ctx.fill();
      } else {
        // Slight overlap avoids hairline gaps at fractional scales.
        ctx.fillRect(px, py, unit + 0.5, unit + 0.5);
      }
    }
  }

  // Finder eyes: outer ring, background gap, centre block.
  const eyeOrigins: Array<[number, number]> = [[0, 0], [size - 7, 0], [0, size - 7]];
  for (const [ex, ey] of eyeOrigins) {
    const px = originX + ex * unit;
    const py = originY + ey * unit;
    const outer = 7 * unit;
    ctx.fillStyle = style.fgColor;
    if (style.eyeShape === 'circle') {
      ctx.beginPath();
      ctx.arc(px + outer / 2, py + outer / 2, outer / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = style.bgColor;
      ctx.beginPath();
      ctx.arc(px + outer / 2, py + outer / 2, outer / 2 - unit, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = style.fgColor;
      ctx.beginPath();
      ctx.arc(px + outer / 2, py + outer / 2, unit * 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const r = style.eyeShape === 'rounded' ? unit * 1.8 : 0;
      roundedRectPath(ctx, px, py, outer, outer, r);
      ctx.fill();
      ctx.fillStyle = style.bgColor;
      roundedRectPath(ctx, px + unit, py + unit, outer - unit * 2, outer - unit * 2, r * 0.7);
      ctx.fill();
      ctx.fillStyle = style.fgColor;
      roundedRectPath(ctx, px + unit * 2, py + unit * 2, unit * 3, unit * 3, r * 0.45);
      ctx.fill();
    }
  }

  // Centre logo on a padded plate (keeps a clean quiet ring around it).
  if (logo && logo.naturalWidth > 0) {
    const plateSpan = size * 0.24 * unit;
    const cx = originX + (size * unit) / 2;
    const cy = originY + (size * unit) / 2;
    ctx.fillStyle = style.bgColor;
    roundedRectPath(ctx, cx - plateSpan / 2, cy - plateSpan / 2, plateSpan, plateSpan, plateSpan * 0.16);
    ctx.fill();
    const inner = plateSpan * 0.82;
    const scale = Math.min(inner / logo.naturalWidth, inner / logo.naturalHeight);
    const w = logo.naturalWidth * scale;
    const h = logo.naturalHeight * scale;
    ctx.drawImage(logo, cx - w / 2, cy - h / 2, w, h);
  }

  // Frame
  if (style.frame !== 'none') {
    const inset = unit * 0.55;
    ctx.strokeStyle = style.fgColor;
    ctx.lineWidth = Math.max(2, unit * 0.55);
    roundedRectPath(
      ctx,
      inset,
      inset,
      canvas.width - inset * 2,
      canvas.height - inset * 2,
      unit * 2.2
    );
    ctx.stroke();
  }
  if (style.frame === 'scan-me') {
    const label = (style.frameText || 'SCAN ME').trim() || 'SCAN ME';
    const labelY = (layout.framePad + layout.qrSpan + layout.labelSpan / 2) * unit;
    ctx.fillStyle = style.fgColor;
    ctx.font = `700 ${Math.round(unit * 2.1)}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.toUpperCase(), canvas.width / 2, labelY);
  }
}

function escapeXml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Builds a styled SVG string. Logo is embedded as a data URL when provided,
 * so the exported file is self-contained.
 */
export function buildStyledQrSvg(
  matrix: QrMatrix,
  style: QrStyleOptions,
  logoDataUrl?: string | null
): string {
  const { size, modules } = matrix;
  const layout = qrLayout(size, style);
  const ox = layout.framePad + layout.margin;
  const oy = layout.framePad + layout.margin;
  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${layout.width} ${layout.height}" width="${Math.round(layout.width * 24)}" height="${Math.round(layout.height * 24)}" role="img" aria-label="QR code">`
  );
  parts.push(`<rect width="${layout.width}" height="${layout.height}" fill="${style.bgColor}"/>`);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!modules[y * size + x] || isEyeModule(x, y, size)) continue;
      const px = ox + x;
      const py = oy + y;
      if (style.moduleShape === 'dots') {
        parts.push(`<circle cx="${px + 0.5}" cy="${py + 0.5}" r="0.5" fill="${style.fgColor}"/>`);
      } else if (style.moduleShape === 'rounded') {
        parts.push(`<rect x="${px + 0.04}" y="${py + 0.04}" width="0.92" height="0.92" rx="0.32" fill="${style.fgColor}"/>`);
      } else {
        parts.push(`<rect x="${px}" y="${py}" width="1.02" height="1.02" fill="${style.fgColor}"/>`);
      }
    }
  }

  const eyeOrigins: Array<[number, number]> = [[0, 0], [size - 7, 0], [0, size - 7]];
  for (const [ex, ey] of eyeOrigins) {
    const px = ox + ex;
    const py = oy + ey;
    if (style.eyeShape === 'circle') {
      parts.push(`<circle cx="${px + 3.5}" cy="${py + 3.5}" r="3.5" fill="${style.fgColor}"/>`);
      parts.push(`<circle cx="${px + 3.5}" cy="${py + 3.5}" r="2.5" fill="${style.bgColor}"/>`);
      parts.push(`<circle cx="${px + 3.5}" cy="${py + 3.5}" r="1.5" fill="${style.fgColor}"/>`);
    } else {
      const r = style.eyeShape === 'rounded' ? 1.8 : 0;
      parts.push(`<rect x="${px}" y="${py}" width="7" height="7" rx="${r}" fill="${style.fgColor}"/>`);
      parts.push(`<rect x="${px + 1}" y="${py + 1}" width="5" height="5" rx="${r * 0.7}" fill="${style.bgColor}"/>`);
      parts.push(`<rect x="${px + 2}" y="${py + 2}" width="3" height="3" rx="${r * 0.45}" fill="${style.fgColor}"/>`);
    }
  }

  if (logoDataUrl) {
    const plate = size * 0.24;
    const cx = ox + size / 2;
    const cy = oy + size / 2;
    parts.push(`<rect x="${cx - plate / 2}" y="${cy - plate / 2}" width="${plate}" height="${plate}" rx="${plate * 0.16}" fill="${style.bgColor}"/>`);
    const inner = plate * 0.82;
    parts.push(
      `<image href="${logoDataUrl}" x="${cx - inner / 2}" y="${cy - inner / 2}" width="${inner}" height="${inner}" preserveAspectRatio="xMidYMid meet"/>`
    );
  }

  if (style.frame !== 'none') {
    parts.push(
      `<rect x="0.55" y="0.55" width="${layout.width - 1.1}" height="${layout.height - 1.1}" rx="2.2" fill="none" stroke="${style.fgColor}" stroke-width="0.55"/>`
    );
  }
  if (style.frame === 'scan-me') {
    const label = escapeXml((style.frameText || 'SCAN ME').trim() || 'SCAN ME');
    const labelY = layout.framePad + layout.qrSpan + layout.labelSpan / 2;
    parts.push(
      `<text x="${layout.width / 2}" y="${labelY}" fill="${style.fgColor}" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="2.1" font-weight="700" text-anchor="middle" dominant-baseline="middle">${label.toUpperCase()}</text>`
    );
  }

  parts.push('</svg>');
  return parts.join('');
}
