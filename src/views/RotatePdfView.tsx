import React, { useRef, useState } from 'react';
import {
  RotateCw,
  UploadCloud,
  Download,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  ShieldCheck,
  X
} from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { AdSlot } from '../components/AdSlot';
import { formatBytes } from '../utils/pdf';
import {
  inspectPdfForRotate,
  rotatePdfFile,
  ROTATE_MAX_PAGES,
  type RotateAngle,
  type RotateResult
} from '../utils/rotatePdf';
import { selectBatchFiles, uniqueOutputNames } from '../utils/batchPdf';
import { createZip } from '../utils/splitPdf';

export const ROTATE_MAX_FILES = 20;
const ROTATE_MAX_FILE_BYTES = 25 * 1024 * 1024;
const ROTATE_MAX_TOTAL_BYTES = 100 * 1024 * 1024;

interface SourceFile {
  name: string;
  size: number;
  pageCount: number;
  rotations: number[];
  bytes: Uint8Array;
}

const ANGLES: { id: RotateAngle; label: string; hint: string }[] = [
  { id: 90, label: '90° clockwise', hint: 'Turn pages a quarter turn to the right.' },
  { id: 180, label: '180° upside down', hint: 'Flip pages that scanned in upside down.' },
  { id: 270, label: '90° counter-clockwise', hint: 'Turn pages a quarter turn to the left (270°).' }
];

const downloadBlob = (data: Uint8Array, name: string, type: string) => {
  const blob = new Blob([data as unknown as BlobPart], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export const RotatePdfView: React.FC = () => {
  const [sources, setSources] = useState<SourceFile[]>([]);
  const [angle, setAngle] = useState<RotateAngle>(90);
  const [scope, setScope] = useState<'all' | 'selected'>('all');
  const [selection, setSelection] = useState('');
  const [isRotating, setIsRotating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [results, setResults] = useState<RotateResult[]>([]);
  const [notices, setNotices] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const single = sources.length === 1 ? sources[0] : null;
  const effectiveScope = single ? scope : 'all';

  const addFiles = async (files: File[]) => {
    setResults([]);
    const candidates: SourceFile[] = [];
    const problems: string[] = [];
    for (const file of files) {
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const info = await inspectPdfForRotate(file.name, bytes);
        candidates.push({
          name: file.name,
          size: file.size,
          pageCount: info.pageCount,
          rotations: info.rotations,
          bytes
        });
      } catch (err: unknown) {
        problems.push(err instanceof Error ? err.message : `${file.name}: could not be read.`);
      }
    }
    const { accepted, skipped } = selectBatchFiles(
      candidates,
      sources,
      ROTATE_MAX_FILES,
      ROTATE_MAX_FILE_BYTES,
      ROTATE_MAX_TOTAL_BYTES
    );
    setSources(accepted);
    if (accepted.length !== 1) setScope('all');
    setNotices([...problems, ...skipped]);
  };

  const handleRotate = async () => {
    if (sources.length === 0) return;
    setIsRotating(true);
    setProgress(0);
    setNotices([]);
    setResults([]);
    const done: RotateResult[] = [];
    const problems: string[] = [];
    for (let index = 0; index < sources.length; index += 1) {
      const source = sources[index];
      setProgressLabel(`Rotating ${index + 1} of ${sources.length}: ${source.name}`);
      try {
        const rotated = await rotatePdfFile(
          source.name,
          source.bytes,
          angle,
          effectiveScope === 'selected' ? selection : '',
          (donePages, totalPages) =>
            setProgress(Math.round(((index + donePages / totalPages) / sources.length) * 100))
        );
        done.push(rotated);
      } catch (err: unknown) {
        problems.push(err instanceof Error ? err.message : `${source.name}: rotation failed.`);
      }
      setProgress(Math.round(((index + 1) / sources.length) * 100));
    }
    const names = uniqueOutputNames(done.map(item => item.name));
    setResults(done.map((item, index) => ({ ...item, name: names[index] })));
    setNotices(problems);
    setIsRotating(false);
    setProgressLabel('');
  };

  const handleReset = () => {
    setSources([]);
    setSelection('');
    setScope('all');
    setResults([]);
    setNotices([]);
    setProgress(0);
  };

  const sideways = single ? single.rotations.filter(rotation => rotation !== 0).length : 0;

  return (
    <>
      <SEOHead
        title="Rotate PDF Online Free – Turn PDF Pages | ToolsCresta"
        description="Rotate PDF online free: turn all pages or selected pages 90, 180 or 270 degrees in your browser, up to 20 PDFs at once. No sign up, no watermark, file never uploaded."
        canonicalPath="/rotate-pdf"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'ToolsCresta Rotate PDF Online Free',
          applicationCategory: 'UtilityApplication',
          operatingSystem: 'Any',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
        }}
      />

      <div className="py-10 pb-28 bg-[#F8FAFC]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 border border-indigo-200/80 mb-3">
              <RotateCw className="h-3.5 w-3.5" />
              <span>Fix Sideways Pages • Batch up to 20 PDFs • Files Stay on Your Device</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Rotate PDF Online Free
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600">
              Turn sideways or upside-down PDF pages the right way up — all pages or only the
              ones you pick, 90, 180 or 270 degrees, for one PDF or a batch of up to 20.
              No sign up, no watermark, and your files are never uploaded.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 sm:p-10 space-y-6">
            <div
              onDrop={e => {
                e.preventDefault();
                if (e.dataTransfer.files.length > 0) void addFiles([...e.dataTransfer.files]);
              }}
              onDragOver={e => e.preventDefault()}
              onClick={() => fileInputRef.current?.click()}
              className="cursor-pointer border-2 border-dashed border-slate-300 rounded-2xl p-10 text-center hover:border-blue-500 hover:bg-blue-50/20 transition group"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                multiple
                className="hidden"
                aria-label="Select PDF files to rotate"
                onChange={e => {
                  if (e.target.files && e.target.files.length > 0) void addFiles([...e.target.files]);
                  e.target.value = '';
                }}
              />
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 group-hover:scale-105 transition">
                <UploadCloud className="h-8 w-8" />
              </div>
              <h2 className="mt-4 text-base font-bold text-slate-900">
                Click to select or drag &amp; drop your PDF files
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Up to {ROTATE_MAX_FILES} PDFs at once, 25 MB each, 100 MB in total and{' '}
                {ROTATE_MAX_PAGES} pages per file. Rotated in your browser — nothing is uploaded.
              </p>
            </div>

            {sources.length > 0 && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900">
                    {single
                      ? `${single.name} — ${single.pageCount} ${single.pageCount === 1 ? 'page' : 'pages'}, ${formatBytes(single.size)}${sideways > 0 ? `, ${sideways} already rotated` : ''}`
                      : `${sources.length} PDFs ready — ${sources.reduce((sum, s) => sum + s.pageCount, 0)} pages, ${formatBytes(sources.reduce((sum, s) => sum + s.size, 0))} in total`}
                  </h2>
                  <button
                    type="button"
                    onClick={handleReset}
                    disabled={isRotating}
                    className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 font-medium"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Start over</span>
                  </button>
                </div>

                {!single && (
                  <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                    {sources.map((source, index) => (
                      <li key={`${source.name}-${index}`} className="flex items-center gap-3 px-4 py-2.5">
                        <span className="min-w-0 flex-1 truncate text-sm text-slate-800">{source.name}</span>
                        <span className="text-xs text-slate-500">
                          {source.pageCount} pages · {formatBytes(source.size)}
                        </span>
                        <button
                          type="button"
                          aria-label={`Remove ${source.name}`}
                          disabled={isRotating}
                          onClick={() => {
                            setSources(sources.filter((_, i) => i !== index));
                            setResults([]);
                          }}
                          className="text-slate-400 hover:text-slate-700"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" role="radiogroup" aria-label="Rotation angle">
                  {ANGLES.map(option => (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={angle === option.id}
                      disabled={isRotating}
                      onClick={() => { setAngle(option.id); setResults([]); setNotices([]); }}
                      className={`text-left rounded-xl border p-4 transition ${
                        angle === option.id
                          ? 'border-blue-600 bg-blue-50/60'
                          : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                      }`}
                    >
                      <span className="block text-sm font-bold text-slate-900">{option.label}</span>
                      <span className="mt-1 block text-xs text-slate-500 leading-relaxed">{option.hint}</span>
                    </button>
                  ))}
                </div>

                {single ? (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Rotation scope">
                      <button
                        type="button"
                        role="radio"
                        aria-checked={scope === 'all'}
                        disabled={isRotating}
                        onClick={() => { setScope('all'); setResults([]); }}
                        className={`text-left rounded-xl border p-4 transition ${
                          scope === 'all' ? 'border-blue-600 bg-blue-50/60' : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                        }`}
                      >
                        <span className="block text-sm font-bold text-slate-900">All pages</span>
                        <span className="mt-1 block text-xs text-slate-500">Rotate every one of the {single.pageCount} pages.</span>
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={scope === 'selected'}
                        disabled={isRotating}
                        onClick={() => { setScope('selected'); setResults([]); }}
                        className={`text-left rounded-xl border p-4 transition ${
                          scope === 'selected' ? 'border-blue-600 bg-blue-50/60' : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                        }`}
                      >
                        <span className="block text-sm font-bold text-slate-900">Selected pages only</span>
                        <span className="mt-1 block text-xs text-slate-500">Type pages like 1-3, 5 — the rest stay as they are.</span>
                      </button>
                    </div>

                    {scope === 'selected' && (
                      <div>
                        <label htmlFor="rotate-selection" className="block text-sm font-bold text-slate-900">
                          Pages to rotate
                        </label>
                        <input
                          id="rotate-selection"
                          type="text"
                          value={selection}
                          disabled={isRotating}
                          onChange={e => { setSelection(e.target.value); setResults([]); }}
                          placeholder="Example: 1-3, 5"
                          className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                        />
                        <p className="mt-1 text-xs text-slate-500">
                          This PDF has {single.pageCount} {single.pageCount === 1 ? 'page' : 'pages'}.
                          Pages and ranges separated by commas will be rotated; the rest stay unchanged.
                        </p>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-slate-500">
                    Batch mode turns every page of every PDF by the same angle. To rotate only
                    selected pages, add one PDF at a time.
                  </p>
                )}

                <p className="flex items-center gap-2 text-xs text-slate-700 font-medium">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <span>On-device browser rotation — your PDFs never leave this device, and text stays selectable.</span>
                </p>

                <button
                  type="button"
                  onClick={() => void handleRotate()}
                  disabled={isRotating}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 px-6 font-semibold text-white shadow-md shadow-blue-500/20 hover:bg-blue-700 disabled:opacity-50 transition"
                >
                  {isRotating ? (
                    <>
                      <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>{progressLabel || 'Rotating'} ({progress}%)...</span>
                    </>
                  ) : (
                    <span>
                      Rotate {sources.length === 1 ? 'PDF' : `${sources.length} PDFs`} {angle}°
                    </span>
                  )}
                </button>
                {isRotating && (
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden" role="progressbar"
                    aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Rotate progress">
                    <div className="h-full bg-blue-600 transition-all" style={{ width: `${progress}%` }} />
                  </div>
                )}
              </div>
            )}

            {notices.length > 0 && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Rotate Notice</p>
                  {notices.map((notice, index) => (
                    <p key={index} className="mt-0.5">{notice}</p>
                  ))}
                </div>
              </div>
            )}

            {results.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 sm:p-8 space-y-5">
                <div className="flex items-center gap-2 text-emerald-700 text-sm font-bold">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <span>
                    {results.length === 1
                      ? `Rotated PDF ready — ${results[0].rotatedPages} of ${results[0].pageCount} pages turned ${results[0].angle}°, ${formatBytes(results[0].data.byteLength)}`
                      : `${results.length} rotated PDFs ready — every page turned ${angle}°`}
                  </span>
                </div>
                {results.length > 1 && (
                  <ul className="space-y-2">
                    {results.map(item => (
                      <li key={item.name} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5">
                        <span className="min-w-0 flex-1 truncate text-sm text-slate-800">{item.name}</span>
                        <span className="text-xs text-slate-500">
                          {item.rotatedPages} pages · {formatBytes(item.data.byteLength)}
                        </span>
                        <button
                          type="button"
                          onClick={() => downloadBlob(item.data, item.name, 'application/pdf')}
                          className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Download</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      results.length === 1
                        ? downloadBlob(results[0].data, results[0].name, 'application/pdf')
                        : downloadBlob(
                            createZip(results.map(item => ({ name: item.name, data: item.data }))),
                            'toolscresta-rotated-pdfs.zip',
                            'application/zip'
                          )
                    }
                    className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 px-6 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 transition"
                  >
                    <Download className="h-4 w-4" />
                    <span>{results.length === 1 ? 'Download Rotated PDF' : 'Download All as ZIP'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
                  >
                    Rotate More PDFs
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="mt-12">
            <AdSlot slotId="rotate-pdf-page-bottom" format="horizontal" />
          </div>

          <div className="mt-16 bg-white rounded-2xl border border-slate-200/90 p-8 sm:p-12 space-y-8">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">How to Rotate PDF Pages</h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Select your PDFs, choose 90, 180 or 270 degrees, pick all pages or — with one
                PDF — only the sideways ones, and download the fixed files. Only each
                page&apos;s rotation changes — text stays selectable and images keep their
                quality, and nothing is uploaded to a server. Password-protected PDFs must be
                unlocked first; the tool never asks for your password.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-100">
              <div>
                <h3 className="font-semibold text-slate-900 text-sm">Fix Scanned Pages</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Phone scans often land sideways or upside down. Turn them 90 or 180 degrees so
                  the document reads properly everywhere, not just in your viewer.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 text-sm">Private by Design</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Rotation runs in your browser on your own device. Contracts, statements and ID
                  scans never leave it, and downloads carry no watermark.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 text-sm">Honest Limits</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Up to {ROTATE_MAX_FILES} PDFs in one batch, 25 MB each, 100 MB in total and{' '}
                  {ROTATE_MAX_PAGES} pages per file. A damaged or password-protected file is
                  named with the reason instead of failing silently, and every page rotation is
                  verified before download.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
