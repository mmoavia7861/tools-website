import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle, CheckCircle2, Download, FileImage, Images, RefreshCcw,
  RotateCcw, ShieldCheck, UploadCloud, X,
} from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { AdSlot } from '../components/AdSlot';
import { formatBytes } from '../utils/pdf';
import { createZip } from '../utils/splitPdf';
import type { ImageJobResult } from '../utils/imageTools';
import {
  HEIC_MAX_FILES, convertHeic, uniqueOutputNames, validateHeicFile,
  type HeicOutputFormat,
} from '../utils/heicToJpg';
import { ToolUnavailable } from '../components/ToolUnavailable';
import { TOOL_HEIC_ENABLED } from '../data/toolFlags';

interface Result extends ImageJobResult {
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

export const HeicToJpgView: React.FC = () => {
  const [files, setFiles] = useState<File[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [quality, setQuality] = useState(90);
  const [format, setFormat] = useState<HeicOutputFormat>('jpg');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const resultsRef = useRef<Result[]>([]);
  resultsRef.current = results;

  useEffect(() => () => {
    resultsRef.current.forEach(result => URL.revokeObjectURL(result.previewUrl));
  }, []);

  const clearResults = () => {
    setResults(prev => {
      prev.forEach(result => URL.revokeObjectURL(result.previewUrl));
      return [];
    });
  };

  const addFiles = async (incoming: FileList | File[]) => {
    const all = [...incoming];
    const problems: string[] = [];
    if (all.length > HEIC_MAX_FILES) {
      problems.push(`Only the first ${HEIC_MAX_FILES} photos were added (batch limit).`);
    }
    const accepted: File[] = [];
    for (const file of all.slice(0, HEIC_MAX_FILES)) {
      const header = new Uint8Array(await file.slice(0, 64).arrayBuffer());
      const problem = validateHeicFile(file, header);
      if (problem) problems.push(problem);
      else accepted.push(file);
    }
    setFiles(prev => [...prev, ...accepted].slice(0, HEIC_MAX_FILES));
    setErrors(problems);
    clearResults();
  };

  const remove = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
    clearResults();
  };

  const reset = () => {
    setFiles([]);
    setErrors([]);
    setDone(0);
    clearResults();
  };

  const convert = async () => {
    if (!files.length || busy) return;
    setBusy(true);
    setDone(0);
    setErrors([]);
    clearResults();
    const output: Result[] = [];
    const problems: string[] = [];
    // Sequential: decoding 20 phone photos at once would exhaust memory.
    for (const file of files) {
      try {
        const result = await convertHeic(file, format, quality / 100);
        output.push({ ...result, previewUrl: URL.createObjectURL(result.blob) });
      } catch (e) {
        problems.push(e instanceof Error ? e.message : `${file.name}: conversion failed.`);
      }
      setDone(output.length + problems.length);
    }
    const names = uniqueOutputNames(output.map(result => result.name));
    setResults(output.map((result, i) => ({ ...result, name: names[i] })));
    setErrors(problems);
    setBusy(false);
  };

  const downloadZip = async () => {
    const entries = await Promise.all(results.map(async result => ({
      name: result.name,
      data: new Uint8Array(await result.blob.arrayBuffer()),
    })));
    saveBlob(
      new Blob([createZip(entries) as unknown as BlobPart], { type: 'application/zip' }),
      'toolscresta-heic-converted.zip',
    );
  };

  if (!TOOL_HEIC_ENABLED) return <ToolUnavailable name="HEIC to JPG Converter" />;

  return (
    <>
      <SEOHead
        title="HEIC to JPG Converter Online Free — No Upload | ToolsCresta"
        description="Convert iPhone HEIC photos to JPG or PNG free in your browser. No upload, no sign-up, batch conversion with preview, 50 MB per photo."
        canonicalPath="/heic-to-jpg"
        jsonLd={{ '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'ToolsCresta HEIC to JPG Converter Online Free', applicationCategory: 'MultimediaApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } }}
      />
      <div className="py-10 pb-28 bg-[#F8FAFC]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 border border-blue-200/80 mb-3">
              <RefreshCcw className="h-3.5 w-3.5" /><span>iPhone Photos to JPG • Files Stay on Your Device</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">HEIC to JPG Converter Online Free</h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600">
              Convert iPhone HEIC and HEIF photos to JPG or PNG that opens everywhere — Windows, Android,
              email and upload forms. Batch up to {HEIC_MAX_FILES} photos, 50 MB per photo, at the same
              dimensions, with before/after sizes and a ZIP download. Nothing is uploaded.
            </p>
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
                accept="image/heic,image/heif,.heic,.heif,.hif"
                multiple
                className="hidden"
                aria-label="Select HEIC photos to convert"
                onChange={e => { if (e.target.files?.length) void addFiles(e.target.files); e.target.value = ''; }}
              />
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 group-hover:scale-105 transition">
                <UploadCloud className="h-8 w-8" />
              </div>
              <h2 className="mt-4 text-base font-bold text-slate-900">Click to select or drag &amp; drop your HEIC photos</h2>
              <p className="mt-1 text-xs text-slate-500">
                HEIC or HEIF, up to {HEIC_MAX_FILES} photos, 50 MB each. Converted in your browser — nothing is uploaded.
                The first conversion downloads the free decoder from this site, so it can take a few seconds.
              </p>
            </div>

            {files.length > 0 && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900">
                    {files.length} {files.length === 1 ? 'photo' : 'photos'} selected
                  </h2>
                  <button type="button" onClick={reset} disabled={busy} className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 font-medium">
                    <RotateCcw className="h-3.5 w-3.5" /><span>Start over</span>
                  </button>
                </div>
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {files.map((file, index) => (
                    <li key={`${file.name}-${index}`} className="relative rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <FileImage className="h-10 w-10 text-blue-600" />
                      <p className="mt-2 truncate text-[11px] font-semibold text-slate-700">{file.name}</p>
                      <p className="text-[11px] text-slate-500">{formatBytes(file.size)} · HEIC</p>
                      <button
                        type="button"
                        aria-label={`Remove ${file.name}`}
                        onClick={() => remove(index)}
                        disabled={busy}
                        className="absolute right-1.5 top-1.5 rounded-full bg-white/90 p-1 text-slate-500 shadow hover:text-red-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>

                <div>
                  <p className="text-sm font-bold text-slate-900">Output format</p>
                  <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Output format">
                    {(['jpg', 'png'] as HeicOutputFormat[]).map(option => (
                      <button key={option} type="button" disabled={busy} aria-pressed={format === option}
                        onClick={() => { setFormat(option); clearResults(); }}
                        className={`min-h-11 rounded-lg px-4 py-2 text-xs font-semibold ${format === option ? 'bg-blue-600 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:border-blue-500'}`}>
                        {option.toUpperCase()}{option === 'png' ? ' — lossless, larger file' : ' — smaller, opens everywhere'}
                      </button>
                    ))}
                  </div>
                </div>
                {format === 'jpg' && (
                <div>
                  <label htmlFor="heic-quality" className="block text-sm font-bold text-slate-900">
                    JPG quality: {quality}%
                  </label>
                  <input
                    id="heic-quality"
                    type="range"
                    min={10}
                    max={100}
                    step={1}
                    value={quality}
                    disabled={busy}
                    onChange={e => setQuality(Number(e.target.value))}
                    className="mt-2 w-full"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    90% keeps phone photos looking sharp. Lower quality means a smaller JPG;
                    below about 60% photos start to look soft. A JPG can be larger than the HEIC
                    original — HEIC compresses harder than JPG.
                  </p>
                </div>
                )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void convert()}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 px-6 font-semibold text-white shadow-md shadow-blue-500/20 hover:bg-blue-700 disabled:opacity-50 transition"
                >
                  {busy
                    ? <span>Converting… {done} of {files.length}</span>
                    : <span>Convert {files.length === 1 ? 'photo' : `${files.length} photos`} to {format.toUpperCase()}</span>}
                </button>

                <p className="flex items-center gap-2 text-xs text-slate-700 font-medium">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <span>On-device conversion — your photos never leave this device, downloads carry no watermark, and location/EXIF data is not copied into the JPG.</span>
                </p>
                {busy && (
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={files.length} aria-label="Conversion progress">
                    <div className="h-full bg-blue-600 transition-all" style={{ width: `${files.length ? (done / files.length) * 100 : 0}%` }} />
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
                  <span>{results.length} {results.length === 1 ? format.toUpperCase() : format.toUpperCase() + 's'} ready</span>
                </div>
                <ul className="space-y-2 text-xs text-slate-700">
                  {results.map((result, i) => (
                    <li key={`${result.name}-${i}`} className="flex flex-wrap items-center gap-3 rounded-xl bg-white border border-slate-200 px-4 py-3">
                      <img src={result.previewUrl} alt={result.name} className="h-14 w-14 rounded-lg object-cover bg-slate-100" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-slate-900">{result.name}</span>
                        <span className="text-slate-500">
                          {result.width}×{result.height} · before {formatBytes(result.originalSize)} HEIC → after {formatBytes(result.blob.size)} {format.toUpperCase()}
                          {result.blob.size > result.originalSize ? ` (${format.toUpperCase()} is larger — HEIC compresses harder)` : ''}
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
                  ))}
                </ul>
                {results.length > 1 && (
                  <button
                    type="button"
                    onClick={() => void downloadZip()}
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 px-6 text-sm font-semibold text-white hover:bg-emerald-700 transition"
                  >
                    <Download className="h-4 w-4" /><span>Download all {results.length} {format.toUpperCase()}s (ZIP)</span>
                  </button>
                )}
                <p className="flex items-center gap-2 text-xs text-slate-500">
                  <Images className="h-4 w-4" />
                  <span>Dimensions stay exactly as they are. Need a smaller file or a different size? Use the Image Compressor or Image Resizer next.</span>
                </p>
              </div>
            )}
          </div>

          <div className="mt-12"><AdSlot slotId="heic-to-jpg-page-bottom" format="horizontal" /></div>

          <div className="mt-16 bg-white rounded-2xl border border-slate-200/90 p-8 sm:p-12">
            <h2 className="text-2xl font-bold text-slate-900">How to convert HEIC to JPG</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Select your HEIC or HEIF photos — up to {HEIC_MAX_FILES} at once, 50 MB per photo —
              choose JPG or PNG, set the JPG quality, and press Convert. Each photo is decoded and
              re-encoded in your browser at the same pixel dimensions, so nothing is uploaded and
              there is no sign up or watermark. The result list shows the before and after size of
              every photo; download them one by one or all together in a ZIP. Honest limits: only
              the main still photo is converted, so a Live Photo's video part is not included; EXIF
              and location data are not copied into the output; PNG is lossless so files are much
              larger; and a JPG can be larger than the HEIC original because HEIC compresses harder.
              To stop an iPhone saving HEIC, open Settings → Camera → Formats and choose Most Compatible.
            </p>
          </div>
        </div>
      </div>
    </>
  );
};
