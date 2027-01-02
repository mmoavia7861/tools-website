import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle, ArrowDown, ArrowUp, Camera, CheckCircle2, CreditCard, Download,
  FileText, RefreshCcw, RotateCw, ScanLine, ShieldCheck, Trash2, UploadCloud, X,
} from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { AdSlot } from '../components/AdSlot';
import { formatBytes } from '../utils/pdf';
import {
  FULL_CORNERS, FULL_CROP, SCAN_MAX_DIMENSION, SCAN_MAX_PAGES, applyBrightnessContrast,
  applyScanFilter, buildScanPdf, cornersFromCrop, detectDocumentBounds,
  isUsableQuad, sanitizeDocumentName, scanPageJpgName, validateScanFile,
  warpPerspective, warpedSize,
  type CropRect, type ScanCorners, type ScanFilter, type ScanMode, type ScanPageImage,
} from '../utils/scanToPdf';
import { ToolUnavailable } from '../components/ToolUnavailable';
import { TOOL_SCAN_TO_PDF_ENABLED } from '../data/toolFlags';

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
  corners: ScanCorners; // draggable document corners (perspective warp)
  previewUrl: string;
}

const FILTERS: { id: ScanFilter; label: string; hint: string }[] = [
  { id: 'enhance', label: 'Magic Color', hint: 'Shadowed paper goes white, ink dark, colours stay. Best for most scans.' },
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

/** Crop, rotate, filter and JPEG-encode one page on a canvas. */
async function processPage(
  page: ScanPage,
  filter: ScanFilter,
  maxDimension: number,
  quality: number,
  brightness = 0,
  contrast = 0,
): Promise<{ blob: Blob; width: number; height: number }> {
  const image = await loadImage(page.url);
  // Source pixels at a capped size, then perspective-warp the corner quad
  // into a straight rectangle (trim insets the quad toward its centre).
  const srcScale = Math.min(1, (maxDimension * 1.5) / Math.max(image.naturalWidth, image.naturalHeight));
  const srcW = Math.max(1, Math.round(image.naturalWidth * srcScale));
  const srcH = Math.max(1, Math.round(image.naturalHeight * srcScale));
  const src = document.createElement('canvas');
  src.width = srcW; src.height = srcH;
  const srcCtx = src.getContext('2d', { willReadFrequently: true });
  if (!srcCtx) throw new Error('Canvas is not available in this browser.');
  srcCtx.drawImage(image, 0, 0, srcW, srcH);
  const centre = {
    x: page.corners.reduce((sum, c) => sum + c.x, 0) / 4,
    y: page.corners.reduce((sum, c) => sum + c.y, 0) / 4,
  };
  const quad = page.corners.map(c => ({
    x: c.x + (centre.x - c.x) * page.trim,
    y: c.y + (centre.y - c.y) * page.trim,
  })) as ScanCorners;
  const usable = isUsableQuad(quad) ? quad : FULL_CORNERS;
  const size = warpedSize(usable, srcW, srcH, maxDimension);
  const warped = warpPerspective(
    srcCtx.getImageData(0, 0, srcW, srcH).data, srcW, srcH, usable, size.width, size.height);
  const flat = document.createElement('canvas');
  flat.width = size.width; flat.height = size.height;
  const flatCtx = flat.getContext('2d');
  if (!flatCtx) throw new Error('Canvas is not available in this browser.');
  const pixels = new ImageData(new Uint8ClampedArray(warped), size.width, size.height);
  applyScanFilter(pixels.data, filter);
  applyBrightnessContrast(pixels.data, brightness, contrast);
  flatCtx.putImageData(pixels, 0, 0);
  const rotated = page.rotation % 180 !== 0;
  const outW = rotated ? size.height : size.width;
  const outH = rotated ? size.width : size.height;
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available in this browser.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, outW, outH);
  ctx.translate(outW / 2, outH / 2);
  ctx.rotate((page.rotation * Math.PI) / 180);
  ctx.drawImage(flat, -size.width / 2, -size.height / 2);
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
  if (!blob) throw new Error('The page could not be encoded. Try a smaller photo.');
  return { blob, width: outW, height: outH };
}

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Draggable corner handles over the original photo (44px touch targets). */
const CornerEditor: React.FC<{
  page: ScanPage; index: number;
  onChange: (corners: ScanCorners) => void;
}> = ({ page, index, onChange }) => {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const drag = (cornerIndex: number) => (event: React.PointerEvent) => {
    event.preventDefault();
    const box = boxRef.current;
    if (!box) return;
    const move = (e: PointerEvent) => {
      const rect = box.getBoundingClientRect();
      const next = page.corners.map((c, i) => i === cornerIndex
        ? { x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
            y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)) }
        : c) as ScanCorners;
      onChange(next);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  const points = page.corners.map(c => `${c.x * 100},${c.y * 100}`).join(' ');
  return (
    <div ref={boxRef} className="relative mt-2 touch-none select-none overflow-hidden rounded-xl bg-slate-900">
      <img src={page.url} alt={`Original photo for page ${index + 1} — drag the corners to the document edges`}
        className="block w-full" draggable={false} />
      <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polygon points={points} fill="rgba(37,99,235,0.15)" stroke="#2563eb" strokeWidth="0.8" />
      </svg>
      {page.corners.map((corner, i) => (
        <button key={i} type="button"
          aria-label={`Drag corner ${i + 1} of page ${index + 1}`}
          onPointerDown={drag(i)}
          className="absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-blue-600/90 text-xs font-bold text-white shadow"
          style={{ left: `${corner.x * 100}%`, top: `${corner.y * 100}%` }}>
          {i + 1}
        </button>
      ))}
    </div>
  );
};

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
  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(0);
  const [documentName, setDocumentName] = useState('');
  const [editingCorners, setEditingCorners] = useState<number | null>(null);
  const retakeIdRef = useRef<number | null>(null);
  const retakeInputRef = useRef<HTMLInputElement | null>(null);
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
          const { blob } = await processPage(page, filter, 900, 0.82, brightness, contrast);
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
  }, [filter, brightness, contrast, pages.map(p => `${p.id}:${p.rotation}:${p.trim}:${p.corners.map(c => `${c.x.toFixed(3)},${c.y.toFixed(3)}`).join(';')}`).join('|')]);

  const addBlob = async (blob: Blob, name: string) => {
    const retakeId = retakeIdRef.current;
    retakeIdRef.current = null;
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
        corners: crop ? cornersFromCrop(crop) : FULL_CORNERS,
        trim: 0,
        previewUrl: '',
      };
      if (retakeId !== null) {
        setPages(prev => prev.map(item => {
          if (item.id !== retakeId) return item;
          URL.revokeObjectURL(item.url);
          if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
          return { ...page, id: item.id };
        }));
      } else {
        setPages(prev => [...prev, page].slice(0, SCAN_MAX_PAGES));
      }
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
        const { blob, width, height } = await processPage(page, filter, SCAN_MAX_DIMENSION, 0.88, brightness, contrast);
        images.push({ jpeg: new Uint8Array(await blob.arrayBuffer()), width, height });
      }
      const bytes = await buildScanPdf(images, mode, documentName.trim() || undefined);
      const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = sanitizeDocumentName(documentName, mode === 'id-card' ? 'id-card-scan' : 'scanned-document') + '.pdf';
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

  const downloadPageJpg = async (page: ScanPage, index: number) => {
    try {
      const { blob } = await processPage(page, filter, SCAN_MAX_DIMENSION, 0.9, brightness, contrast);
      saveBlob(blob, scanPageJpgName(documentName, index));
    } catch (e) {
      setErrors([e instanceof Error ? e.message : 'That page could not be saved as JPG.']);
    }
  };

  if (!TOOL_SCAN_TO_PDF_ENABLED) return <ToolUnavailable name="Scan to PDF" />;

  return (
    <>
      <SEOHead
        title="Scan to PDF Online Free — Document Scanner | ToolsCresta"
        description="Scan documents to PDF free with your phone camera. Auto edge detection, draggable corners, perspective correction, filters, multi-page. No upload, no sign-up."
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
              Turn paper into a clean PDF with your phone camera or uploaded photos. Drag the four
              corners to the page edges and perspective correction straightens an angled photo into a
              flat rectangle; the Magic Color filter cleans shadows, and ID card front and back can
              share one page. Camera is only used to scan — photos never leave your device.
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

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-slate-600">
                Brightness: {brightness}
                <input type="range" min={-100} max={100} step={1} value={brightness}
                  aria-label="Brightness" onChange={e => setBrightness(Number(e.target.value))}
                  className="mt-1 w-full" />
              </label>
              <label className="block text-xs font-semibold text-slate-600">
                Contrast: {contrast}
                <input type="range" min={-100} max={100} step={1} value={contrast}
                  aria-label="Contrast" onChange={e => setContrast(Number(e.target.value))}
                  className="mt-1 w-full" />
              </label>
            </div>

            <div>
              <label htmlFor="scan-document-name" className="text-sm font-bold text-slate-900">Document name</label>
              <input id="scan-document-name" type="text" value={documentName} maxLength={80}
                onChange={e => setDocumentName(e.target.value)}
                placeholder="e.g. admission-form (PDF downloads with this name)"
                className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none" />
              <p className="mt-1 text-xs text-slate-500">Pages live only in this browser tab — refreshing or closing the page removes them, so download your PDF before leaving.</p>
            </div>
            <input ref={retakeInputRef} type="file" accept="image/*" className="hidden"
              aria-label="Retake page photo"
              onChange={e => { const f = e.target.files?.[0]; if (f) void addFiles([f]); e.target.value = ''; }} />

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
                            onClick={() => updatePage(page.id, { crop: FULL_CROP, autoCropped: false, corners: FULL_CORNERS })}
                            className={iconBtn}><RefreshCcw className="h-4 w-4" /></button>
                        )}
                        <button type="button" aria-label={`Delete page ${index + 1}`}
                          onClick={() => removePage(page.id)}
                          className={`${iconBtn} ml-auto text-red-600 hover:text-red-700`}><Trash2 className="h-4 w-4" /></button>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button type="button" aria-expanded={editingCorners === page.id}
                          onClick={() => setEditingCorners(editingCorners === page.id ? null : page.id)}
                          className="min-h-11 rounded-lg border border-blue-300 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700">
                          {editingCorners === page.id ? 'Done — corners set' : 'Adjust corners'}
                        </button>
                        <button type="button" aria-label={`Retake page ${index + 1}`}
                          onClick={() => { retakeIdRef.current = page.id; retakeInputRef.current?.click(); }}
                          className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                          Retake
                        </button>
                        <button type="button" aria-label={`Download page ${index + 1} as JPG`}
                          onClick={() => void downloadPageJpg(page, index)}
                          className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                          JPG
                        </button>
                      </div>
                      {editingCorners === page.id && (
                        <>
                          <CornerEditor page={page} index={index}
                            onChange={corners => updatePage(page.id, { corners })} />
                          <p className="mt-1 text-xs text-slate-500">Drag each numbered handle onto the matching document corner — the preview above straightens as you drag.</p>
                        </>
                      )}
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
                uploaded, and there is no watermark. Honest limits — corner detection works best when
                the page contrasts with the surface (drag the handles yourself when it misses),
                perspective correction straightens the page shape but cannot sharpen a blurry or
                shadow-covered photo, HEIC photos must be converted to JPG first (free HEIC to JPG Converter on this site), and the
                PDF holds page pictures, so text is not selectable. Need searchable text? Run the scan
                through the free <a className="font-semibold text-blue-700 underline" href="/ocr-pdf/">OCR PDF</a> tool.
              </span>
            </p>
          </div>

          <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
            <h2 className="text-xl font-bold text-slate-900">How to scan a document to PDF</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Place the page on a darker, plain surface in good light. Open the camera and capture each
              page in order — or upload photos you already took. Tap Adjust corners and drag the four
              handles onto the document corners; perspective correction straightens the angled photo
              into a flat rectangle. Pick Magic Color, Grayscale or Black &amp; white, set brightness and
              contrast, retake any blurry page, reorder, name the document, then download one A4 PDF —
              or save any single page as JPG. For an ID card, choose ID card mode and add the front
              then the back; both sides land on a single page, ready for forms that ask for one file.
            </p>
          </div>

          <div className="mt-12"><AdSlot slotId="scan-to-pdf-page-bottom" format="horizontal" /></div>
        </div>
      </div>
    </>
  );
};
