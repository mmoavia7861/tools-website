import React, { useRef, useState } from 'react';
import {
  AlertCircle, CheckCircle2, Copy, Download, FileText, RotateCcw,
  ScanText, ShieldCheck, UploadCloud,
} from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { AdSlot } from '../components/AdSlot';
import { formatBytes } from '../utils/pdf';
import {
  extractPdfText, inspectPdfForText, pdfTextTxtName, countWords,
  PDF_TO_TEXT_MAX_PAGES, type PdfTextResult,
} from '../utils/pdfToText';
import { TOOL_PDF_TO_TEXT_ENABLED } from '../data/featureFlags';
import { trackToolEvent } from '../utils/toolAnalytics';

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

const RELATED = [
  ['/ocr-pdf/', 'OCR PDF — scanned PDF to text'],
  ['/pdf-to-word/', 'PDF to Word Converter'],
  ['/edit-pdf/', 'PDF Editor'],
  ['/compress-pdf/', 'Compress PDF'],
] as const;

export const PdfToTextView: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [range, setRange] = useState('all');
  const [result, setResult] = useState<PdfTextResult | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const reset = () => {
    setFile(null); setBytes(null); setPageCount(0); setRange('all');
    setResult(null); setText(''); setError(''); setProgress(''); setCopied(false);
  };

  const choose = async (chosen: File) => {
    reset();
    if (!/\.pdf$/i.test(chosen.name) && chosen.type !== 'application/pdf') {
      setError('Please choose a PDF file (.pdf).');
      return;
    }
    setBusy(true);
    try {
      const data = new Uint8Array(await chosen.arrayBuffer());
      const inspected = await inspectPdfForText(chosen.name, data);
      setFile(chosen);
      setBytes(data);
      setPageCount(inspected.pageCount);
      trackToolEvent('pdf-to-text', 'file_selected');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'This PDF could not be opened.');
    } finally {
      setBusy(false);
    }
  };

  const extract = async () => {
    if (!file || !bytes || busy) return;
    setBusy(true);
    setError('');
    setCopied(false);
    trackToolEvent('pdf-to-text', 'process_start');
    try {
      const extracted = await extractPdfText(file.name, bytes, range, (done, total) =>
        setProgress(`Reading page ${done} of ${total}…`));
      setResult(extracted);
      setText(extracted.scanned ? '' : extracted.text);
      trackToolEvent('pdf-to-text', 'success');
    } catch (e) {
      trackToolEvent('pdf-to-text', 'error');
      setError(e instanceof Error ? e.message : 'Text extraction failed. Please try again.');
    } finally {
      setBusy(false);
      setProgress('');
    }
  };

  const copyAll = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setError('Copy was blocked by the browser. Select the text in the box and copy it manually.');
    }
  };

  const words = countWords(text);
  const chars = text.replace(/— Page \d+ —/g, '').replace(/\s/g, '').length;

  return (
    <>
      <SEOHead
        title="PDF to Text Converter Online Free | ToolsCresta"
        description="Extract text from PDF free in your browser: all pages or a page range, copy or download TXT. No sign up, nothing uploaded."
        canonicalPath="/pdf-to-text"
        jsonLd={{ '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'ToolsCresta PDF to Text Converter Online Free', applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } }}
      />
      <div className="py-10 pb-28 bg-[#F8FAFC]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 border border-blue-200/80 mb-3">
              <FileText className="h-3.5 w-3.5" /><span>Extract Text • Files Stay on Your Device</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">PDF to Text Converter Online Free</h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600">
              Pull the written text out of a PDF in your browser — all pages or just the pages you
              choose — then copy it or download a clean TXT file. Free, no sign up, no watermark,
              and your PDF is never uploaded. Up to {PDF_TO_TEXT_MAX_PAGES} pages and 50 MB.
            </p>
          </div>

          {!TOOL_PDF_TO_TEXT_ENABLED ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center" role="status">
              <h2 className="text-lg font-bold text-slate-900">PDF to Text is temporarily unavailable</h2>
              <p className="mt-2 text-sm text-slate-600">Please check back soon — all other ToolsCresta tools are still free and working.</p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-10 space-y-6">
              <div
                onDrop={e => { e.preventDefault(); if (e.dataTransfer.files.length) void choose(e.dataTransfer.files[0]); }}
                onDragOver={e => e.preventDefault()}
                onClick={() => inputRef.current?.click()}
                className="cursor-pointer border-2 border-dashed border-slate-300 rounded-2xl p-8 sm:p-10 text-center hover:border-blue-500 hover:bg-blue-50/20 transition"
              >
                <input
                  ref={inputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  aria-label="Select a PDF to extract text from"
                  onChange={e => { if (e.target.files?.length) void choose(e.target.files[0]); e.target.value = ''; }}
                />
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                  <UploadCloud className="h-8 w-8" />
                </div>
                <h2 className="mt-4 text-base font-bold text-slate-900">Click to select or drag &amp; drop your PDF</h2>
                <p className="mt-1 text-xs text-slate-500">
                  One PDF, up to {PDF_TO_TEXT_MAX_PAGES} pages and 50 MB. Text is read in your browser — nothing is uploaded.
                </p>
              </div>

              {file && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900">
                      {file.name} <span className="font-medium text-slate-500">· {formatBytes(file.size)} · {pageCount} {pageCount === 1 ? 'page' : 'pages'}</span>
                    </p>
                    <button type="button" onClick={reset} disabled={busy} className="inline-flex min-h-11 items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800">
                      <RotateCcw className="h-3.5 w-3.5" /><span>Start over</span>
                    </button>
                  </div>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <div className="flex-1">
                      <label htmlFor="pdf-text-range" className="block text-sm font-bold text-slate-900">Pages to extract</label>
                      <input
                        id="pdf-text-range"
                        type="text"
                        value={range}
                        onChange={e => setRange(e.target.value)}
                        placeholder="all, or 1-3, 5"
                        className="mt-1 w-full min-h-11 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                      />
                      <p className="mt-1 text-xs text-slate-500">Leave “all”, or type pages like 1-3, 5.</p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void extract()}
                      className="min-h-11 rounded-xl bg-blue-600 px-6 py-3 font-semibold text-white shadow-md shadow-blue-500/20 hover:bg-blue-700 disabled:opacity-50 transition"
                    >
                      {busy ? (progress || 'Reading…') : 'Extract text'}
                    </button>
                  </div>
                  <p className="flex items-center gap-2 text-xs font-medium text-slate-700">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>Your files never leave your device — extraction happens in this browser tab.</span>
                  </p>
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 flex items-start gap-2.5" role="alert">
                  <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                  <p>{error}</p>
                </div>
              )}

              {result?.scanned && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6" role="status">
                  <div className="flex items-start gap-3">
                    <ScanText className="h-6 w-6 shrink-0 text-amber-600" />
                    <div>
                      <h2 className="font-bold text-slate-900">This looks like a scanned PDF</h2>
                      <p className="mt-1 text-sm text-slate-700">
                        The selected {result.selectedPages.length === 1 ? 'page has' : 'pages have'} no selectable
                        text layer — the words are part of a picture, so there is no text to extract here.
                        Use the free OCR PDF tool instead: it reads scanned pages (English and Urdu) in your browser.
                      </p>
                      <a href="/ocr-pdf/" className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
                        Open OCR PDF — scanned PDF to text
                      </a>
                    </div>
                  </div>
                </div>
              )}

              {result && !result.scanned && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-emerald-700">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    <span>Text extracted from {result.selectedPages.length} {result.selectedPages.length === 1 ? 'page' : 'pages'}</span>
                  </div>
                  {result.emptyPages.length > 0 && (
                    <p className="text-xs text-amber-700">
                      Page{result.emptyPages.length > 1 ? 's' : ''} {result.emptyPages.join(', ')} had no selectable
                      text (likely scanned or blank) — the <a className="font-semibold underline" href="/ocr-pdf/">OCR PDF tool</a> can read scanned pages.
                    </p>
                  )}
                  <div className="sticky top-16 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white/95 p-2 shadow-sm">
                    <button type="button" onClick={() => void copyAll()} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
                      <Copy className="h-4 w-4" />{copied ? 'Copied!' : 'Copy all'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { trackToolEvent('pdf-to-text', 'download'); if (file) saveBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), pdfTextTxtName(file.name)); }}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 hover:border-blue-400 hover:text-blue-700"
                    >
                      <Download className="h-4 w-4" />Download .txt
                    </button>
                    <span className="ml-auto text-xs font-medium text-slate-500" aria-live="polite">
                      {words.toLocaleString()} words · {chars.toLocaleString()} characters
                    </span>
                  </div>
                  <label htmlFor="pdf-text-result" className="sr-only">Extracted text</label>
                  <textarea
                    id="pdf-text-result"
                    value={text}
                    onChange={e => { setText(e.target.value); setCopied(false); }}
                    rows={18}
                    className="w-full rounded-2xl border border-slate-300 bg-slate-50/60 p-4 font-mono text-sm leading-relaxed text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  />
                  <p className="text-xs text-slate-500">
                    You can edit the text above before copying or downloading. Line order follows the PDF;
                    complex multi-column layouts may need a quick tidy.
                  </p>
                </div>
              )}

              <nav aria-label="Related tools" className="border-t border-slate-100 pt-5">
                <h2 className="text-sm font-bold text-slate-900">Related free tools</h2>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {RELATED.map(([href, label]) => (
                    <li key={href}>
                      <a href={href} className="inline-flex min-h-11 items-center rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700">{label}</a>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>
          )}

          <div className="mt-12"><AdSlot slotId="pdf-to-text-page-bottom" format="horizontal" /></div>
          <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
            <h2 className="text-2xl font-bold text-slate-900">How to extract text from a PDF</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Select your PDF, choose all pages or a range like 1-3, 5, and press Extract text. The
              selectable text layer is read page by page in your browser, with a “— Page N —” marker
              before each page so long documents stay easy to follow. Copy everything with one button
              or download a TXT file, and check the word and character count as you edit.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Honest limits: this tool reads text that is really inside the PDF. A scanned PDF is a
              picture of words, so it has no text layer — the tool says so plainly and sends you to
              OCR PDF instead of showing an empty box. Password-protected PDFs must be unlocked first;
              the tool never asks for your password. PDFs up to {PDF_TO_TEXT_MAX_PAGES} pages and 50 MB
              are supported so your browser stays responsive.
            </p>
          </section>
        </div>
      </div>
    </>
  );
};
