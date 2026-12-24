import React, { useRef, useState } from 'react';
import { ScanText, UploadCloud, Download, AlertCircle, CheckCircle2, RotateCcw, ShieldCheck, Copy, FileText, X } from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { AdSlot } from '../components/AdSlot';
import { formatBytes } from '../utils/pdf';
import { inspectPdfForOcr, ocrPdfFile, type OcrLanguage, type OcrProgress, type OcrResult } from '../utils/ocrPdf';

const LANGUAGES: { value: OcrLanguage; label: string }[] = [
  { value: 'eng', label: 'English' },
  { value: 'urd', label: 'Urdu (اردو)' },
  { value: 'eng+urd', label: 'English + Urdu' },
];

export const OcrPdfView: React.FC = () => {
  const [file, setFile] = useState<{ name: string; bytes: Uint8Array; pageCount: number } | null>(null);
  const [language, setLanguage] = useState<OcrLanguage>('eng');
  const [progress, setProgress] = useState<OcrProgress | null>(null);
  const [result, setResult] = useState<OcrResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const cancelRef = useRef<(() => void) | null>(null);

  const addFile = async (f: File) => {
    setError(null); setResult(null); setBusy(true);
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const info = await inspectPdfForOcr(f.name, bytes);
      setFile({ name: f.name, bytes, pageCount: info.pageCount });
    } catch (e) {
      setFile(null);
      setError(e instanceof Error ? e.message : `${f.name}: could not be opened.`);
    } finally { setBusy(false); }
  };

  const run = async () => {
    if (!file) return;
    setError(null); setResult(null); setCopied(false); setBusy(true);
    const handle = ocrPdfFile(file.name, file.bytes, language, setProgress);
    cancelRef.current = handle.cancel;
    try {
      setResult(await handle.promise);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'OCR could not read this PDF.';
      if (message !== 'OCR cancelled.') setError(message);
    } finally {
      cancelRef.current = null;
      setProgress(null);
      setBusy(false);
    }
  };

  const save = (data: Uint8Array | string, name: string, type: string) => {
    const url = URL.createObjectURL(new Blob([data as BlobPart], { type }));
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  };

  const copyText = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.text);
      setCopied(true);
    } catch {
      setError('Copy was blocked by the browser. Use Download Text (.txt) instead.');
    }
  };

  return (<>
    <SEOHead title="OCR PDF Online Free – Scanned PDF to Text | ToolsCresta" description="OCR PDF online free: turn a scanned PDF into searchable text and a searchable PDF in your browser. English and Urdu, no sign up, file never uploaded." canonicalPath="/ocr-pdf" jsonLd={{ '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'ToolsCresta OCR PDF Online Free', applicationCategory: 'UtilityApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } }} />
    <div className="py-10 pb-28 bg-[#F8FAFC]"><div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
      <div className="text-center max-w-2xl mx-auto mb-10">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200/80 mb-3"><ScanText className="h-3.5 w-3.5" /><span>English + Urdu • Files Stay on Your Device</span></div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">OCR PDF Online Free</h1>
        <p className="mt-3 text-sm sm:text-base text-slate-600">Turn a scanned PDF into text you can search, select and copy. Download a searchable PDF with the original pages, plus the plain text. No sign up, no watermark, and your file is never uploaded.</p>
      </div>
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 sm:p-10 space-y-6">
        <div onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) addFile(f); }} onDragOver={e => e.preventDefault()} onClick={() => fileRef.current?.click()} className="cursor-pointer border-2 border-dashed border-slate-300 rounded-2xl p-10 text-center hover:border-emerald-500 hover:bg-emerald-50/20 transition group">
          <input ref={fileRef} type="file" accept=".pdf,application/pdf" className="hidden" aria-label="Select a scanned PDF file for OCR" onChange={e => { const f = e.target.files?.[0]; if (f) addFile(f); e.target.value = ''; }} />
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 group-hover:scale-105 transition"><UploadCloud className="h-8 w-8" /></div>
          <h2 className="mt-4 text-base font-bold text-slate-900">Click to select or drag &amp; drop your scanned PDF</h2>
          <p className="mt-1 text-xs text-slate-500">One PDF up to 25 MB and 20 pages. OCR runs in your browser — nothing is uploaded. First use downloads the OCR engine (about 6 MB), then it is cached.</p>
        </div>
        {file && <p className="text-xs font-medium text-slate-700">{file.name} — {file.pageCount} {file.pageCount === 1 ? 'page' : 'pages'}, {formatBytes(file.bytes.byteLength)}</p>}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-700" id="ocr-language-label">Document language</p>
          <div className="flex flex-wrap gap-2" role="group" aria-labelledby="ocr-language-label">
            {LANGUAGES.map(l => (
              <button key={l.value} type="button" disabled={busy} onClick={() => setLanguage(l.value)} aria-pressed={language === l.value} className={`rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-60 ${language === l.value ? 'bg-emerald-600 text-white' : 'border border-slate-300 bg-white text-slate-700'}`}>{l.label}</button>
            ))}
          </div>
          <p className="text-xs text-slate-500">Pick the language the scan is written in — the wrong language gives poor results. Handwriting is not recognised.</p>
        </div>
        {file && !result && (
          <button type="button" disabled={busy} onClick={run} className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 px-6 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">
            <ScanText className="h-4 w-4" /><span>{busy ? 'Reading your PDF…' : 'Run OCR'}</span>
          </button>
        )}
        {busy && progress && (
          <div className="space-y-2" role="status" aria-live="polite">
            <div className="flex items-center justify-between gap-3 text-xs font-medium text-slate-700">
              <span>{progress.stage}</span><span>{progress.percent}%</span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full rounded-full bg-emerald-600 transition-all" style={{ width: `${progress.percent}%` }} />
            </div>
            <button type="button" onClick={() => cancelRef.current?.()} className="inline-flex items-center gap-1 text-xs font-semibold text-red-600">
              <X className="h-3.5 w-3.5" />Cancel OCR
            </button>
          </div>
        )}
        <p className="flex items-center gap-2 text-xs text-slate-700 font-medium"><ShieldCheck className="h-4 w-4 text-emerald-600" /><span>On-device OCR — your document is read on this device and never sent anywhere. Accuracy depends on scan quality: clear, straight, high-contrast pages read best, and some words may still be misread, so check the text before relying on it.</span></p>
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 flex items-start gap-2.5"><AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" /><div><p className="font-semibold">OCR PDF Notice</p><p className="mt-0.5">{error}</p></div></div>}
        {result && <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 space-y-4">
          <div className="flex items-center gap-2 text-emerald-700 text-sm font-bold"><CheckCircle2 className="h-5 w-5 text-emerald-600" /><span>Searchable PDF ready — {result.pageCount} {result.pageCount === 1 ? 'page' : 'pages'} read, {formatBytes(result.pdfData.byteLength)}</span></div>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Recognised text</span>
            <textarea readOnly value={result.text} rows={10} aria-label="Recognised OCR text" className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-800" />
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <button type="button" onClick={() => save(result.pdfData, result.pdfName, 'application/pdf')} className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 px-6 text-sm font-semibold text-white hover:bg-emerald-700"><Download className="h-4 w-4" /><span>Download Searchable PDF</span></button>
            <button type="button" onClick={() => save(result.text, result.txtName, 'text/plain;charset=utf-8')} className="flex-1 flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white py-3 px-6 text-sm font-semibold text-slate-700"><FileText className="h-4 w-4" /><span>Download Text (.txt)</span></button>
            <button type="button" onClick={copyText} className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 flex items-center justify-center gap-1.5"><Copy className="h-3.5 w-3.5" /><span>{copied ? 'Copied' : 'Copy Text'}</span></button>
            <button type="button" onClick={() => { setResult(null); setFile(null); }} className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 flex items-center justify-center gap-1.5"><RotateCcw className="h-3.5 w-3.5" /><span>OCR Another File</span></button>
          </div>
          <p className="text-xs text-slate-500">The searchable PDF keeps your original scanned pages and adds an invisible text layer, so you can search and select the words in any PDF reader. Urdu words are included in the text download; the PDF text layer covers Latin/English words.</p>
        </div>}
      </div>
      <div className="mt-12"><AdSlot slotId="ocr-pdf-page-bottom" format="horizontal" /></div>
      <div className="mt-16 bg-white rounded-2xl border border-slate-200/90 p-8 sm:p-12 space-y-8">
        <div><h2 className="text-2xl font-bold text-slate-900">How to OCR a Scanned PDF</h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">Select your scanned PDF, choose its language — English, Urdu, or both — and press Run OCR. Each page is read on your own device, so a few pages can take a little while; you can cancel at any time. When it finishes you get two files: a searchable PDF that looks exactly like your scan but lets you search, select and copy the words, and a plain text file with everything that was recognised. OCR is not perfect: blurry, tilted, low-contrast or handwritten pages will contain mistakes, and tables keep their words but not their exact layout. For best results scan straight, at good resolution, with dark text on a light background.</p></div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-100">
          <div><h3 className="font-semibold text-slate-900 text-sm">Scanned Documents</h3><p className="mt-1 text-xs text-slate-500 leading-relaxed">Make scanned letters, forms and notes searchable instead of retyping them by hand.</p></div>
          <div><h3 className="font-semibold text-slate-900 text-sm">Urdu &amp; English</h3><p className="mt-1 text-xs text-slate-500 leading-relaxed">Read English scans, Urdu scans, or mixed documents with both languages together.</p></div>
          <div><h3 className="font-semibold text-slate-900 text-sm">Private by Design</h3><p className="mt-1 text-xs text-slate-500 leading-relaxed">The OCR engine runs in your browser. Your document is never uploaded to a server.</p></div>
        </div>
      </div>
    </div></div>
  </>);
};
