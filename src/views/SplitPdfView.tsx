import React, { useRef, useState } from 'react';
import {
  Scissors,
  UploadCloud,
  Download,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  ShieldCheck
} from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { AdSlot } from '../components/AdSlot';
import { formatBytes } from '../utils/pdf';
import {
  inspectPdfForSplit,
  splitPdfFile,
  SPLIT_MAX_PAGES,
  type SplitMode,
  type SplitResult
} from '../utils/splitPdf';

interface SourceFile {
  name: string;
  size: number;
  pageCount: number;
  bytes: Uint8Array;
}

const MODES: { id: SplitMode; label: string; hint: string }[] = [
  { id: 'extract', label: 'Extract pages', hint: 'Pick pages like 1-3, 5 and download them as one PDF.' },
  { id: 'every-page', label: 'Every page separate', hint: 'One PDF per page, packed into a ZIP download.' },
  { id: 'ranges', label: 'Split by ranges', hint: 'One PDF per range, for example 1-3; 4-6; 7-10, in a ZIP.' }
];

export const SplitPdfView: React.FC = () => {
  const [source, setSource] = useState<SourceFile | null>(null);
  const [mode, setMode] = useState<SplitMode>('extract');
  const [selection, setSelection] = useState('');
  const [isSplitting, setIsSplitting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<SplitResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const addFile = async (file: File) => {
    setErrorMessage(null);
    setResult(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const info = await inspectPdfForSplit(file.name, bytes);
      setSource({ name: file.name, size: file.size, pageCount: info.pageCount, bytes });
    } catch (err: unknown) {
      setSource(null);
      setErrorMessage(err instanceof Error ? err.message : `${file.name}: could not be read.`);
    }
  };

  const handleSplit = async () => {
    if (!source) return;
    setIsSplitting(true);
    setProgress(0);
    setErrorMessage(null);
    setResult(null);
    try {
      const split = await splitPdfFile(
        source.name,
        source.bytes,
        mode,
        selection,
        (done, total) => setProgress(Math.round((done / total) * 100))
      );
      setResult(split);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'An error occurred while splitting.');
    } finally {
      setIsSplitting(false);
    }
  };

  const download = (data: Uint8Array, fileName: string, type: string) => {
    const blob = new Blob([data as unknown as BlobPart], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownload = () => {
    if (!result) return;
    if (result.zipData) {
      download(result.zipData, 'toolscresta-split.zip', 'application/zip');
    } else {
      download(result.files[0].data, result.files[0].name, 'application/pdf');
    }
  };

  const handleReset = () => {
    setSource(null);
    setSelection('');
    setResult(null);
    setErrorMessage(null);
    setProgress(0);
  };

  return (
    <>
      <SEOHead
        title="Split PDF Online Free – Extract PDF Pages | ToolsCresta"
        description="Split PDF online free: extract pages or split by page ranges in your browser into separate PDFs. No sign up, no watermark, file never uploaded."
        canonicalPath="/split-pdf"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'ToolsCresta Split PDF Online Free',
          applicationCategory: 'UtilityApplication',
          operatingSystem: 'Any',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
        }}
      />

      <div className="py-10 pb-28 bg-[#F8FAFC]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 border border-indigo-200/80 mb-3">
              <Scissors className="h-3.5 w-3.5" />
              <span>Extract Pages • Files Stay on Your Device</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Split PDF Online Free
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600">
              Extract the pages you need, split every page into its own PDF, or cut a document
              into ranges — no sign up, no watermark, and your file is never uploaded.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 sm:p-10 space-y-6">
            <div
              onDrop={e => { e.preventDefault(); const file = e.dataTransfer.files[0]; if (file) addFile(file); }}
              onDragOver={e => e.preventDefault()}
              onClick={() => fileInputRef.current?.click()}
              className="cursor-pointer border-2 border-dashed border-slate-300 rounded-2xl p-10 text-center hover:border-blue-500 hover:bg-blue-50/20 transition group"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                aria-label="Select a PDF file to split"
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (file) addFile(file);
                  e.target.value = '';
                }}
              />
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 group-hover:scale-105 transition">
                <UploadCloud className="h-8 w-8" />
              </div>
              <h2 className="mt-4 text-base font-bold text-slate-900">
                Click to select or drag &amp; drop your PDF file
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                One PDF up to 25 MB and {SPLIT_MAX_PAGES} pages. Split in your browser — nothing is uploaded.
              </p>
            </div>

            {source && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900">
                    {source.name} — {source.pageCount} {source.pageCount === 1 ? 'page' : 'pages'}, {formatBytes(source.size)}
                  </h2>
                  <button
                    type="button"
                    onClick={handleReset}
                    disabled={isSplitting}
                    className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 font-medium"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Start over</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" role="radiogroup" aria-label="Split mode">
                  {MODES.map(option => (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={mode === option.id}
                      disabled={isSplitting}
                      onClick={() => { setMode(option.id); setResult(null); setErrorMessage(null); }}
                      className={`text-left rounded-xl border p-4 transition ${
                        mode === option.id
                          ? 'border-blue-600 bg-blue-50/60'
                          : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                      }`}
                    >
                      <span className="block text-sm font-bold text-slate-900">{option.label}</span>
                      <span className="mt-1 block text-xs text-slate-500 leading-relaxed">{option.hint}</span>
                    </button>
                  ))}
                </div>

                {mode !== 'every-page' && (
                  <div>
                    <label htmlFor="split-selection" className="block text-sm font-bold text-slate-900">
                      {mode === 'extract' ? 'Pages to extract' : 'Ranges, one file per range'}
                    </label>
                    <input
                      id="split-selection"
                      type="text"
                      value={selection}
                      disabled={isSplitting}
                      onChange={e => { setSelection(e.target.value); setResult(null); }}
                      placeholder={mode === 'extract' ? 'Example: 1-3, 5' : 'Example: 1-3; 4-6; 7-10'}
                      className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                    />
                    <p className="mt-1 text-xs text-slate-500">
                      This PDF has {source.pageCount} {source.pageCount === 1 ? 'page' : 'pages'}.
                      {mode === 'extract'
                        ? ' Pages and ranges separated by commas become one PDF.'
                        : ' Ranges separated by semicolons become separate PDFs in a ZIP.'}
                    </p>
                  </div>
                )}

                <p className="flex items-center gap-2 text-xs text-slate-700 font-medium">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <span>On-device browser splitting — your PDF never leaves this device, and text stays selectable.</span>
                </p>

                <button
                  type="button"
                  onClick={handleSplit}
                  disabled={isSplitting}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 px-6 font-semibold text-white shadow-md shadow-blue-500/20 hover:bg-blue-700 disabled:opacity-50 transition"
                >
                  {isSplitting ? (
                    <>
                      <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Splitting PDF ({progress}%)...</span>
                    </>
                  ) : (
                    <span>
                      {mode === 'extract' && 'Extract Selected Pages'}
                      {mode === 'every-page' && `Split Into ${source.pageCount} Separate PDFs`}
                      {mode === 'ranges' && 'Split by Ranges'}
                    </span>
                  )}
                </button>
                {isSplitting && (
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden" role="progressbar"
                    aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Split progress">
                    <div className="h-full bg-blue-600 transition-all" style={{ width: `${progress}%` }} />
                  </div>
                )}
              </div>
            )}

            {errorMessage && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Split Notice</p>
                  <p className="mt-0.5">{errorMessage}</p>
                </div>
              </div>
            )}

            {result && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 sm:p-8 space-y-5">
                <div className="flex items-center gap-2 text-emerald-700 text-sm font-bold">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <span>
                    Split PDF ready — {result.files.length} {result.files.length === 1 ? 'file' : 'files'}, {result.totalPages} pages
                    {result.zipData ? `, ZIP ${formatBytes(result.zipData.byteLength)}` : `, ${formatBytes(result.files[0].data.byteLength)}`}
                  </span>
                </div>
                <ul className="space-y-1 text-xs text-slate-600">
                  {result.files.slice(0, 10).map(file => (
                    <li key={file.name}>{file.name} — {file.pageCount} {file.pageCount === 1 ? 'page' : 'pages'}</li>
                  ))}
                  {result.files.length > 10 && <li>…and {result.files.length - 10} more files in the ZIP.</li>}
                </ul>
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 px-6 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 transition"
                  >
                    <Download className="h-4 w-4" />
                    <span>{result.zipData ? 'Download ZIP of Split PDFs' : 'Download Extracted PDF'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
                  >
                    Split Another PDF
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="mt-12">
            <AdSlot slotId="split-pdf-page-bottom" format="horizontal" />
          </div>

          <div className="mt-16 bg-white rounded-2xl border border-slate-200/90 p-8 sm:p-12 space-y-8">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">How to Split a PDF or Extract Pages</h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Select your PDF, choose extract pages, every page separate, or split by ranges,
                and download the result. Pages are copied exactly as they are — text stays
                selectable, images and page sizes are kept, and nothing is uploaded to a server.
                Password-protected PDFs must be unlocked first; the tool never asks for your password.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-100">
              <div>
                <h3 className="font-semibold text-slate-900 text-sm">Three Ways to Split</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Extract pages like 1-3, 5 into one PDF, split every page into its own file, or
                  cut the document into ranges — multiple files arrive in one ZIP.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 text-sm">Private by Design</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Splitting runs in your browser on your own device. Contracts, statements and ID
                  scans never leave it, and downloads carry no watermark.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 text-sm">Honest Limits</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  One PDF at a time, up to 25 MB and {SPLIT_MAX_PAGES} pages. A damaged or
                  password-protected file is named with the reason instead of failing silently,
                  and every output file is verified page by page before download.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
