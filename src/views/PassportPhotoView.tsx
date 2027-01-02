import React, { useEffect, useRef, useState } from 'react';
import { Download, IdCard, RotateCcw } from 'lucide-react';
import {
  Phase2Shell, DropZone, ErrorBox, SuccessLine, saveBlob,
  labelClass, primaryButton, secondaryButton,
} from './Phase2Shared';
import { formatBytes } from '../utils/pdf';
import { trackToolEvent } from '../utils/toolAnalytics';
import {
  PASSPORT_PRESETS, PASSPORT_BACKGROUNDS, validatePassportPhoto, cropRect,
  printSheetLayout, offeredCopyCounts, setJpegDpi, passportSingleName,
  passportSheetName, PRINT_SHEET, type PassportPreset,
} from '../utils/passportPhoto';

interface LoadedPhoto { file: File; url: string; width: number; height: number }

export const PassportPhotoView: React.FC = () => {
  const [photo, setPhoto] = useState<LoadedPhoto | null>(null);
  const [preset, setPreset] = useState<PassportPreset>(PASSPORT_PRESETS[0]);
  const [background, setBackground] = useState<string>(PASSPORT_BACKGROUNDS[0].value);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [copies, setCopies] = useState(4);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number; offsetX: number; offsetY: number } | null>(null);

  const counts = offeredCopyCounts(preset);
  const effectiveCopies = counts.includes(copies) ? copies : counts[counts.length - 1];

  const reset = () => {
    if (photo) URL.revokeObjectURL(photo.url);
    setPhoto(null); setError(''); setDone(''); setZoom(1); setOffset({ x: 0, y: 0 });
    imageRef.current = null;
  };

  const choose = (chosen: File) => {
    reset();
    const invalid = validatePassportPhoto(chosen);
    if (invalid) {
      trackToolEvent('passport-photo-maker', 'limit_hit');
      setError(invalid);
      return;
    }
    const url = URL.createObjectURL(chosen);
    const img = new Image();
    img.onload = () => {
      imageRef.current = img;
      setPhoto({ file: chosen, url, width: img.naturalWidth, height: img.naturalHeight });
      trackToolEvent('passport-photo-maker', 'file_selected');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setError('This photo could not be opened. It may be damaged, or an iPhone HEIC file — convert HEIC first with the HEIC to JPG tool.');
    };
    img.src = url;
  };

  /** Draw the framed photo (background + crop) at the given pixel size. */
  const drawFramed = (canvas: HTMLCanvasElement, width: number, height: number) => {
    const img = imageRef.current;
    const ctx = canvas.getContext('2d');
    if (!img || !ctx || !photo) return false;
    canvas.width = width;
    canvas.height = height;
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
    const rect = cropRect(photo.width, photo.height, width, height, zoom, offset.x, offset.y);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, width, height);
    return true;
  };

  // Live preview at the preset aspect, with the head guide drawn in DOM.
  useEffect(() => {
    if (!photo || !canvasRef.current) return;
    const scale = 413 / preset.widthPx;
    drawFramed(canvasRef.current, Math.round(preset.widthPx * scale), Math.round(preset.heightPx * scale));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photo, preset, background, zoom, offset]);

  const canvasBlob = (canvas: HTMLCanvasElement): Promise<Blob> =>
    new Promise((resolve, reject) =>
      canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('The photo could not be created. Please try again.'))), 'image/jpeg', 0.95));

  const downloadSingle = async () => {
    if (!photo || busy) return;
    setBusy(true); setError(''); setDone('');
    trackToolEvent('passport-photo-maker', 'process_start');
    try {
      const canvas = document.createElement('canvas');
      if (!drawFramed(canvas, preset.widthPx, preset.heightPx)) throw new Error('Select a photo first.');
      const blob = await canvasBlob(canvas);
      const tagged = setJpegDpi(new Uint8Array(await blob.arrayBuffer()), 300);
      saveBlob(new Blob([tagged.slice().buffer as ArrayBuffer], { type: 'image/jpeg' }), passportSingleName(preset));
      setDone(`Single photo downloaded: ${preset.widthPx}x${preset.heightPx} px (${preset.detail}), ${formatBytes(tagged.byteLength)}.`);
      trackToolEvent('passport-photo-maker', 'download');
      trackToolEvent('passport-photo-maker', 'success');
    } catch (e) {
      trackToolEvent('passport-photo-maker', 'error');
      setError(e instanceof Error ? e.message : 'The photo could not be created.');
    } finally { setBusy(false); }
  };

  const downloadSheet = async () => {
    if (!photo || busy) return;
    const slots = printSheetLayout(preset, effectiveCopies);
    if (!slots) {
      setError(`${effectiveCopies} copies at true size do not fit a 4x6 inch sheet for this preset. Choose fewer copies.`);
      return;
    }
    setBusy(true); setError(''); setDone('');
    trackToolEvent('passport-photo-maker', 'process_start');
    try {
      const single = document.createElement('canvas');
      if (!drawFramed(single, preset.widthPx, preset.heightPx)) throw new Error('Select a photo first.');
      const sheet = document.createElement('canvas');
      sheet.width = PRINT_SHEET.widthPx;
      sheet.height = PRINT_SHEET.heightPx;
      const ctx = sheet.getContext('2d');
      if (!ctx) throw new Error('Your browser could not create the print sheet.');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, sheet.width, sheet.height);
      for (const slot of slots) {
        ctx.drawImage(single, slot.x, slot.y, slot.width, slot.height);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        ctx.strokeRect(slot.x, slot.y, slot.width, slot.height);
      }
      const blob = await canvasBlob(sheet);
      const tagged = setJpegDpi(new Uint8Array(await blob.arrayBuffer()), PRINT_SHEET.dpi);
      saveBlob(new Blob([tagged.slice().buffer as ArrayBuffer], { type: 'image/jpeg' }), passportSheetName(preset, effectiveCopies));
      setDone(`Print sheet downloaded: ${effectiveCopies} copies at true size on 4x6 inch (1200x1800 px, 300 DPI), ${formatBytes(tagged.byteLength)}. Print at 100% scale, actual size.`);
      trackToolEvent('passport-photo-maker', 'download');
      trackToolEvent('passport-photo-maker', 'success');
    } catch (e) {
      trackToolEvent('passport-photo-maker', 'error');
      setError(e instanceof Error ? e.message : 'The print sheet could not be created.');
    } finally { setBusy(false); }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    dragRef.current = { pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, offsetX: offset.x, offsetY: offset.y };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setOffset({
      x: Math.max(-0.5, Math.min(0.5, drag.offsetX + (e.clientX - drag.startX) / rect.width)),
      y: Math.max(-0.5, Math.min(0.5, drag.offsetY + (e.clientY - drag.startY) / rect.height)),
    });
  };
  const endDrag = () => { dragRef.current = null; };

  return (
    <Phase2Shell id="passport-photo-maker"
      badge={<><IdCard className="h-3.5 w-3.5" /><span>Passport &amp; ID Sizes • Photo Never Uploaded</span></>}>
      <DropZone
        label={photo ? 'Choose a different photo' : 'Click to select or drag & drop your photo'}
        hint="One JPG, PNG or WebP photo up to 25 MB. A clear, front-facing photo against a plain wall works best. Your photo is cropped in your browser and never uploaded."
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        onFile={choose}
        icon={<IdCard className="h-8 w-8" />}
      />

      {photo && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-slate-900">
              {photo.file.name}{' '}
              <span className="font-medium text-slate-500">· {formatBytes(photo.file.size)} · {photo.width}x{photo.height} px</span>
            </p>
            <button type="button" onClick={reset} disabled={busy}
              className="inline-flex min-h-11 items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800">
              <RotateCcw className="h-3.5 w-3.5" /><span>Start over</span>
            </button>
          </div>

          <div>
            <label htmlFor="passport-preset" className={labelClass}>Document size</label>
            <select id="passport-preset" className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
              value={preset.id} disabled={busy}
              onChange={e => {
                const next = PASSPORT_PRESETS.find(p => p.id === e.target.value) || PASSPORT_PRESETS[0];
                setPreset(next);
                setDone('');
              }}>
              {PASSPORT_PRESETS.map(option => (
                <option key={option.id} value={option.id}>{option.label}</option>
              ))}
            </select>
            <p className="mt-1 text-xs text-slate-500" aria-live="polite">
              Output: <strong className="text-slate-800">{preset.widthPx}x{preset.heightPx} px</strong> — {preset.detail}.
            </p>
          </div>

          <div className="grid items-start gap-6 sm:grid-cols-[minmax(0,320px)_1fr]">
            <div>
              <div
                className="relative mx-auto w-full max-w-[320px] cursor-grab touch-none overflow-hidden rounded-xl border border-slate-300 bg-slate-100 active:cursor-grabbing"
                style={{ aspectRatio: `${preset.widthPx} / ${preset.heightPx}` }}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                role="img"
                aria-label={`Passport photo preview at ${preset.widthPx} by ${preset.heightPx} pixels. Drag to position your face inside the guide.`}
              >
                <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
                {/* Head guide: crown-to-chin oval plus eye line (plan 5.3). */}
                <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  <ellipse cx="50" cy="42" rx="27" ry="34" fill="none" stroke="#2563eb" strokeWidth="1.2" strokeDasharray="3 2" vectorEffect="non-scaling-stroke" />
                  <line x1="8" y1="42" x2="92" y2="42" stroke="#2563eb" strokeWidth="1" strokeDasharray="3 2" vectorEffect="non-scaling-stroke" />
                </svg>
              </div>
              <p className="mt-2 text-center text-xs leading-relaxed text-slate-500">
                Drag the photo so your head fills the dashed oval and your eyes sit on the dashed line.
              </p>
            </div>

            <div className="space-y-5">
              <div>
                <label htmlFor="passport-zoom" className={labelClass}>Zoom</label>
                <input id="passport-zoom" type="range" min={1} max={3} step={0.01} value={zoom}
                  disabled={busy} onChange={e => setZoom(Number(e.target.value))}
                  className="w-full accent-blue-600" aria-describedby="passport-zoom-hint" />
                <p id="passport-zoom-hint" className="text-xs text-slate-500">
                  Zoom in until your head and shoulders fill the frame, with a little space above your head.
                </p>
              </div>

              <fieldset>
                <legend className={labelClass}>Background colour</legend>
                <div className="flex flex-wrap gap-2">
                  {PASSPORT_BACKGROUNDS.map(option => (
                    <button key={option.id} type="button" disabled={busy} aria-pressed={background === option.value}
                      onClick={() => setBackground(option.value)}
                      className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold ${background === option.value ? 'bg-blue-600 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}>
                      <span className="h-4 w-4 rounded-full border border-slate-300" style={{ backgroundColor: option.value }} aria-hidden="true" />
                      {option.label}
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Colour fills transparent areas. For a full background change, first remove the background
                  with the <a href="/background-remover/" className="font-semibold text-blue-700 hover:underline">Background Remover</a>,
                  save the transparent PNG, then open it here.
                </p>
              </fieldset>

              <fieldset>
                <legend className={labelClass}>Print sheet copies (4x6 inch, true size)</legend>
                <div className="flex flex-wrap gap-2">
                  {counts.map(count => (
                    <button key={count} type="button" disabled={busy} aria-pressed={effectiveCopies === count}
                      onClick={() => setCopies(count)}
                      className={`min-h-11 rounded-xl px-4 py-2 text-sm font-semibold ${effectiveCopies === count ? 'bg-blue-600 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}>
                      {count} copies
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Only counts that fit at true physical size are offered for this preset.
                </p>
              </fieldset>

              <div className="flex flex-wrap gap-3">
                <button type="button" disabled={busy} onClick={() => void downloadSingle()} className={primaryButton}>
                  <Download className="h-4 w-4" />Download single photo ({preset.widthPx}x{preset.heightPx})
                </button>
                <button type="button" disabled={busy} onClick={() => void downloadSheet()} className={secondaryButton}>
                  <Download className="h-4 w-4" />Download print sheet ({effectiveCopies} copies)
                </button>
              </div>
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-800" role="note">
                Always check your authority&apos;s latest photo requirements — acceptance is decided by them,
                not by this tool. Expression, lighting, glasses and background rules still apply.
              </p>
            </div>
          </div>
        </div>
      )}

      <ErrorBox message={error} />
      {done && <SuccessLine>{done}</SuccessLine>}
    </Phase2Shell>
  );
};
