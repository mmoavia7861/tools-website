/**
 * Client-side PDF page rendering helper using pdfjs-dist.
 * Renders individual PDF pages to high-resolution data URLs or onto canvases.
 */

import * as pdfjsLib from 'pdfjs-dist';
import { estimateBackgroundColor, estimateInkColor } from './pdfEditorUtils';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

// Serve the worker from our own Vite build. Using exactly the same package
// version as the PDF.js API prevents mismatched-worker errors and avoids
// downloading executable code from a third-party CDN.
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface RenderPageOptions {
  scale?: number;
  rotation?: number;
}

/**
 * Renders a single PDF page to a canvas and returns the base64 PNG data URL.
 */
export async function renderPdfPageToDataUrl(
  pdfBytes: Uint8Array,
  pageIndex: number,
  options: RenderPageOptions = {}
): Promise<string> {
  const { scale = 1.5, rotation = 0 } = options;

  try {
    const loadingTask = pdfjsLib.getDocument({
      data: pdfBytes.slice(),
      useSystemFonts: true
    });

    const pdfDoc = await loadingTask.promise;
    const pageNum = pageIndex + 1; // 1-indexed in pdfjs
    if (pageNum > pdfDoc.numPages) {
      throw new Error(`Page index ${pageIndex} out of range`);
    }

    const page = await pdfDoc.getPage(pageNum);
    const viewport = page.getViewport({ scale, rotation });

    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Unable to create 2D canvas context');
    }

    // Fill white background before rendering
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const renderContext = {
      canvas,
      canvasContext: ctx,
      viewport
    };

    await page.render(renderContext).promise;
    return canvas.toDataURL('image/png');
  } catch (err) {
    console.error(`Could not render PDF page ${pageIndex}:`, err);
    // Do not display a fabricated page image. Callers can report the error
    // and preserve the original PDF bytes for download.
    throw new Error('PDF page preview failed. Please check the document and try again.');
  }
}

/** Detect selectable, horizontal text for *visual* cover-and-replace only.
 * This does not modify the PDF's underlying text operators. Each hit also
 * carries the original style (weight, serif/mono character, point size and
 * sampled ink/paper colours) so replacement text can match the document
 * instead of coming back regular, smaller and the wrong colour.
 */
export interface PdfTextHit {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  bold: boolean;
  serif: boolean;
  monospace: boolean;
  color?: string;
  backgroundColor?: string;
  /** Inpainted patch of the paper behind the text (glyphs removed), so the
   *  cover blends into tinted/gradient areas instead of a flat box. */
  coverImageDataUrl?: string;
  coverX?: number;
  coverY?: number;
  coverWidth?: number;
  coverHeight?: number;
}
export async function getPdfPageTextHits(bytes: Uint8Array, pageIndex: number): Promise<PdfTextHit[]> {
  const task = pdfjsLib.getDocument({ data: bytes.slice(), useSystemFonts: true });
  try {
    const pdfDoc = await task.promise;
    const page = await pdfDoc.getPage(pageIndex + 1);
    const viewport = page.getViewport({ scale: 1, rotation: 0 });
    // Loading the operator list resolves the page fonts, which is what makes
    // each run's real weight (bold or not) available below.
    await page.getOperatorList().catch(() => undefined);
    const content = await page.getTextContent();
    const hits: PdfTextHit[] = [];
    for (const item of content.items) {
      if (!('str' in item) || !item.str.trim() || !item.width) continue;
      const matrix = pdfjsLib.Util.transform(viewport.transform, item.transform);
      const textHeight = Math.max(5, Math.abs(item.height));
      const x = Math.max(0, matrix[4] / viewport.width);
      const y = Math.max(0, (matrix[5] - textHeight) / viewport.height);
      const width = Math.max(0.01, Math.min(1 - x, item.width / viewport.width));
      const height = Math.max(0.012, Math.min(1 - y, textHeight / viewport.height));
      if (x >= 1 || y >= 1 || width <= 0 || height <= 0) continue;
      let bold = false;
      let serif = false;
      let monospace = false;
      try {
        const font = page.commonObjs.get(item.fontName) as
          { bold?: boolean; black?: boolean; fallbackName?: string } | undefined;
        bold = Boolean(font?.bold || font?.black);
        serif = font?.fallbackName === 'serif';
        monospace = font?.fallbackName === 'monospace';
      } catch { /* font not resolved; fall back to style table */ }
      const styleFamily = content.styles[item.fontName]?.fontFamily || '';
      if (!serif && /serif/.test(styleFamily) && !/sans/.test(styleFamily)) serif = true;
      if (!monospace && /mono/.test(styleFamily)) monospace = true;
      hits.push({
        text: item.str, x, y, width, height,
        fontSize: Math.round(textHeight * 2) / 2,
        bold, serif, monospace
      });
      if (hits.length >= 350) break;
    }
    // Sample ink and paper colours from a rendered copy of the page so the
    // cover patch blends into tinted areas and the new text keeps the
    // original colour (e.g. red form labels stay red).
    try {
      const sampleScale = 2;
      const sampleViewport = page.getViewport({ scale: sampleScale, rotation: 0 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(sampleViewport.width);
      canvas.height = Math.floor(sampleViewport.height);
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvas, canvasContext: ctx, viewport: sampleViewport }).promise;
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        const sampleAt = (px: number, py: number) => {
          const cx = Math.max(0, Math.min(canvas.width - 1, Math.round(px)));
          const cy = Math.max(0, Math.min(canvas.height - 1, Math.round(py)));
          const offset = (cy * canvas.width + cx) * 4;
          return { r: pixels[offset], g: pixels[offset + 1], b: pixels[offset + 2] };
        };
        for (const hit of hits) {
          const left = hit.x * canvas.width;
          const top = hit.y * canvas.height;
          const boxWidth = hit.width * canvas.width;
          const boxHeight = hit.height * canvas.height;
          const ring = [];
          for (let i = 0; i <= 10; i++) {
            const px = left + (boxWidth * i) / 10;
            ring.push(sampleAt(px, top - 3), sampleAt(px, top + boxHeight + 3));
          }
          for (let i = 0; i <= 4; i++) {
            const py = top + (boxHeight * i) / 4;
            ring.push(sampleAt(left - 3, py), sampleAt(left + boxWidth + 3, py));
          }
          hit.backgroundColor = estimateBackgroundColor(ring);
          const inside = [];
          const stepX = Math.max(1, Math.floor(boxWidth / 60));
          const stepY = Math.max(1, Math.floor(boxHeight / 12));
          for (let py = top; py < top + boxHeight; py += stepY) {
            for (let px = left; px < left + boxWidth; px += stepX) inside.push(sampleAt(px, py));
          }
          hit.color = estimateInkColor(inside, hit.backgroundColor);
          // Build the cover patch: crop the run's box (padded) and repaint
          // glyph pixels with the paper colour interpolated down each
          // column, preserving tinted headers and two-tone backgrounds.
          const pad = Math.round(2 * sampleScale);
          const cropLeft = Math.max(0, Math.floor(left) - pad);
          const cropTop = Math.max(0, Math.floor(top) - pad);
          const cropWidth = Math.min(canvas.width - cropLeft, Math.ceil(boxWidth) + pad * 2);
          const cropHeight = Math.min(canvas.height - cropTop, Math.ceil(boxHeight) + pad * 2);
          if (cropWidth > 2 && cropHeight > 2) {
            const patch = document.createElement('canvas');
            patch.width = cropWidth;
            patch.height = cropHeight;
            const patchCtx = patch.getContext('2d');
            if (patchCtx) {
              const region = ctx.getImageData(cropLeft, cropTop, cropWidth, cropHeight);
              const data = region.data;
              const bg = hit.backgroundColor;
              const bgRgb = {
                r: parseInt(bg.slice(1, 3), 16),
                g: parseInt(bg.slice(3, 5), 16),
                b: parseInt(bg.slice(5, 7), 16)
              };
              for (let px = 0; px < cropWidth; px++) {
                const topColor = sampleAt(cropLeft + px, cropTop - 2);
                const bottomColor = sampleAt(cropLeft + px, cropTop + cropHeight + 2);
                for (let py = 0; py < cropHeight; py++) {
                  const offset = (py * cropWidth + px) * 4;
                  const dist = Math.hypot(data[offset] - bgRgb.r, data[offset + 1] - bgRgb.g, data[offset + 2] - bgRgb.b);
                  if (dist > 45) {
                    const t = cropHeight <= 1 ? 0 : py / (cropHeight - 1);
                    data[offset] = topColor.r + (bottomColor.r - topColor.r) * t;
                    data[offset + 1] = topColor.g + (bottomColor.g - topColor.g) * t;
                    data[offset + 2] = topColor.b + (bottomColor.b - topColor.b) * t;
                  }
                }
              }
              patchCtx.putImageData(region, 0, 0);
              hit.coverImageDataUrl = patch.toDataURL('image/png');
              hit.coverX = cropLeft / canvas.width;
              hit.coverY = cropTop / canvas.height;
              hit.coverWidth = cropWidth / canvas.width;
              hit.coverHeight = cropHeight / canvas.height;
            }
          }
        }
      }
    } catch { /* colours are best-effort; style matching still applies */ }
    return hits;
  } finally {
    await task.destroy();
  }
}
