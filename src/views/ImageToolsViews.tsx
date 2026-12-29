import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle, CheckCircle2, Download, ImageDown, Images, RefreshCcw,
  RotateCcw, Scaling, ShieldCheck, UploadCloud, X,
} from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { AdSlot } from '../components/AdSlot';
import { formatBytes } from '../utils/pdf';
import { createZip } from '../utils/splitPdf';
import {
  IMAGE_MAX_FILES, compressToTarget, explicitDimensions, fitDimensions,
  formatFromName, percentDimensions, processImage, readImageInfo,
  type ImageJobResult, type ImageOutputFormat,
} from '../utils/imageTools';

interface PickedImage {
  file: File;
  width: number;
  height: number;
  previewUrl: string;
}

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const btn = (active: boolean) =>
  `text-left rounded-xl border p-4 transition ${active ? 'border-blue-600 bg-blue-50/60' : 'border-slate-200 bg-slate-50 hover:border-slate-300'}`;
const labelClass = 'block text-sm font-bold text-slate-900';
const inputClass = 'mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none';

interface ShellProps {
  title: string;
  description: string;
  canonicalPath: string;
  badge: string;
  heading: string;
  intro: string;
  icon: React.ReactNode;
  dropLabel: string;
  howHeading: string;
  howText: string;
  adSlotId: string;
  children: (images: PickedImage[], run: (job: (image: PickedImage) => Promise<ImageJobResult>) => Promise<void>, busy: boolean) => React.ReactNode;
}

/** Shared picker + batch runner + results for the three image tools. */
const ImageToolShell: React.FC<ShellProps> = (props) => {
  const [images, setImages] = useState<PickedImage[]>([]);
  const [results, setResults] = useState<ImageJobResult[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => () => { images.forEach(image => URL.revokeObjectURL(image.previewUrl)); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const addFiles = async (files: FileList | File[]) => {
    const picked = [...files].slice(0, IMAGE_MAX_FILES);
    const next: PickedImage[] = [];
    const problems: string[] = [];
    if (files.length > IMAGE_MAX_FILES) problems.push(`Only the first ${IMAGE_MAX_FILES} images were added (batch limit).`);
    for (const file of picked) {
      try {
        const info = await readImageInfo(file);
        next.push({ file, ...info, previewUrl: URL.createObjectURL(file) });
      } catch (e) {
        problems.push(e instanceof Error ? e.message : `${file.name}: could not be read.`);
      }
    }
    setImages(prev => [...prev, ...next].slice(0, IMAGE_MAX_FILES));
    setErrors(problems);
    setResults([]);
  };

  const remove = (index: number) => {
    setImages(prev => {
      URL.revokeObjectURL(prev[index].previewUrl);
      return prev.filter((_, i) => i !== index);
    });
    setResults([]);
  };

  const reset = () => {
    images.forEach(image => URL.revokeObjectURL(image.previewUrl));
    setImages([]);
    setResults([]);
    setErrors([]);
    setDone(0);
  };

  const run = async (job: (image: PickedImage) => Promise<ImageJobResult>) => {
    if (!images.length || busy) return;
    setBusy(true);
    setDone(0);
    setResults([]);
    const output: ImageJobResult[] = [];
    const problems: string[] = [];
    for (const image of images) {
      try {
        output.push(await job(image));
      } catch (e) {
        problems.push(e instanceof Error ? e.message : `${image.file.name}: processing failed.`);
      }
      setDone(output.length + problems.length);
    }
    setResults(output);
    setErrors(problems);
    setBusy(false);
  };

  const downloadZip = async () => {
    const files = await Promise.all(results.map(async result => ({
      name: result.name,
      data: new Uint8Array(await result.blob.arrayBuffer()),
    })));
    saveBlob(new Blob([createZip(files) as unknown as BlobPart], { type: 'application/zip' }), 'toolscresta-images.zip');
  };

  return (
    <>
      <SEOHead
        title={props.title}
        description={props.description}
        canonicalPath={props.canonicalPath}
        jsonLd={{ '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: `ToolsCresta ${props.heading}`, applicationCategory: 'MultimediaApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } }}
      />
      <div className="py-10 pb-28 bg-[#F8FAFC]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 border border-blue-200/80 mb-3">
              {props.icon}<span>{props.badge}</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{props.heading}</h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600">{props.intro}</p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 sm:p-10 space-y-6">
            <div
              onDrop={e => { e.preventDefault(); if (e.dataTransfer.files.length) void addFiles(e.dataTransfer.files); }}
              onDragOver={e => e.preventDefault()}
              onClick={() => inputRef.current?.click()}
              className="cursor-pointer border-2 border-dashed border-slate-300 rounded-2xl p-10 text-center hover:border-blue-500 hover:bg-blue-50/20 transition group"
            >
              <input
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                multiple
                className="hidden"
                aria-label={props.dropLabel}
                onChange={e => { if (e.target.files?.length) void addFiles(e.target.files); e.target.value = ''; }}
              />
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 group-hover:scale-105 transition">
                <UploadCloud className="h-8 w-8" />
              </div>
              <h2 className="mt-4 text-base font-bold text-slate-900">Click to select or drag &amp; drop your images</h2>
              <p className="mt-1 text-xs text-slate-500">
                JPG, PNG or WebP, up to {IMAGE_MAX_FILES} images, 25 MB each. Processed in your browser — nothing is uploaded.
              </p>
            </div>

            {images.length > 0 && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900">
                    {images.length} {images.length === 1 ? 'image' : 'images'} selected
                  </h2>
                  <button type="button" onClick={reset} disabled={busy} className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 font-medium">
                    <RotateCcw className="h-3.5 w-3.5" /><span>Start over</span>
                  </button>
                </div>
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {images.map((image, index) => (
                    <li key={`${image.file.name}-${index}`} className="relative rounded-xl border border-slate-200 bg-slate-50 p-2">
                      <img src={image.previewUrl} alt={image.file.name} className="h-24 w-full rounded-lg object-contain bg-white" />
                      <p className="mt-2 truncate text-[11px] font-semibold text-slate-700">{image.file.name}</p>
                      <p className="text-[11px] text-slate-500">{image.width}×{image.height} · {formatBytes(image.file.size)}</p>
                      <button
                        type="button"
                        aria-label={`Remove ${image.file.name}`}
                        onClick={() => remove(index)}
                        disabled={busy}
                        className="absolute right-1.5 top-1.5 rounded-full bg-white/90 p-1 text-slate-500 shadow hover:text-red-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>

                {props.children(images, run, busy)}

                <p className="flex items-center gap-2 text-xs text-slate-700 font-medium">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <span>On-device processing — your images never leave this device, and downloads carry no watermark.</span>
                </p>
                {busy && (
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={images.length} aria-label="Processing progress">
                    <div className="h-full bg-blue-600 transition-all" style={{ width: `${images.length ? (done / images.length) * 100 : 0}%` }} />
                  </div>
                )}
              </div>
            )}

            {errors.length > 0 && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Please check</p>
                  {errors.map((message, i) => <p key={i} className="mt-0.5">{message}</p>)}
                </div>
              </div>
            )}

            {results.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 sm:p-8 space-y-5">
                <div className="flex items-center gap-2 text-emerald-700 text-sm font-bold">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <span>{results.length} {results.length === 1 ? 'image' : 'images'} ready</span>
                </div>
                <ul className="space-y-2 text-xs text-slate-700">
                  {results.map((result, i) => {
                    const saved = result.originalSize > 0
                      ? Math.round((1 - result.blob.size / result.originalSize) * 100)
                      : 0;
                    return (
                      <li key={`${result.name}-${i}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white border border-slate-200 px-4 py-3">
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-slate-900">{result.name}</span>
                          <span className="text-slate-500">
                            {result.originalWidth}×{result.originalHeight} → {result.width}×{result.height} ·{' '}
                            {formatBytes(result.originalSize)} → {formatBytes(result.blob.size)}
                            {saved > 0 ? ` (${saved}% smaller)` : saved < 0 ? ` (${Math.abs(saved)}% larger — keep the original if size matters)` : ''}
                            {result.targetMissed ? ' · target size could not be reached; this is the smallest honest result' : ''}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => saveBlob(result.blob, result.name)}
                          className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition"
                        >
                          <Download className="h-3.5 w-3.5" /> Download
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {results.length > 1 && (
                  <button
                    type="button"
                    onClick={() => void downloadZip()}
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 px-6 text-sm font-semibold text-white hover:bg-emerald-700 transition"
                  >
                    <Download className="h-4 w-4" /><span>Download all {results.length} images (ZIP)</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="mt-12"><AdSlot slotId={props.adSlotId} format="horizontal" /></div>

          <div className="mt-16 bg-white rounded-2xl border border-slate-200/90 p-8 sm:p-12">
            <h2 className="text-2xl font-bold text-slate-900">{props.howHeading}</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">{props.howText}</p>
          </div>
        </div>
      </div>
    </>
  );
};

const runButtonClass = 'w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 px-6 font-semibold text-white shadow-md shadow-blue-500/20 hover:bg-blue-700 disabled:opacity-50 transition';

export const ImageCompressorView: React.FC = () => {
  const [mode, setMode] = useState<'quality' | 'target'>('quality');
  const [quality, setQuality] = useState(80);
  const [targetKb, setTargetKb] = useState(100);
  const [format, setFormat] = useState<'jpg' | 'webp'>('jpg');

  return (
    <ImageToolShell
      title="Image Compressor Online Free | ToolsCresta"
      description="Compress JPG, PNG and WebP images free in your browser: quality slider or compress to a target size like 100 KB, batch up to 20 images. No sign up, no upload."
      canonicalPath="/image-compressor"
      badge="Smaller Images • Files Stay on Your Device"
      heading="Image Compressor Online Free"
      intro="Shrink JPG, PNG and WebP images with a quality slider, or compress to a target size such as under 100 KB for a form upload. Real before-and-after sizes, batch up to 20 images, and nothing is uploaded."
      icon={<ImageDown className="h-3.5 w-3.5" />}
      dropLabel="Select images to compress"
      howHeading="How to compress an image"
      howText="Select your images, then either pick a quality (80% is a good balance for photos) or set a target size in KB and let the tool lower quality first and dimensions only if it has to. Output is JPG or WebP because PNG cannot shrink by quality — a PNG photo re-encoded as JPG is usually far smaller. If a result comes out larger than the original, the tool says so plainly instead of pretending it helped. Everything runs in your browser, so your images are never uploaded."
      adSlotId="image-compressor-page-bottom"
    >
      {(images, run, busy) => (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Compression mode">
            <button type="button" role="radio" aria-checked={mode === 'quality'} disabled={busy} onClick={() => setMode('quality')} className={btn(mode === 'quality')}>
              <span className="block text-sm font-bold text-slate-900">Quality slider</span>
              <span className="mt-1 block text-xs text-slate-500">You choose the quality; dimensions stay the same.</span>
            </button>
            <button type="button" role="radio" aria-checked={mode === 'target'} disabled={busy} onClick={() => setMode('target')} className={btn(mode === 'target')}>
              <span className="block text-sm font-bold text-slate-900">Target size (KB)</span>
              <span className="mt-1 block text-xs text-slate-500">For forms that demand, say, under 100 KB. Quality drops first, size only if needed.</span>
            </button>
          </div>
          {mode === 'quality' ? (
            <div>
              <label htmlFor="compress-quality" className={labelClass}>Quality: {quality}%</label>
              <input id="compress-quality" type="range" min={10} max={100} step={1} value={quality} disabled={busy}
                onChange={e => setQuality(Number(e.target.value))} className="mt-2 w-full" />
              <p className="mt-1 text-xs text-slate-500">Lower quality means a smaller file. Below about 60% photos start to look soft.</p>
            </div>
          ) : (
            <div>
              <label htmlFor="compress-target" className={labelClass}>Compress each image to under (KB)</label>
              <input id="compress-target" type="number" min={5} max={10240} value={targetKb} disabled={busy}
                onChange={e => setTargetKb(Math.max(5, Number(e.target.value) || 100))} className={inputClass} />
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Output format">
            {(['jpg', 'webp'] as const).map(option => (
              <button key={option} type="button" role="radio" aria-checked={format === option} disabled={busy} onClick={() => setFormat(option)} className={btn(format === option)}>
                <span className="block text-sm font-bold text-slate-900">{option.toUpperCase()} output</span>
                <span className="mt-1 block text-xs text-slate-500">
                  {option === 'jpg' ? 'Works everywhere; transparency becomes a white background.' : 'Usually smaller than JPG and keeps transparency.'}
                </span>
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(image => mode === 'target'
              ? compressToTarget(image.file, targetKb * 1024, format)
              : processImage(image.file, {
                  format, quality: quality / 100, width: image.width, height: image.height, suffix: '-compressed',
                }))}
            className={runButtonClass}
          >
            {busy ? <span>Compressing…</span> : <span>Compress {images.length === 1 ? 'image' : `${images.length} images`}</span>}
          </button>
        </>
      )}
    </ImageToolShell>
  );
};

const RESIZE_PRESETS = [
  { label: 'Instagram post', detail: 'Fit inside 1080×1080', width: 1080, height: 1080 },
  { label: 'Instagram story / reel cover', detail: 'Fit inside 1080×1920', width: 1080, height: 1920 },
  { label: 'YouTube thumbnail', detail: 'Fit inside 1280×720', width: 1280, height: 720 },
  { label: 'Passport photo', detail: 'Fit inside 413×531 (35×45 mm at 300 DPI)', width: 413, height: 531 },
] as const;

export const ImageResizerView: React.FC = () => {
  const [mode, setMode] = useState<'pixels' | 'percent' | 'preset'>('pixels');
  const [width, setWidth] = useState('');
  const [height, setHeight] = useState('');
  const [lock, setLock] = useState(true);
  const [percent, setPercent] = useState(50);
  const [preset, setPreset] = useState(0);
  const [format, setFormat] = useState<'same' | ImageOutputFormat>('same');

  return (
    <ImageToolShell
      title="Image Resizer Online Free | ToolsCresta"
      description="Resize JPG, PNG and WebP images free in your browser: exact pixels, percentage, or presets like Instagram 1080x1080. Batch, no sign up, no upload."
      canonicalPath="/image-resizer"
      badge="Exact Pixels or Presets • Files Stay on Your Device"
      heading="Image Resizer Online Free"
      intro="Resize images to exact pixels, by percentage, or to a ready preset — Instagram 1080×1080, YouTube thumbnail 1280×720, story 1080×1920, passport size. Batch up to 20 images, nothing uploaded."
      icon={<Scaling className="h-3.5 w-3.5" />}
      dropLabel="Select images to resize"
      howHeading="How to resize an image"
      howText="Select your images and choose how to size them: type a width or height in pixels (with the aspect lock on, the other side follows so nothing stretches), scale by percentage, or pick a preset box the image is fitted inside without cropping. Turn the lock off only when a form demands exact width and height — the picture will stretch to fit. Output can keep each image's original format, so a transparent PNG stays transparent. Resizing runs in your browser; your images are never uploaded."
      adSlotId="image-resizer-page-bottom"
    >
      {(images, run, busy) => (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" role="radiogroup" aria-label="Resize mode">
            {([
              ['pixels', 'Pixels', 'Exact width and/or height.'],
              ['percent', 'Percentage', 'Scale every image by the same %.'],
              ['preset', 'Preset size', 'Instagram, YouTube, passport and more.'],
            ] as const).map(([value, title, detail]) => (
              <button key={value} type="button" role="radio" aria-checked={mode === value} disabled={busy} onClick={() => setMode(value)} className={btn(mode === value)}>
                <span className="block text-sm font-bold text-slate-900">{title}</span>
                <span className="mt-1 block text-xs text-slate-500">{detail}</span>
              </button>
            ))}
          </div>
          {mode === 'pixels' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="resize-width" className={labelClass}>Width (px)</label>
                  <input id="resize-width" type="number" min={1} max={12000} value={width} disabled={busy}
                    placeholder={images[0] ? String(images[0].width) : ''} onChange={e => setWidth(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="resize-height" className={labelClass}>Height (px)</label>
                  <input id="resize-height" type="number" min={1} max={12000} value={height} disabled={busy}
                    placeholder={images[0] ? String(images[0].height) : ''} onChange={e => setHeight(e.target.value)} className={inputClass} />
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={lock} disabled={busy} onChange={e => setLock(e.target.checked)} className="h-4 w-4" />
                Keep aspect ratio (no stretching). Leave one side empty to size by the other side.
              </label>
              {!lock && width && height && (
                <p className="text-xs text-amber-700">Aspect lock is off: images will be stretched to exactly {width}×{height}.</p>
              )}
            </div>
          )}
          {mode === 'percent' && (
            <div>
              <label htmlFor="resize-percent" className={labelClass}>Scale: {percent}%</label>
              <input id="resize-percent" type="range" min={1} max={200} step={1} value={percent} disabled={busy}
                onChange={e => setPercent(Number(e.target.value))} className="mt-2 w-full" />
              <p className="mt-1 text-xs text-slate-500">50% makes width and height half. Over 100% enlarges and can look soft.</p>
            </div>
          )}
          {mode === 'preset' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Preset size">
              {RESIZE_PRESETS.map((option, index) => (
                <button key={option.label} type="button" role="radio" aria-checked={preset === index} disabled={busy} onClick={() => setPreset(index)} className={btn(preset === index)}>
                  <span className="block text-sm font-bold text-slate-900">{option.label}</span>
                  <span className="mt-1 block text-xs text-slate-500">{option.detail}. Fitted inside, never cropped or stretched.</span>
                </button>
              ))}
            </div>
          )}
          <div>
            <label htmlFor="resize-format" className={labelClass}>Output format</label>
            <select id="resize-format" value={format} disabled={busy} onChange={e => setFormat(e.target.value as 'same' | ImageOutputFormat)} className={inputClass}>
              <option value="same">Same as original (PNG keeps transparency)</option>
              <option value="jpg">JPG</option>
              <option value="png">PNG</option>
              <option value="webp">WebP</option>
            </select>
          </div>
          <button
            type="button"
            disabled={busy || (mode === 'pixels' && !width && !height)}
            onClick={() => void run(image => {
              const size = mode === 'percent'
                ? percentDimensions(image.width, image.height, percent)
                : mode === 'preset'
                  ? fitDimensions(image.width, image.height, RESIZE_PRESETS[preset].width, RESIZE_PRESETS[preset].height)
                  : explicitDimensions(
                      image.width, image.height,
                      width ? Number(width) : null, height ? Number(height) : null, lock,
                    );
              const outFormat = format === 'same' ? (formatFromName(image.file.name) || 'jpg') : format;
              return processImage(image.file, {
                format: outFormat, quality: 0.92, width: size.width, height: size.height, suffix: '-resized',
              });
            })}
            className={runButtonClass}
          >
            {busy ? <span>Resizing…</span> : <span>Resize {images.length === 1 ? 'image' : `${images.length} images`}</span>}
          </button>
          {mode === 'pixels' && !width && !height && (
            <p className="text-xs text-slate-500">Type a width or a height to enable resizing.</p>
          )}
        </>
      )}
    </ImageToolShell>
  );
};

export const ImageConverterView: React.FC = () => {
  const [format, setFormat] = useState<ImageOutputFormat>('webp');
  const [quality, setQuality] = useState(90);
  const [background, setBackground] = useState('#ffffff');

  return (
    <ImageToolShell
      title="JPG PNG WebP Converter Online Free | ToolsCresta"
      description="Convert JPG to PNG, PNG to JPG, JPG to WebP and more, free in your browser. Batch up to 20 images, quality control, transparency warning. No sign up, no upload."
      canonicalPath="/image-converter"
      badge="JPG ↔ PNG ↔ WebP • Files Stay on Your Device"
      heading="JPG PNG WebP Converter Online Free"
      intro="Convert images between JPG, PNG and WebP in any direction — batch up to 20 at once, with quality control for JPG and WebP. Dimensions stay the same and nothing is uploaded."
      icon={<RefreshCcw className="h-3.5 w-3.5" />}
      dropLabel="Select images to convert"
      howHeading="How to convert an image format"
      howText="Select your images, choose the format you need, and download. WebP is usually the smallest and keeps transparency, which suits websites. PNG is lossless and keeps transparency, which suits logos and screenshots, but photos become large. JPG works everywhere but cannot hold transparency: converting a transparent PNG or WebP to JPG flattens it onto the background color you pick here, so edges never turn black by surprise. Conversion runs in your browser; your images are never uploaded."
      adSlotId="image-converter-page-bottom"
    >
      {(images, run, busy) => {
        const losesTransparency = format === 'jpg' && images.some(image => formatFromName(image.file.name) !== 'jpg');
        return (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" role="radiogroup" aria-label="Convert to format">
              {([
                ['jpg', 'Convert to JPG', 'Small photos, works everywhere. No transparency.'],
                ['png', 'Convert to PNG', 'Lossless, keeps transparency. Larger files.'],
                ['webp', 'Convert to WebP', 'Smallest for the web, keeps transparency.'],
              ] as const).map(([value, title, detail]) => (
                <button key={value} type="button" role="radio" aria-checked={format === value} disabled={busy} onClick={() => setFormat(value)} className={btn(format === value)}>
                  <span className="block text-sm font-bold text-slate-900">{title}</span>
                  <span className="mt-1 block text-xs text-slate-500">{detail}</span>
                </button>
              ))}
            </div>
            {format !== 'png' && (
              <div>
                <label htmlFor="convert-quality" className={labelClass}>{format.toUpperCase()} quality: {quality}%</label>
                <input id="convert-quality" type="range" min={10} max={100} step={1} value={quality} disabled={busy}
                  onChange={e => setQuality(Number(e.target.value))} className="mt-2 w-full" />
              </div>
            )}
            {losesTransparency && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 space-y-3">
                <p>
                  <strong>Transparency warning:</strong> JPG cannot store a transparent background.
                  Transparent areas of your PNG/WebP images will be flattened onto the background color below.
                  Choose PNG or WebP output to keep transparency.
                </p>
                <label className="flex items-center gap-2 font-semibold">
                  Background color
                  <input type="color" value={background} disabled={busy} onChange={e => setBackground(e.target.value)}
                    aria-label="Background color for transparent areas" className="h-8 w-14 cursor-pointer rounded border border-amber-300 bg-white" />
                  <span>{background}</span>
                </label>
              </div>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => void run(image => processImage(image.file, {
                format, quality: quality / 100, width: image.width, height: image.height,
                background, suffix: '',
              }))}
              className={runButtonClass}
            >
              {busy ? <span>Converting…</span> : <span>Convert to {format.toUpperCase()}</span>}
            </button>
            <p className="flex items-center gap-2 text-xs text-slate-500">
              <Images className="h-4 w-4" />
              <span>Dimensions stay exactly as they are — use the Image Resizer if you also need a different size.</span>
            </p>
          </>
        );
      }}
    </ImageToolShell>
  );
};
