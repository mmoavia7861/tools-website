import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle, ArrowDown, ArrowUp, Camera, CheckCircle2, CreditCard, Download,
  FileText, RefreshCcw, RotateCw, ScanLine, ShieldCheck, Trash2, UploadCloud, X,
} from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { AdSlot } from '../components/AdSlot';
import { formatBytes } from '../utils/pdf';
import {
  FULL_CROP, SCAN_MAX_DIMENSION, SCAN_MAX_PAGES, applyScanFilter, buildScanPdf,
  detectDocumentBounds, validateScanFile,
  type CropRect, type ScanFilter, type ScanMode, type ScanPageImage,
} from '../utils/scanToPdf';

interface ScanPage {
  id: number;
  name: string;
  url: string;
  width: number;
  height: number;
  rotation: number; // 0, 90, 180, 270
  crop: CropRect;
  autoCropped: boolean;
  trim: number; // manual extra inset, 0..0.4 of each side
  previewUrl: string;
}

const FILTERS: { id: ScanFilter; label: string; hint: string }[] = [
  { id: 'enhance', label: 'Enhance', hint: 'Shadowed paper goes white, ink dark, colours stay. Best for most scans.' },
  { id: 'bw', label: 'Black & white', hint: 'Pure black ink on white. Sharpest text, smallest PDF.' },
  { id: 'grayscale', label: 'Grayscale', hint: 'Gray tones kept, colour removed. Good for photos in documents.' },
  { id: 'original', label: 'Original', hint: 'No filter — the photo exactly as taken.' },
];

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('That image could not be opened by this browser.'));
    image.src = url;
  });
}

function effectiveCrop(page: ScanPage): CropRect {
  const t = page.trim;
  return {
    x: page.crop.x + page.crop.width * t,
    y: page.crop.y + page.crop.height * t,
    width: page.crop.width * (1 - 2 * t),
    height: page.crop.height * (1 - 2 * t),
  };
}

/** Crop, rotate, filter and JPEG-encode one page on a canvas. */
async function processPage(
  page: ScanPage,
  filter: ScanFilter,
  maxDimension: number,
  quality: number,
): Promise<{ blob: Blob; width: number; height: number }> {
  const image = await loadImage(page.url);
  const crop = effectiveCrop(page);
  const sx = crop.x * image.naturalWidth;
  const sy = crop.y * image.naturalHeight;
  const sw = Math.max(1, crop.width * image.naturalWidth);
  const sh = Math.max(1, crop.height * image.naturalHeight);
  const rotated = page.rotation % 180 !== 0;
  const scale = Math.min(1, maxDimension / Math.max(sw, sh));
  const outW = Math.max(1, Math.round((rotated ? sh : sw) * scale));
  const outH = Math.max(1, Math.round((rotated ? sw : sh) * scale));
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available in this browser.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, outW, outH);
  ctx.translate(outW / 2, outH / 2);
  ctx.rotate((page.rotation * Math.PI) / 180);
  ctx.drawImage(image, sx, sy, sw, sh,
    (-sw * scale) / 2, (-sh * scale) / 2, sw * scale, sh * scale);
  if (filter !== 'original') {
    const pixels = ctx.getImageData(0, 0, outW, outH);
    applyScanFilter(pixels.data, filter);
    ctx.putImageData(pixels, 0, 0);
  }
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
  if (!blob) throw new Error('The page could not be encoded. Try a smaller photo.');
  return { blob, width: outW, height: outH };
}

/** Look for the document edge on a downscaled copy of the photo. */
async function findAutoCrop(url: string): Promise<CropRect | null> {
  try {
    const image = await loadImage(url);
    const scale = Math.min(1, 480 / Math.max(image.naturalWidth, image.naturalHeight));
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(image, 0, 0, width, height);
    return detectDocumentBounds(ctx.getImageData(0, 0, width, height).data, width, height);
  } catch {
    return null;
  }
}

const btn = (active: boolean) =>
  `min-h-11 text-left rounded-xl border p-4 transition ${active ? 'border-blue-600 bg-blue-50/60' : 'border-slate-200 bg-slate-50 hover:border-slate-300'}`;
const iconBtn = 'inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 disabled:opacity-40';

export const ScanToPdfView: React.FC = () => {
  const [pages, setPages] = useState<ScanPage[]>([]);
  const [mode, setMode] = useState<ScanMode>('document');
  const [filter, setFilter] = useState<ScanFilter>('enhance');
  const [autoCrop, setAutoCrop] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string>('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nextId = useRef(1);
  const pagesRef = useRef<ScanPage[]>([]);
  pagesRef.current = pages;

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    setCameraOpen(false);
  };

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    pagesRef.current.forEach(page => {
      URL.revokeObjectURL(page.url);
      if (page.previewUrl) URL.revokeObjectURL(page.previewUrl);
    });
  }, []);

  // Regenerate processed previews whenever a page or the filter changes,
  // so what the visitor sees is what the PDF will contain.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      for (const page of pages) {
        try {
          const { blob } = await processPage(page, filter, 900, 0.82);
          if (cancelled) return;
          const previewUrl = URL.createObjectURL(blob);
          setPages(prev => prev.map(item => {
            if (item.id !== page.id) return item;
            if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
            return { ...item, previewUrl };
          }));
        } catch {
          // Preview failure leaves the original photo showing; the real
          // error surfaces at download time with the page name.
        }
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, pages.map(p => `${p.id}:${p.rotation}:${p.trim}:${p.crop.x},${p.crop.y},${p.crop.width},${p.crop.height}`).join('|')]);

  const addBlob = async (blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    try {
      const image = await loadImage(url);
      const crop = autoCrop ? await findAutoCrop(url) : null;
      const page: ScanPage = {
        id: nextId.current++,
        name,
        url,
        width: image.naturalWidth,
        height: image.naturalHeight,
        rotation: 0,
        crop: crop ?? FULL_CROP,
        autoCropped: Boolean(crop),
        trim: 0,
        previewUrl: '',
      };
      setPages(prev => [...prev, page].slice(0, SCAN_MAX_PAGES));
      setResult('');
    } catch {
      URL.revokeObjectURL(url);
      setErrors(prev => [...prev, `${name}: this browser could not open that image.`]);
    }
  };

  const addFiles = async (files: FileList | File[]) => {
    const problems: string[] = [];
    const room = SCAN_MAX_PAGES - pagesRef.current.length;
    const list = [...files];
    if (list.length > room) problems.push(`One scan holds up to ${SCAN_MAX_PAGES} pages; only the first ${Math.max(room, 0)} were added.`);
    for (const file of list.slice(0, Math.max(room, 0))) {
      const problem = validateScanFile(file);
      if (problem) {
        problems.push(problem);
        continue;
      }
      await addBlob(file, file.name);
    }
    setErrors(problems);
  };

  const openCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('This browser does not offer camera access here. Use “Upload photos” instead — your phone camera app photo works the same.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 2560 }, height: { ideal: 1920 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => undefined);
        }
      });
    } catch {
      setCameraError('Camera permission was not given, so no camera opened. Allow camera access in the browser, or use “Upload photos” instead.');
    }
  };

  const capturePhoto = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.92));
    if (blob) await addBlob(blob, `scan-page-${pagesRef.current.length + 1}.jpg`);
  };

  const updatePage = (id: number, change: Partial<ScanPage>) =>
    setPages(prev => prev.map(page => (page.id === id ? { ...page, ...change } : page)));

  const removePage = (id: number) => {
    setPages(prev => {
      const page = prev.find(item => item.id === id);
      if (page) {
        URL.revokeObjectURL(page.url);
        if (page.previewUrl) URL.revokeObjectURL(page.previewUrl);
      }
      return prev.filter(item => item.id !== id);
    });
    setResult('');
  };

  const movePage = (index: number, direction: -1 | 1) => {
    setPages(prev => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const reset = () => {
    pages.forEach(page => {
      URL.revokeObjectURL(page.url);
      if (page.previewUrl) URL.revokeObjectURL(page.previewUrl);
    });
    setPages([]);
    setErrors([]);
    setResult('');
    stopCamera();
  };

  const download = async () => {
    if (!pages.length || busy) return;
    setBusy(true);
    setErrors([]);
    try {
      const images: ScanPageImage[] = [];
      for (const page of pages) {
        const { blob, width, height } = await processPage(page, filter, SCAN_MAX_DIMENSION, 0.88);
        images.push({ jpeg: new Uint8Array(await blob.arrayBuffer()), width, height });
      }
      const bytes = await buildScanPdf(images, mode);
      const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = mode === 'id-card' ? 'id-card-scan.pdf' : 'scanned-document.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      const pdfPages = mode === 'id-card' ? Math.ceil(pages.length / 2) : pages.length;
      setResult(`Done — ${pages.length} scan${pages.length === 1 ? '' : 's'} became a ${pdfPages}-page PDF (${formatBytes(bytes.byteLength)}). Open it and check every page before sending.`);
    } catch (e) {
      setErrors([e instanceof Error ? e.message : 'The PDF could not be created.']);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <SEOHead
        title="Scan to PDF Online Free – Camera Scanner | ToolsCresta"
        description="Scan to PDF online free with your phone camera or photos: auto crop, enhance, ID card front and back on one page. No sign up, nothing uploaded."
        canonicalPath="/scan-to-pdf"
        jsonLd={{ '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'ToolsCresta Scan to PDF', applicationCategory: 'BusinessApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } }}
      />
      <div className="py-10 pb-28 bg-[#F8FAFC]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 border border-blue-200/80 mb-3">
              <ScanLine className="h-3.5 w-3.5" /><span>Camera Scanner • Files Stay on Your Device</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900">Scan to PDF Online Free</h1>
            <p className="mt-3 text-slate-600">
              Turn paper into a clean PDF with your phone camera or uploaded photos. The page edge is
              auto-cropped, shadows are cleaned with the Enhance filter, and ID card front and back can
              share one page. Everything runs in your browser — scans are never uploaded.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8 shadow-sm space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Scan mode">
              <button type="button" role="radio" aria-checked={mode === 'document'} onClick={() => setMode('document')} className={btn(mode === 'document')}>
                <span className="flex items-center gap-2 text-sm font-bold text-slate-900"><FileText className="h-4 w-4" />Document</span>
                <span className="mt-1 block text-xs text-slate-500">Each scan becomes one A4 page. For notes, forms, receipts and letters.</span>
              </button>
              <button type="button" role="radio" aria-checked={mode === 'id-card'} onClick={() => setMode('id-card')} className={btn(mode === 'id-card')}>
                <span className="flex items-center gap-2 text-sm font-bold text-slate-900"><CreditCard className="h-4 w-4" />ID card</span>
                <span className="mt-1 block text-xs text-slate-500">Front and back paired on one A4 page — add the front first, then the back.</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button type="button" onClick={cameraOpen ? stopCamera : openCamera}
                className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 font-semibold text-white shadow-md shadow-blue-500/20 transition hover:bg-blue-700">
                <Camera className="h-5 w-5" />{cameraOpen ? 'Close camera' : 'Open camera'}
              </button>
              <button type="button" onClick={() => inputRef.current?.click()}
                className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 font-semibold text-slate-800 transition hover:border-slate-400">
                <UploadCloud className="h-5 w-5" />Upload photos
              </button>
              <input ref={inputRef} type="file" accept="image/*" multiple className="hidden"
                aria-label="Upload document photos"
                onChange={e => { if (e.target.files) void addFiles(e.target.files); e.target.value = ''; }} />
            </div>

            {cameraError && (
              <p className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{cameraError}
              </p>
            )}

            {cameraOpen && (
              <div className="space-y-3">
                <video ref={videoRef} playsInline muted
                  className="w-full rounded-2xl border border-slate-200 bg-slate-900" />
                <button type="button" onClick={() => void capturePhoto()}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3.5 font-semibold text-white transition hover:bg-emerald-700">
                  <Camera className="h-5 w-5" />Capture page{pages.length > 0 ? ` (${pages.length} added)` : ''}
                </button>
                <p className="text-xs text-slate-500">
                  Fill the frame with the page on a darker table, keep the phone straight above it, and
                  avoid your shadow. Capture every page, then close the camera.
                </p>
              </div>
            )}

            <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <input type="checkbox" checked={autoCrop} onChange={e => setAutoCrop(e.target.checked)}
                className="h-5 w-5 accent-blue-600" />
              <span className="text-sm text-slate-700">
                <strong className="text-slate-900">Auto crop</strong> — find the page edge and cut the table
                out of new scans. Works best when the page contrasts with the surface; when no clear edge
                is found the full photo is kept, never a guessed crop.
              </span>
            </label>

            <div>
              <p className="text-sm font-bold text-slate-900">Filter</p>
              <div className="mt-2 grid grid-cols-2 gap-3 lg:grid-cols-4" role="radiogroup" aria-label="Scan filter">
                {FILTERS.map(option => (
                  <button key={option.id} type="button" role="radio" aria-checked={filter === option.id}
                    onClick={() => setFilter(option.id)} className={btn(filter === option.id)}>
                    <span className="block text-sm font-bold text-slate-900">{option.label}</span>
                    <span className="mt-1 block text-xs text-slate-500">{option.hint}</span>
                  </button>
                ))}
              </div>
            </div>

            {errors.length > 0 && (
              <div className="space-y-2">
                {errors.map((error, i) => (
                  <p key={i} className="flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}
                  </p>
                ))}
              </div>
            )}

            {pages.length === 0 ? (
              <div
                className="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-8 text-center"
                onDragOver={e => e.preventDefault()}
                onDrop={e => { e.preventDefault(); void addFiles(e.dataTransfer.files); }}
              >
                <ScanLine className="mx-auto h-10 w-10 text-slate-400" />
                <p className="mt-3 text-sm font-semibold text-slate-700">No pages yet</p>
                <p className="mt-1 text-sm text-slate-500">
                  Open the camera, upload photos, or drop document photos here.
                  Up to {SCAN_MAX_PAGES} pages, 25 MB per photo.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm font-bold text-slate-900">
                  {pages.length} page{pages.length === 1 ? '' : 's'}
                  {mode === 'id-card' && pages.length % 2 === 1
                    ? ' — the last card has no back yet; add it or it will sit alone on its page.'
                    : ''}
                </p>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {pages.map((page, index) => (
                    <figure key={page.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                      <img src={page.previewUrl || page.url} alt={`Scanned page ${index + 1}`}
                        className="h-56 w-full rounded-xl bg-white object-contain" />
                      <figcaption className="mt-2 truncate text-xs text-slate-500">
                        {mode === 'id-card'
                          ? `Card ${Math.floor(index / 2) + 1} — ${index % 2 === 0 ? 'front' : 'back'}`
                          : `Page ${index + 1}`}
                        {' • '}{page.name}
                        {page.autoCropped ? ' • auto-cropped' : ''}
                      </figcaption>
                      <div className="mt-2 flex items-center gap-2">
                        <button type="button" aria-label={`Move page ${index + 1} earlier`} disabled={index === 0}
                          onClick={() => movePage(index, -1)} className={iconBtn}><ArrowUp className="h-4 w-4" /></button>
                        <button type="button" aria-label={`Move page ${index + 1} later`} disabled={index === pages.length - 1}
                          onClick={() => movePage(index, 1)} className={iconBtn}><ArrowDown className="h-4 w-4" /></button>
                        <button type="button" aria-label={`Rotate page ${index + 1}`}
                          onClick={() => updatePage(page.id, { rotation: (page.rotation + 90) % 360 })}
                          className={iconBtn}><RotateCw className="h-4 w-4" /></button>
                        {page.autoCropped && (
                          <button type="button" aria-label={`Undo auto crop on page ${index + 1}`}
                            title="Undo auto crop"
                            onClick={() => updatePage(page.id, { crop: FULL_CROP, autoCropped: false })}
                            className={iconBtn}><RefreshCcw className="h-4 w-4" /></button>
                        )}
                        <button type="button" aria-label={`Delete page ${index + 1}`}
                          onClick={() => removePage(page.id)}
                          className={`${iconBtn} ml-auto text-red-600 hover:text-red-700`}><Trash2 className="h-4 w-4" /></button>
                      </div>
                      <label className="mt-2 block text-xs font-semibold text-slate-600">
                        Trim edges: {Math.round(page.trim * 100)}%
                        <input type="range" min={0} max={40} step={1} value={Math.round(page.trim * 100)}
                          aria-label={`Trim edges of page ${index + 1}`}
                          onChange={e => updatePage(page.id, { trim: Number(e.target.value) / 100 })}
                          className="mt-1 w-full" />
                      </label>
                    </figure>
                  ))}
                </div>

                <button type="button" disabled={busy} onClick={() => void download()}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 font-semibold text-white shadow-md shadow-blue-500/20 transition hover:bg-blue-700 disabled:opacity-50">
                  <Download className="h-5 w-5" />
                  {busy ? 'Building your PDF…' : `Download PDF (${pages.length} page${pages.length === 1 ? '' : 's'})`}
                </button>
                <button type="button" disabled={busy} onClick={reset}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 font-semibold text-slate-700 transition hover:border-slate-400 disabled:opacity-50">
                  <X className="h-4 w-4" />Start again
                </button>
              </div>
            )}

            {result && (
              <p className="flex gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />{result}
              </p>
            )}

            <p className="flex gap-2 text-xs text-slate-500">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                Private by design: camera frames and photos are processed on your device and never
                uploaded. Honest limits — auto crop needs a visible page edge, a badly angled photo
                stays angled (retake it straighter), HEIC photos must be converted to JPG first (free HEIC to JPG Converter on this site), and the
                PDF holds page pictures, so text is not selectable. Need searchable text? Run the scan
                through the free <a className="font-semibold text-blue-700 underline" href="/ocr-pdf/">OCR PDF</a> tool.
              </span>
            </p>
          </div>

          <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
            <h2 className="text-xl font-bold text-slate-900">How to scan a document to PDF</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Place the page on a darker, plain surface in good light. Open the camera, hold the phone
              straight above the page so it fills the frame, and capture each page in order — or upload
              photos you already took. Auto crop cuts the table away, the Enhance filter whitens shadowed
              paper, and the trim slider cleans any edge that remains. Check every preview, fix rotation
              or order, then download one A4 PDF. For an ID card, choose ID card mode and add the front
              then the back; both sides land on a single page, ready for forms that ask for one file.
            </p>
          </div>

          <div className="mt-12"><AdSlot slotId="scan-to-pdf-page-bottom" format="horizontal" /></div>
        </div>
      </div>
    </>
  );
};
