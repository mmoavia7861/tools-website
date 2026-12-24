import React, { useRef, useState } from 'react';
import {
  LayoutGrid,
  UploadCloud,
  Download,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  Trash2,
  ArrowUp,
  ArrowDown,
  GripVertical,
  FileText
} from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { AdSlot } from '../components/AdSlot';
import { formatBytes } from '../utils/pdf';
import {
  inspectPdfForOrganize,
  organizePdfFile,
  renderOrganizeThumbnails,
  ORGANIZE_MAX_PAGES,
  type OrganizeResult
} from '../utils/organizePdf';

interface PageItem {
  /** Original page number, 1-based. */
  sourcePage: number;
  rotateBy: number;
  thumbnail: string;
}

interface SourceFile {
  name: string;
  size: number;
  pageCount: number;
  bytes: Uint8Array;
}

export const OrganizePdfView: React.FC = () => {
  const [source, setSource] = useState<SourceFile | null>(null);
  const [pages, setPages] = useState<PageItem[]>([]);
  const [deleted, setDeleted] = useState<PageItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadProgress, setLoadProgress] = useState(0);
  const [isOrganizing, setIsOrganizing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<OrganizeResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const addFile = async (file: File) => {
    setErrorMessage(null);
    setResult(null);
    setIsLoading(true);
    setLoadProgress(0);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const info = await inspectPdfForOrganize(file.name, bytes);
      const thumbnails = await renderOrganizeThumbnails(bytes, (done, total) =>
        setLoadProgress(Math.round((done / total) * 100)));
      setSource({ name: file.name, size: file.size, pageCount: info.pageCount, bytes });
      setPages(thumbnails.map((thumbnail, i) => ({ sourcePage: i + 1, rotateBy: 0, thumbnail })));
      setDeleted([]);
    } catch (err: unknown) {
      setSource(null);
      setPages([]);
      setErrorMessage(err instanceof Error ? err.message : `${file.name}: could not be read.`);
    } finally {
      setIsLoading(false);
    }
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= pages.length || from === to) return;
    const next = [...pages];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    setPages(next);
    setResult(null);
  };

  const removePage = (index: number) => {
    setDeleted(current => [...current, pages[index]]);
    setPages(current => current.filter((_, i) => i !== index));
    setResult(null);
  };

  const restoreDeleted = () => {
    setPages(current => [...current, ...deleted].sort((a, b) => a.sourcePage - b.sourcePage));
    setDeleted([]);
    setResult(null);
  };

  const rotatePage = (index: number) => {
    setPages(current => current.map((page, i) =>
      i === index ? { ...page, rotateBy: (page.rotateBy + 90) % 360 } : page));
    setResult(null);
  };

  const resetOrder = () => {
    setPages(current => [...current, ...deleted]
      .map(page => ({ ...page, rotateBy: 0 }))
      .sort((a, b) => a.sourcePage - b.sourcePage));
    setDeleted([]);
    setResult(null);
  };

  const handleOrganize = async () => {
    if (!source) return;
    setIsOrganizing(true);
    setProgress(0);
    setErrorMessage(null);
    setResult(null);
    try {
      const organized = await organizePdfFile(
        source.name,
        source.bytes,
        pages.map(page => ({ sourcePage: page.sourcePage, rotateBy: page.rotateBy })),
        (done, total) => setProgress(Math.round((done / total) * 100))
      );
      setResult(organized);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'An error occurred while organizing.');
    } finally {
      setIsOrganizing(false);
    }
  };

  const handleDownload = () => {
    if (!result) return;
    const blob = new Blob([result.data as unknown as BlobPart], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = result.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    setSource(null);
    setPages([]);
    setDeleted([]);
    setResult(null);
    setErrorMessage(null);
    setProgress(0);
  };

  const changed = source !== null && (
    deleted.length > 0 ||
    pages.some((page, i) => page.sourcePage !== i + 1 || page.rotateBy !== 0)
  );

  return (
    <>
      <SEOHead
        title="Organize PDF Online Free – Reorder PDF Pages | ToolsCresta"
        description="Organize PDF online free: reorder, delete and rotate PDF pages with page previews in your browser. No sign up, no watermark, file never uploaded."
        canonicalPath="/organize-pdf"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'ToolsCresta Organize PDF Online Free',
          applicationCategory: 'UtilityApplication',
          operatingSystem: 'Any',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
        }}
      />

      <div className="py-10 pb-28 bg-[#F8FAFC]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 border border-indigo-200/80 mb-3">
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Reorder, Delete &amp; Rotate Pages • Files Stay on Your Device</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Organize PDF Online Free
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600">
              Drag PDF pages into the right order, delete pages you do not need, and rotate
              sideways ones — with a preview of every page. No sign up, no watermark, and your
              file is never uploaded.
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
                aria-label="Select a PDF file to organize"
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
                One PDF up to 25 MB and {ORGANIZE_MAX_PAGES} pages. Organized in your browser — nothing is uploaded.
              </p>
            </div>

            {isLoading && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-700">Loading page previews ({loadProgress}%)...</p>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden" role="progressbar"
                  aria-valuenow={loadProgress} aria-valuemin={0} aria-valuemax={100} aria-label="Preview progress">
                  <div className="h-full bg-blue-600 transition-all" style={{ width: `${loadProgress}%` }} />
                </div>
              </div>
            )}

            {source && !isLoading && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900">
                    {source.name} — {source.pageCount} {source.pageCount === 1 ? 'page' : 'pages'}, {formatBytes(source.size)}
                    {deleted.length > 0 ? `, ${deleted.length} deleted` : ''}
                  </h2>
                  <div className="flex items-center gap-3">
                    {changed && (
                      <button
                        type="button"
                        onClick={resetOrder}
                        disabled={isOrganizing}
                        className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 font-medium"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Reset order</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleReset}
                      disabled={isOrganizing}
                      className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 font-medium"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Start over</span>
                    </button>
                  </div>
                </div>

                <p className="text-xs text-slate-500">
                  Drag a page to move it, or use the arrow buttons. The number under each page is
                  its original page number; pages download in the order shown.
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                  {pages.map((page, index) => (
                    <div
                      key={page.sourcePage}
                      draggable={!isOrganizing}
                      onDragStart={() => setDragIndex(index)}
                      onDragOver={e => e.preventDefault()}
                      onDrop={e => {
                        e.preventDefault();
                        if (dragIndex !== null) move(dragIndex, index);
                        setDragIndex(null);
                      }}
                      onDragEnd={() => setDragIndex(null)}
                      className={`rounded-xl border bg-slate-50 p-2 space-y-2 ${dragIndex === index ? 'border-blue-500 opacity-60' : 'border-slate-200'}`}
                    >
                      <div className="relative flex h-40 items-center justify-center overflow-hidden rounded-lg bg-white border border-slate-100">
                        {page.thumbnail ? (
                          <img
                            src={page.thumbnail}
                            alt={`Preview of page ${page.sourcePage}`}
                            draggable={false}
                            className="max-h-full max-w-full object-contain transition-transform"
                            style={{
                              transform: `rotate(${page.rotateBy}deg)${page.rotateBy % 180 === 90 ? ' scale(0.72)' : ''}`
                            }}
                          />
                        ) : (
                          <FileText className="h-10 w-10 text-slate-300" aria-label={`Page ${page.sourcePage} preview unavailable`} />
                        )}
                        <span className="absolute left-1.5 top-1.5 flex items-center gap-0.5 rounded-md bg-slate-900/70 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                          <GripVertical className="h-3 w-3" />
                          {index + 1}
                        </span>
                      </div>
                      <p className="text-center text-xs font-medium text-slate-600">
                        Page {page.sourcePage}{page.rotateBy ? ` • rotated ${page.rotateBy}°` : ''}
                      </p>
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          aria-label={`Move page ${page.sourcePage} earlier`}
                          disabled={isOrganizing || index === 0}
                          onClick={() => move(index, index - 1)}
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move page ${page.sourcePage} later`}
                          disabled={isOrganizing || index === pages.length - 1}
                          onClick={() => move(index, index + 1)}
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Rotate page ${page.sourcePage} 90 degrees`}
                          disabled={isOrganizing}
                          onClick={() => rotatePage(index)}
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                        >
                          <RotateCw className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete page ${page.sourcePage}`}
                          disabled={isOrganizing}
                          onClick={() => removePage(index)}
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {pages.length === 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
                    Every page is deleted, so there is nothing to download. Restore the deleted
                    pages to continue.
                  </div>
                )}

                {deleted.length > 0 && (
                  <button
                    type="button"
                    onClick={restoreDeleted}
                    disabled={isOrganizing}
                    className="text-xs font-semibold text-blue-700 hover:underline"
                  >
                    Restore {deleted.length} deleted {deleted.length === 1 ? 'page' : 'pages'}
                  </button>
                )}

                <p className="flex items-center gap-2 text-xs text-slate-700 font-medium">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <span>On-device browser organizing — your PDF never leaves this device, and text stays selectable.</span>
                </p>

                <button
                  type="button"
                  onClick={handleOrganize}
                  disabled={isOrganizing || pages.length === 0}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 px-6 font-semibold text-white shadow-md shadow-blue-500/20 hover:bg-blue-700 disabled:opacity-50 transition"
                >
                  {isOrganizing ? (
                    <>
                      <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Organizing PDF ({progress}%)...</span>
                    </>
                  ) : (
                    <span>Create Organized PDF ({pages.length} {pages.length === 1 ? 'page' : 'pages'})</span>
                  )}
                </button>
                {isOrganizing && (
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden" role="progressbar"
                    aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Organize progress">
                    <div className="h-full bg-blue-600 transition-all" style={{ width: `${progress}%` }} />
                  </div>
                )}
              </div>
            )}

            {errorMessage && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Organize Notice</p>
                  <p className="mt-0.5">{errorMessage}</p>
                </div>
              </div>
            )}

            {result && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 sm:p-8 space-y-5">
                <div className="flex items-center gap-2 text-emerald-700 text-sm font-bold">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <span>
                    Organized PDF ready — {result.pageCount} {result.pageCount === 1 ? 'page' : 'pages'}
                    {result.removedPages > 0 ? `, ${result.removedPages} removed` : ''}, {formatBytes(result.data.byteLength)}
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 px-6 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 transition"
                  >
                    <Download className="h-4 w-4" />
                    <span>Download Organized PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
                  >
                    Organize Another PDF
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="mt-12">
            <AdSlot slotId="organize-pdf-page-bottom" format="horizontal" />
          </div>

          <div className="mt-16 bg-white rounded-2xl border border-slate-200/90 p-8 sm:p-12 space-y-8">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">How to Organize PDF Pages</h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Select your PDF and every page appears as a preview. Drag pages into the right
                order (or use the arrow buttons), delete pages you do not need, rotate sideways
                pages, then download the organized file. Pages are copied exactly as they are —
                text stays selectable and images keep their quality, and nothing is uploaded to a
                server. Password-protected PDFs must be unlocked first; the tool never asks for
                your password.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-100">
              <div>
                <h3 className="font-semibold text-slate-900 text-sm">Fix Page Order</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Scans and merged files often land out of order. See every page, drag them into
                  place, and download a document that reads from start to finish.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 text-sm">Delete Extra Pages</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Remove blank pages, cover sheets or pages that should not be shared — and
                  restore them with one click if you change your mind before downloading.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 text-sm">Honest Limits</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  One PDF at a time, up to 25 MB and {ORGANIZE_MAX_PAGES} pages. A damaged or
                  password-protected file is named with the reason instead of failing silently,
                  and the page order is verified before download.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
