import React, { useRef, useState } from 'react';
import {
  Files,
  UploadCloud,
  Download,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  GripVertical,
  Trash2,
  ArrowUp,
  ArrowDown,
  ShieldCheck
} from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { AdSlot } from '../components/AdSlot';
import { formatBytes } from '../utils/pdf';
import {
  inspectPdfForMerge,
  mergePdfFiles,
  MERGE_MAX_FILES,
  MERGE_MAX_TOTAL_BYTES,
  type MergeResult
} from '../utils/mergePdf';

interface MergeItem {
  id: number;
  name: string;
  size: number;
  pageCount: number;
  bytes: Uint8Array;
}

let nextId = 1;

export const MergePdfView: React.FC = () => {
  const [items, setItems] = useState<MergeItem[]>([]);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [isMerging, setIsMerging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<MergeResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [dragId, setDragId] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const totalBytes = items.reduce((sum, item) => sum + item.size, 0);
  const totalPages = items.reduce((sum, item) => sum + item.pageCount, 0);

  const addFiles = async (fileList: File[]) => {
    setErrorMessage(null);
    setResult(null);
    const accepted: MergeItem[] = [];
    const rejected: string[] = [];
    for (const file of fileList) {
      if (items.length + accepted.length >= MERGE_MAX_FILES) {
        rejected.push(`${file.name}: only ${MERGE_MAX_FILES} files can be merged at a time.`);
        continue;
      }
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const info = await inspectPdfForMerge(file.name, bytes);
        accepted.push({ id: nextId++, name: file.name, size: file.size, pageCount: info.pageCount, bytes });
      } catch (err: unknown) {
        rejected.push(err instanceof Error ? err.message : `${file.name}: could not be read.`);
      }
    }
    if (accepted.length) setItems(prev => [...prev, ...accepted]);
    setSkipped(rejected);
  };

  const move = (id: number, direction: -1 | 1) => {
    setResult(null);
    setItems(prev => {
      const index = prev.findIndex(item => item.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const dropOn = (targetId: number) => {
    if (dragId === null || dragId === targetId) return;
    setResult(null);
    setItems(prev => {
      const from = prev.findIndex(item => item.id === dragId);
      const to = prev.findIndex(item => item.id === targetId);
      if (from < 0 || to < 0) return prev;
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
    setDragId(null);
  };

  const handleMerge = async () => {
    if (items.length < 2) return;
    setIsMerging(true);
    setProgress(0);
    setErrorMessage(null);
    setResult(null);
    try {
      const merged = await mergePdfFiles(
        items.map(item => ({ name: item.name, bytes: item.bytes })),
        (done, total) => setProgress(Math.round((done / total) * 100))
      );
      setResult(merged);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'An error occurred while merging.');
    } finally {
      setIsMerging(false);
    }
  };

  const handleDownload = () => {
    if (!result) return;
    const blob = new Blob([result.outputData as unknown as BlobPart], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'toolscresta-merged.pdf';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    setItems([]);
    setSkipped([]);
    setResult(null);
    setErrorMessage(null);
    setProgress(0);
  };

  return (
    <>
      <SEOHead
        title="Merge PDF Online Free – Combine PDF Files | ToolsCresta"
        description="Merge PDF online free: combine PDF files into one document in your browser, in the order you choose. No sign up, no watermark, files never uploaded."
        canonicalPath="/merge-pdf"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'ToolsCresta Merge PDF Online Free',
          applicationCategory: 'UtilityApplication',
          operatingSystem: 'Any',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
        }}
      />

      <div className="py-10 pb-28 bg-[#F8FAFC]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 border border-indigo-200/80 mb-3">
              <Files className="h-3.5 w-3.5" />
              <span>Combine PDFs • Files Stay on Your Device</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Merge PDF Online Free
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600">
              Combine several PDF files into one document, in the order you choose — no sign up,
              no watermark, and your files are never uploaded.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 sm:p-10 space-y-6">
            <div
              onDrop={e => { e.preventDefault(); addFiles([...e.dataTransfer.files]); }}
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
                aria-label="Select PDF files to merge"
                onChange={e => {
                  if (e.target.files?.length) addFiles([...e.target.files]);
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
                Up to {MERGE_MAX_FILES} PDFs, 25 MB each, 100 MB in total. Merged in your browser — nothing is uploaded.
              </p>
            </div>

            {skipped.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800 space-y-1">
                <p className="font-semibold">Some files were skipped:</p>
                {skipped.map((message, i) => <p key={i}>{message}</p>)}
              </div>
            )}

            {items.length > 0 && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900">
                    Files to merge ({items.length}) — {totalPages} pages, {formatBytes(totalBytes)}
                  </h2>
                  <button
                    type="button"
                    onClick={handleReset}
                    disabled={isMerging}
                    className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 font-medium"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Start over</span>
                  </button>
                </div>
                <p className="text-xs text-slate-500">
                  Drag a file to reorder it, or use the up and down buttons. Pages are merged in this order.
                </p>
                <ul className="space-y-2">
                  {items.map((item, index) => (
                    <li
                      key={item.id}
                      draggable={!isMerging}
                      onDragStart={() => setDragId(item.id)}
                      onDragOver={e => e.preventDefault()}
                      onDrop={e => { e.preventDefault(); dropOn(item.id); }}
                      className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200"
                    >
                      <GripVertical className="h-4 w-4 text-slate-400 shrink-0 cursor-grab" aria-hidden="true" />
                      <span className="text-xs font-bold text-slate-400 w-5 shrink-0">{index + 1}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900 truncate">{item.name}</p>
                        <p className="text-xs text-slate-500">
                          {item.pageCount} {item.pageCount === 1 ? 'page' : 'pages'} • {formatBytes(item.size)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button type="button" aria-label={`Move ${item.name} up`} disabled={isMerging || index === 0}
                          onClick={() => move(item.id, -1)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 disabled:opacity-30">
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button type="button" aria-label={`Move ${item.name} down`} disabled={isMerging || index === items.length - 1}
                          onClick={() => move(item.id, 1)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 disabled:opacity-30">
                          <ArrowDown className="h-4 w-4" />
                        </button>
                        <button type="button" aria-label={`Remove ${item.name}`} disabled={isMerging}
                          onClick={() => { setResult(null); setItems(prev => prev.filter(other => other.id !== item.id)); }}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-red-100 hover:text-red-600 disabled:opacity-30">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>

                {totalBytes > MERGE_MAX_TOTAL_BYTES && (
                  <p className="text-xs text-red-700">
                    These files are larger than 100 MB in total. Remove a file, or compress them first.
                  </p>
                )}

                <p className="flex items-center gap-2 text-xs text-slate-700 font-medium">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <span>On-device browser merging — your PDFs never leave this device, and text stays selectable.</span>
                </p>

                <button
                  type="button"
                  onClick={handleMerge}
                  disabled={isMerging || items.length < 2 || totalBytes > MERGE_MAX_TOTAL_BYTES}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 px-6 font-semibold text-white shadow-md shadow-blue-500/20 hover:bg-blue-700 disabled:opacity-50 transition"
                >
                  {isMerging ? (
                    <>
                      <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Merging PDFs ({progress}%)...</span>
                    </>
                  ) : (
                    <span>{items.length < 2 ? 'Add at least two PDFs to merge' : `Merge ${items.length} PDFs into one`}</span>
                  )}
                </button>
                {isMerging && (
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden" role="progressbar"
                    aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Merge progress">
                    <div className="h-full bg-blue-600 transition-all" style={{ width: `${progress}%` }} />
                  </div>
                )}
              </div>
            )}

            {errorMessage && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Merge Notice</p>
                  <p className="mt-0.5">{errorMessage}</p>
                </div>
              </div>
            )}

            {result && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 sm:p-8 space-y-5">
                <div className="flex items-center gap-2 text-emerald-700 text-sm font-bold">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <span>Merged PDF ready — {result.fileCount} files, {result.pageCount} pages, {formatBytes(result.outputData.byteLength)}</span>
                </div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 px-6 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 transition"
                  >
                    <Download className="h-4 w-4" />
                    <span>Download Merged PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
                  >
                    Merge More PDFs
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="mt-12">
            <AdSlot slotId="merge-pdf-page-bottom" format="horizontal" />
          </div>

          <div className="mt-16 bg-white rounded-2xl border border-slate-200/90 p-8 sm:p-12 space-y-8">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">How to Combine PDF Files Into One</h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Add your PDFs, drag them into the order you want, and download one combined document.
                Pages are copied exactly as they are — text stays selectable, images and page sizes are
                kept, and nothing is uploaded to a server. Password-protected PDFs must be unlocked
                first; the tool never asks for your password.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-100">
              <div>
                <h3 className="font-semibold text-slate-900 text-sm">Order You Control</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Every file shows its real page count and size before you merge. Drag to reorder, or use
                  the up and down buttons, and remove any file you added by mistake.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 text-sm">Private by Design</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Merging runs in your browser on your own device. Contracts, statements and ID scans
                  never leave it, and the download carries no watermark.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 text-sm">Honest Limits</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Up to 20 PDFs at a time, 25 MB each and 100 MB in total. A damaged or
                  password-protected file is named with the reason instead of failing silently.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
