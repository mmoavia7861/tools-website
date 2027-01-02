import React, { useEffect, useRef, useState } from 'react';
import { Download, Eraser, ImagePlus, RotateCcw, Sparkles, Undo2, Wand2 } from 'lucide-react';
import { TurnstileBox } from '../invitation/TurnstileBox';
import { isToolFlagEnabled } from '../data/toolFlags';
import { ToolUnavailable } from '../components/ToolUnavailable';
import { trackToolEvent } from '../utils/toolAnalytics';
import {
  MAGIC_ERASER_MAX_BYTES, MAGIC_ERASER_MAX_PIXELS, UPSCALER_MAX_BYTES,
  UPSCALER_MODEL_URL, fitWithin, maskCoverage, maskProblem, planTiles,
  upscalePlan, validateImageFile,
} from '../utils/phase4Tools';
import {
  DropZone, ErrorBox, Phase4Shell, ProgressBox, SuccessLine,
  primaryButton, saveBlob, secondaryButton, usePhase4Request,
} from './Phase4Shared';

async function loadBitmap(file: File): Promise<ImageBitmap> {
  return createImageBitmap(file);
}

function canvasOf(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function CompareSlider({ before, after, label }: { before: string; after: string; label: string }) {
  const [pos, setPos] = useState(50);
  return (
    <div className="space-y-2">
      <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
        <img src={after} alt={`${label} after`} className="block w-full" />
        <div className="absolute inset-0 overflow-hidden" style={{ width: `${pos}%` }}>
          <img src={before} alt={`${label} before`} className="block h-full max-w-none object-cover"
            style={{ width: `${10000 / Math.max(pos, 1)}%` }} />
        </div>
        <span className="absolute left-2 top-2 rounded bg-slate-900/70 px-2 py-0.5 text-xs font-semibold text-white">Before</span>
        <span className="absolute right-2 top-2 rounded bg-emerald-700/80 px-2 py-0.5 text-xs font-semibold text-white">After</span>
      </div>
      <label className="block text-xs font-semibold text-slate-600">
        Compare before / after
        <input type="range" min={0} max={100} value={pos} aria-label="Before after comparison slider"
          onChange={e => setPos(Number(e.target.value))} className="mt-1 w-full accent-emerald-600" />
      </label>
    </div>
  );
}

/* ---------------- Magic Eraser (plan 7.3) ---------------- */

export const MagicEraserView: React.FC = () => {
  const [originalUrl, setOriginalUrl] = useState('');
  const [resultUrl, setResultUrl] = useState('');
  const [fileName, setFileName] = useState('photo');
  const [brush, setBrush] = useState(48);
  const [painted, setPainted] = useState(false);
  const [format, setFormat] = useState<'image/jpeg' | 'image/png'>('image/jpeg');
  const sourceRef = useRef<HTMLCanvasElement | null>(null);
  const maskRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastRef = useRef<{ x: number; y: number } | null>(null);
  const undoRef = useRef<string[]>([]);
  const { ask, busy, error, setError, remaining, setToken, verifyKey } =
    usePhase4Request('/api/ai/magic-eraser');

  if (!isToolFlagEnabled('/magic-eraser')) return <ToolUnavailable name="Magic Eraser" />;

  const setupMask = (w: number, h: number) => {
    const mask = maskRef.current;
    if (mask) { mask.width = w; mask.height = h; }
    undoRef.current = [];
    setPainted(false);
  };

  const onFile = async (file: File) => {
    setError(''); setResultUrl('');
    const problem = validateImageFile(file, MAGIC_ERASER_MAX_BYTES);
    if (problem) { setError(problem); trackToolEvent('magic-eraser', 'limit_hit'); return; }
    try {
      const bitmap = await loadBitmap(file);
      const size = fitWithin(bitmap.width, bitmap.height, MAGIC_ERASER_MAX_PIXELS);
      const canvas = canvasOf(size.w, size.h);
      canvas.getContext('2d')!.drawImage(bitmap, 0, 0, size.w, size.h);
      bitmap.close();
      sourceRef.current = canvas;
      setFileName(file.name.replace(/\.[^.]+$/, '') || 'photo');
      setOriginalUrl(canvas.toDataURL('image/jpeg', 0.92));
      requestAnimationFrame(() => setupMask(size.w, size.h));
      trackToolEvent('magic-eraser', 'file_selected');
    } catch {
      setError('That photo could not be opened. Please choose a JPG, PNG or WebP photo.');
    }
  };

  const maskPoint = (e: React.PointerEvent) => {
    const mask = maskRef.current!;
    const rect = mask.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (mask.width / rect.width),
      y: (e.clientY - rect.top) * (mask.height / rect.height),
      scale: mask.width / rect.width,
    };
  };

  const stroke = (from: { x: number; y: number }, to: { x: number; y: number }, scale: number) => {
    const ctx = maskRef.current!.getContext('2d')!;
    ctx.strokeStyle = 'rgba(220,38,38,0.85)';
    ctx.fillStyle = 'rgba(220,38,38,0.85)';
    ctx.lineWidth = brush * scale;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    setPainted(true);
  };

  const undo = () => {
    const mask = maskRef.current;
    const prev = undoRef.current.pop();
    if (!mask) return;
    const ctx = mask.getContext('2d')!;
    ctx.clearRect(0, 0, mask.width, mask.height);
    if (prev) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0);
      img.src = prev;
    } else setPainted(false);
  };

  const erase = async () => {
    const source = sourceRef.current;
    const mask = maskRef.current;
    if (!source || !mask) { setError('Choose a photo first.'); return; }
    const alpha: number[] = [];
    const data = mask.getContext('2d')!.getImageData(0, 0, mask.width, mask.height).data;
    for (let i = 3; i < data.length; i += 16) alpha.push(data[i]);
    const problem = maskProblem(maskCoverage(alpha));
    if (problem) { setError(problem); return; }
    if (Math.max(source.width, source.height) / Math.min(source.width, source.height) > 4) {
      setError('That photo is very wide or tall for the AI. Crop it closer to the object first, then erase.');
      return;
    }
    trackToolEvent('magic-eraser', 'process_start');
    // AI input must be smaller than 512x512: send the photo with the
    // brushed area painted solid red, plus the black/white mask.
    const inputSize = fitWithin(source.width, source.height, 511);
    const overlay = canvasOf(inputSize.w, inputSize.h);
    const octx = overlay.getContext('2d')!;
    octx.drawImage(source, 0, 0, inputSize.w, inputSize.h);
    const red = canvasOf(inputSize.w, inputSize.h);
    const rctx = red.getContext('2d')!;
    rctx.fillStyle = '#ff0000';
    rctx.fillRect(0, 0, inputSize.w, inputSize.h);
    rctx.globalCompositeOperation = 'destination-in';
    rctx.drawImage(mask, 0, 0, inputSize.w, inputSize.h);
    octx.drawImage(red, 0, 0);
    const maskExport = canvasOf(inputSize.w, inputSize.h);
    const mctx = maskExport.getContext('2d')!;
    mctx.fillStyle = '#000000';
    mctx.fillRect(0, 0, inputSize.w, inputSize.h);
    const white = canvasOf(inputSize.w, inputSize.h);
    const wctx = white.getContext('2d')!;
    wctx.fillStyle = '#ffffff';
    wctx.fillRect(0, 0, inputSize.w, inputSize.h);
    wctx.globalCompositeOperation = 'destination-in';
    wctx.drawImage(mask, 0, 0, inputSize.w, inputSize.h);
    mctx.drawImage(white, 0, 0);
    const outputSize = fitWithin(source.width, source.height, 1024);
    const data2 = await ask({
      image: overlay.toDataURL('image/jpeg', 0.9),
      mask: maskExport.toDataURL('image/png'),
      width: Math.max(256, outputSize.w),
      height: Math.max(256, outputSize.h),
    });
    if (!data2 || typeof data2.image !== 'string') { trackToolEvent('magic-eraser', 'error'); return; }
    // Paste back ONLY the brushed region (feathered) onto the original,
    // so everything outside the brush stays original pixels.
    const ai = new Image();
    ai.onload = () => {
      const result = canvasOf(source.width, source.height);
      const ctx = result.getContext('2d')!;
      ctx.drawImage(source, 0, 0);
      const patch = canvasOf(source.width, source.height);
      const pctx = patch.getContext('2d')!;
      pctx.drawImage(ai, 0, 0, source.width, source.height);
      pctx.globalCompositeOperation = 'destination-in';
      try { pctx.filter = 'blur(3px)'; } catch { /* older browser: hard edge */ }
      pctx.drawImage(mask, 0, 0);
      ctx.drawImage(patch, 0, 0);
      sourceRef.current = result;
      setResultUrl(result.toDataURL('image/jpeg', 0.92));
      setupMask(source.width, source.height);
      trackToolEvent('magic-eraser', 'success');
    };
    ai.onerror = () => setError('The cleaned photo could not be opened. Please try again — your free erase was not used twice.');
    ai.src = data2.image;
  };

  const download = () => {
    const source = sourceRef.current;
    if (!source) return;
    source.toBlob(blob => {
      if (blob) {
        saveBlob(blob, `${fileName}-magic-erased.${format === 'image/png' ? 'png' : 'jpg'}`);
        trackToolEvent('magic-eraser', 'download');
      }
    }, format, 0.92);
  };

  return (
    <Phase4Shell id="magic-eraser" badge={<><Eraser className="h-3.5 w-3.5" /> AI object remover · 3 free/day</>}>
      {!originalUrl ? (
        <DropZone label="Choose a photo to clean" accept="image/jpeg,image/png,image/webp"
          hint="JPG, PNG or WebP up to 5 MB. Brush over what to remove — 3 free photos a day."
          onFile={onFile} icon={<ImagePlus className="h-8 w-8" />} />
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            {resultUrl
              ? 'Done — compare below. Brush another area on the cleaned photo to erase more (uses another free erase), or download.'
              : 'Brush over the object or person you want to remove. Paint a little beyond its edge.'}
          </p>
          <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
            <img src={resultUrl || originalUrl} alt="Photo to erase from" className="block w-full select-none" draggable={false} />
            <canvas ref={maskRef} aria-label="Brush mask over the area to erase"
              className="absolute inset-0 h-full w-full touch-none"
              onPointerDown={e => {
                (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId);
                if (maskRef.current) undoRef.current.push(maskRef.current.toDataURL());
                if (undoRef.current.length > 20) undoRef.current.shift();
                drawingRef.current = true;
                const p = maskPoint(e);
                lastRef.current = p;
                stroke(p, p, p.scale);
              }}
              onPointerMove={e => {
                if (!drawingRef.current || !lastRef.current) return;
                const p = maskPoint(e);
                stroke(lastRef.current, p, p.scale);
                lastRef.current = p;
              }}
              onPointerUp={() => { drawingRef.current = false; lastRef.current = null; }}
              onPointerCancel={() => { drawingRef.current = false; lastRef.current = null; }} />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-700">
              Brush size
              <input type="range" min={12} max={140} value={brush} aria-label="Brush size"
                onChange={e => setBrush(Number(e.target.value))} className="accent-red-600" />
            </label>
            <button type="button" onClick={undo} disabled={busy} className={secondaryButton}>
              <Undo2 className="h-4 w-4" /> Undo stroke
            </button>
            <button type="button" disabled={busy}
              onClick={() => { setOriginalUrl(''); setResultUrl(''); sourceRef.current = null; }}
              className={secondaryButton}>
              <RotateCcw className="h-4 w-4" /> Choose another photo
            </button>
          </div>
          <TurnstileBox key={verifyKey} onToken={setToken} />
          <button type="button" onClick={erase} disabled={busy || !painted} className={primaryButton}>
            <Wand2 className="h-4 w-4" /> {busy ? 'Erasing…' : 'Erase object'}
          </button>
          {remaining !== null && (
            <p className="text-xs font-medium text-slate-600">{remaining} free erase{remaining === 1 ? '' : 's'} left today.</p>
          )}
          {resultUrl && (
            <div className="space-y-3">
              <SuccessLine>Object erased — only the brushed area was rebuilt.</SuccessLine>
              <CompareSlider before={originalUrl} after={resultUrl} label="Magic Eraser" />
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-700">
                  Format
                  <select value={format} onChange={e => setFormat(e.target.value as typeof format)}
                    className="min-h-11 rounded-lg border border-slate-300 bg-white px-2" aria-label="Download format">
                    <option value="image/jpeg">JPG</option>
                    <option value="image/png">PNG</option>
                  </select>
                </label>
                <button type="button" onClick={download} className={primaryButton}>
                  <Download className="h-4 w-4" /> Download cleaned photo
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      <ErrorBox message={error} />
    </Phase4Shell>
  );
};

/* ---------------- AI Upscaler (plan 7.4) ---------------- */

interface OrtLike {
  env: { wasm: { numThreads: number; wasmPaths?: { wasm: string; mjs: string } } };
  InferenceSession: { create: (data: ArrayBuffer, opts: object) => Promise<OrtSession> };
  Tensor: new (type: string, data: Float32Array, dims: number[]) => unknown;
}
interface OrtSession {
  run: (feeds: Record<string, unknown>) => Promise<Record<string, { data: Float32Array; dims: number[] }>>;
  release?: () => Promise<void>;
}

let ortPromise: Promise<OrtLike> | null = null;
let sessionPromise: Promise<OrtSession> | null = null;

async function loadModelBytes(onProgress: (percent: number) => void): Promise<ArrayBuffer> {
  try {
    const cache = await caches.open('toolscresta-models-v1');
    const hit = await cache.match(UPSCALER_MODEL_URL);
    if (hit) { onProgress(100); return hit.arrayBuffer(); }
  } catch { /* Cache API unavailable: plain fetch below */ }
  const response = await fetch(UPSCALER_MODEL_URL);
  if (!response.ok || !response.body) throw new Error('model-download');
  const total = Number(response.headers.get('content-length') || 0);
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    if (total) onProgress(Math.min(100, Math.round((loaded / total) * 100)));
  }
  const bytes = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try {
    const cache = await caches.open('toolscresta-models-v1');
    await cache.put(UPSCALER_MODEL_URL, new Response(bytes.slice().buffer));
  } catch { /* caching is best-effort */ }
  return bytes.buffer;
}

export const AiUpscalerView: React.FC = () => {
  const [originalUrl, setOriginalUrl] = useState('');
  const [resultUrl, setResultUrl] = useState('');
  const [fileName, setFileName] = useState('photo');
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [scale, setScale] = useState<2 | 4>(2);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState('');
  const [percent, setPercent] = useState(0);
  const [error, setError] = useState('');
  const [format, setFormat] = useState<'image/png' | 'image/jpeg'>('image/png');
  const sourceRef = useRef<HTMLCanvasElement | null>(null);
  const resultRef = useRef<HTMLCanvasElement | null>(null);
  const cancelRef = useRef(false);
  const startedRef = useRef(0);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(() => setElapsed((Date.now() - startedRef.current) / 1000), 500);
    return () => clearInterval(timer);
  }, [busy]);

  if (!isToolFlagEnabled('/ai-upscaler')) return <ToolUnavailable name="AI Image Upscaler" />;

  const onFile = async (file: File) => {
    setError(''); setResultUrl('');
    const problem = validateImageFile(file, UPSCALER_MAX_BYTES);
    if (problem) { setError(problem); trackToolEvent('ai-upscaler', 'limit_hit'); return; }
    try {
      const bitmap = await loadBitmap(file);
      const canvas = canvasOf(bitmap.width, bitmap.height);
      canvas.getContext('2d')!.drawImage(bitmap, 0, 0);
      setDims({ w: bitmap.width, h: bitmap.height });
      bitmap.close();
      sourceRef.current = canvas;
      setFileName(file.name.replace(/\.[^.]+$/, '') || 'photo');
      setOriginalUrl(canvas.toDataURL('image/jpeg', 0.92));
      trackToolEvent('ai-upscaler', 'file_selected');
    } catch {
      setError('That photo could not be opened. Please choose a JPG, PNG or WebP photo.');
    }
  };

  const upscale = async () => {
    const source = sourceRef.current;
    if (!source || !dims) { setError('Choose a photo first.'); return; }
    const plan = upscalePlan(dims.w, dims.h, scale);
    if ('error' in plan) { setError(plan.error); trackToolEvent('ai-upscaler', 'limit_hit'); return; }
    setBusy(true); setError(''); setResultUrl('');
    cancelRef.current = false;
    startedRef.current = Date.now(); setElapsed(0);
    trackToolEvent('ai-upscaler', 'process_start');
    try {
      setStage('Loading the Real-ESRGAN model (about 5 MB, first use only, then cached)…');
      setPercent(2);
      if (!ortPromise) {
        ortPromise = import('onnxruntime-web/wasm') as unknown as Promise<OrtLike>;
      }
      const ort = await ortPromise;
      ort.env.wasm.numThreads = 1;
      // Point the runtime at the exact wasm/mjs assets Vite emitted;
      // without this it guesses a sibling filename that is not in dist
      // and session creation 404s (found in real-file smoke test).
      const [wasmAsset, mjsAsset] = await Promise.all([
        import('../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm?url'),
        import('../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs?url'),
      ]);
      ort.env.wasm.wasmPaths = { wasm: wasmAsset.default, mjs: mjsAsset.default };
      if (!sessionPromise) {
        sessionPromise = (async () => {
          const bytes = await loadModelBytes(p => setPercent(2 + Math.round(p * 0.18)));
          return ort.InferenceSession.create(bytes, { executionProviders: ['wasm'] });
        })();
      }
      const session = await sessionPromise;
      const tiles = planTiles(dims.w, dims.h, 256, 16);
      const big = canvasOf(dims.w * 4, dims.h * 4);
      const bigCtx = big.getContext('2d')!;
      const sourceCtx = source.getContext('2d', { willReadFrequently: true })!;
      for (let i = 0; i < tiles.length; i++) {
        if (cancelRef.current) throw new Error('cancelled');
        const tile = tiles[i];
        setStage(`Upscaling tile ${i + 1} of ${tiles.length} with Real-ESRGAN…`);
        setPercent(20 + Math.round(((i) / tiles.length) * 78));
        const imageData = sourceCtx.getImageData(tile.x, tile.y, tile.w, tile.h);
        const pixels = new Float32Array(3 * tile.w * tile.h);
        const plane = tile.w * tile.h;
        for (let p = 0; p < plane; p++) {
          pixels[p] = imageData.data[p * 4] / 255;
          pixels[plane + p] = imageData.data[p * 4 + 1] / 255;
          pixels[2 * plane + p] = imageData.data[p * 4 + 2] / 255;
        }
        const feeds = { input: new ort.Tensor('float32', pixels, [1, 3, tile.h, tile.w]) };
        const output = (await session.run(feeds)).output;
        const outW = tile.w * 4;
        const outH = tile.h * 4;
        const tileCanvas = canvasOf(outW, outH);
        const tileCtx = tileCanvas.getContext('2d')!;
        const outData = tileCtx.createImageData(outW, outH);
        const outPlane = outW * outH;
        for (let p = 0; p < outPlane; p++) {
          outData.data[p * 4] = Math.max(0, Math.min(255, Math.round(output.data[p] * 255)));
          outData.data[p * 4 + 1] = Math.max(0, Math.min(255, Math.round(output.data[outPlane + p] * 255)));
          outData.data[p * 4 + 2] = Math.max(0, Math.min(255, Math.round(output.data[2 * outPlane + p] * 255)));
          outData.data[p * 4 + 3] = 255;
        }
        tileCtx.putImageData(outData, 0, 0);
        // Paste only the non-overlap core so tile seams never show.
        const coreLeft = tile.x === 0 ? 0 : 8;
        const coreTop = tile.y === 0 ? 0 : 8;
        const coreRight = tile.x + tile.w >= dims.w ? tile.w : tile.w - 8;
        const coreBottom = tile.y + tile.h >= dims.h ? tile.h : tile.h - 8;
        bigCtx.drawImage(tileCanvas,
          coreLeft * 4, coreTop * 4, (coreRight - coreLeft) * 4, (coreBottom - coreTop) * 4,
          (tile.x + coreLeft) * 4, (tile.y + coreTop) * 4,
          (coreRight - coreLeft) * 4, (coreBottom - coreTop) * 4);
        await new Promise(resolve => setTimeout(resolve, 0));
      }
      let finalCanvas = big;
      if (scale === 2) {
        // Real-ESRGAN's own outscale method: 4x model, then halve.
        finalCanvas = canvasOf(plan.outW, plan.outH);
        const ctx = finalCanvas.getContext('2d')!;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(big, 0, 0, plan.outW, plan.outH);
      }
      resultRef.current = finalCanvas;
      setPercent(100);
      setResultUrl(finalCanvas.toDataURL('image/jpeg', 0.92));
      trackToolEvent('ai-upscaler', 'success');
    } catch (e) {
      sessionPromise = null;
      if (e instanceof Error && e.message === 'cancelled') {
        setError('Upscaling cancelled. Your photo is unchanged.');
      } else {
        setError('The AI model could not load or finish on this device. Check your connection and try again — a computer is faster and more reliable for large photos.');
        trackToolEvent('ai-upscaler', 'error');
      }
    } finally {
      setBusy(false);
    }
  };

  const download = () => {
    const result = resultRef.current;
    if (!result) return;
    result.toBlob(blob => {
      if (blob) {
        saveBlob(blob, `${fileName}-upscaled-${scale}x.${format === 'image/png' ? 'png' : 'jpg'}`);
        trackToolEvent('ai-upscaler', 'download');
      }
    }, format, 0.92);
  };

  return (
    <Phase4Shell id="ai-upscaler" badge={<><Sparkles className="h-3.5 w-3.5" /> Real-ESRGAN in your browser · no upload</>}>
      {!originalUrl ? (
        <DropZone label="Choose a photo to upscale" accept="image/jpeg,image/png,image/webp"
          hint="JPG, PNG or WebP up to 10 MB and 2048 pixels. First use downloads the 5 MB AI model, then it stays cached."
          onFile={onFile} icon={<ImagePlus className="h-8 w-8" />} />
      ) : (
        <div className="space-y-4">
          <img src={originalUrl} alt="Photo to upscale" className="max-h-80 w-full rounded-xl border border-slate-200 object-contain bg-slate-100" />
          {dims && <p className="text-sm text-slate-600">Original: {dims.w} × {dims.h} pixels. {scale}x result: {dims.w * scale} × {dims.h * scale} pixels.</p>}
          <div className="flex flex-wrap gap-2" role="group" aria-label="Upscale factor">
            {([2, 4] as const).map(value => (
              <button key={value} type="button" disabled={busy} onClick={() => setScale(value)}
                aria-pressed={scale === value}
                className={`min-h-11 rounded-lg px-5 py-2 text-sm font-semibold ${scale === value
                  ? 'bg-emerald-600 text-white' : 'border border-slate-300 bg-white text-slate-700'}`}>
                {value}x{value === 2 ? ' (faster)' : ''}
              </button>
            ))}
            <button type="button" disabled={busy}
              onClick={() => { setOriginalUrl(''); setResultUrl(''); sourceRef.current = null; }}
              className={secondaryButton}>
              <RotateCcw className="h-4 w-4" /> Choose another photo
            </button>
          </div>
          <p className="text-xs text-slate-500">On a phone this can take a minute or more — keep the screen on. A computer is faster for 4x.</p>
          <button type="button" onClick={upscale} disabled={busy} className={primaryButton}>
            <Sparkles className="h-4 w-4" /> {busy ? 'Upscaling…' : `Upscale image ${scale}x`}
          </button>
          {busy && (
            <ProgressBox stage={stage} percent={percent} elapsedSeconds={elapsed}
              onCancel={() => { cancelRef.current = true; }} cancelLabel="Cancel upscaling" />
          )}
          {resultUrl && dims && (
            <div className="space-y-3">
              <SuccessLine>Upscaled to {dims.w * scale} × {dims.h * scale} pixels with Real-ESRGAN.</SuccessLine>
              <CompareSlider before={originalUrl} after={resultUrl} label="AI Upscaler" />
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-700">
                  Format
                  <select value={format} onChange={e => setFormat(e.target.value as typeof format)}
                    className="min-h-11 rounded-lg border border-slate-300 bg-white px-2" aria-label="Download format">
                    <option value="image/png">PNG</option>
                    <option value="image/jpeg">JPG</option>
                  </select>
                </label>
                <button type="button" onClick={download} className={primaryButton}>
                  <Download className="h-4 w-4" /> Download upscaled photo
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      <ErrorBox message={error} />
    </Phase4Shell>
  );
};
