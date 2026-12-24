import React, { useRef, useState } from 'react';
import { FileText, UploadCloud, Download, AlertCircle, CheckCircle2, RotateCcw, ShieldCheck } from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { AdSlot } from '../components/AdSlot';
import { formatBytes } from '../utils/pdf';
import { renderPdfPageToDataUrl } from '../utils/pdfRenderer';
import {
  watermarkPdf, addPageNumbers, cropPdf, htmlToPdf, repairPdf, comparePdfs, redactPdf,
  type PdfResult, type CompareResult, type RedactBox, type NumberPosition
} from '../utils/sevenTools';

function save(data: Uint8Array, fileName: string) {
  const url = URL.createObjectURL(new Blob([data as unknown as BlobPart], { type: 'application/pdf' }));
  const a = document.createElement('a'); a.href = url; a.download = fileName;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
const btn = 'flex-1 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 px-6 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 transition disabled:opacity-50';
const inputCls = 'w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500';

interface ShellProps {
  title: string; h1: string; intro: string; path: string; badge: string;
  howHeading: string; howText: string; uses: [string, string][];
  children: React.ReactNode;
}
const Shell: React.FC<ShellProps> = p => (
  <>
    <SEOHead title={p.title} description={p.intro} canonicalPath={p.path}
      jsonLd={{ '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: `ToolsCresta ${p.h1}`, applicationCategory: 'UtilityApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } }} />
    <div className="py-10 pb-28 bg-[#F8FAFC]"><div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
      <div className="text-center max-w-2xl mx-auto mb-10">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200/80 mb-3">
          <FileText className="h-3.5 w-3.5" /><span>{p.badge}</span>
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{p.h1}</h1>
        <p className="mt-3 text-sm sm:text-base text-slate-600">{p.intro}</p>
      </div>
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 sm:p-10 space-y-6">{p.children}
        <p className="flex items-center gap-2 text-xs text-slate-700 font-medium">
          <ShieldCheck className="h-4 w-4 text-emerald-600" /><span>On-device browser processing — your file never leaves this device. No sign up, no watermark on downloads.</span>
        </p>
      </div>
      <div className="mt-12"><AdSlot slotId={`${p.path.slice(1)}-page-bottom`} format="horizontal" /></div>
      <div className="mt-16 bg-white rounded-2xl border border-slate-200/90 p-8 sm:p-12 space-y-8">
        <div><h2 className="text-2xl font-bold text-slate-900">{p.howHeading}</h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">{p.howText}</p></div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-100">
          {p.uses.map(([h, t]) => <div key={h}><h3 className="font-semibold text-slate-900 text-sm">{h}</h3>
            <p className="mt-1 text-xs text-slate-500 leading-relaxed">{t}</p></div>)}
        </div>
      </div>
    </div></div>
  </>
);

function Upload({ label, hint, accept, onFile }: { label: string; hint: string; accept: string; onFile: (f: File) => void }) {
  const ref = useRef<HTMLInputElement | null>(null);
  return (
    <div onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) onFile(f); }} onDragOver={e => e.preventDefault()}
      onClick={() => ref.current?.click()}
      className="cursor-pointer border-2 border-dashed border-slate-300 rounded-2xl p-10 text-center hover:border-emerald-500 hover:bg-emerald-50/20 transition group">
      <input ref={ref} type="file" accept={accept} className="hidden" aria-label={label}
        onChange={e => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ''; }} />
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 group-hover:scale-105 transition">
        <UploadCloud className="h-8 w-8" /></div>
      <h2 className="mt-4 text-base font-bold text-slate-900">{label}</h2>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </div>
  );
}
function Status({ busy, progress, error, result, onReset }: { busy: boolean; progress: number; error: string | null; result: PdfResult | null; onReset: () => void }) {
  return (<>
    {busy && <div className="space-y-2"><p className="text-xs font-medium text-slate-700">Working ({progress}%)...</p>
      <div className="h-2 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Progress">
        <div className="h-full bg-emerald-600 transition-all" style={{ width: `${progress}%` }} /></div></div>}
    {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 flex items-start gap-2.5">
      <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" /><div><p className="font-semibold">Notice</p><p className="mt-0.5">{error}</p></div></div>}
    {result && <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 sm:p-8 space-y-5">
      <div className="flex items-center gap-2 text-emerald-700 text-sm font-bold">
        <CheckCircle2 className="h-5 w-5 text-emerald-600" /><span>{result.summary} — {formatBytes(result.data.byteLength)}</span></div>
      <div className="flex flex-col sm:flex-row gap-3">
        <button type="button" className={btn} onClick={() => save(result.data, result.fileName)}><Download className="h-4 w-4" /><span>Download PDF</span></button>
        <button type="button" onClick={onReset} className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 transition flex items-center justify-center gap-1.5">
          <RotateCcw className="h-3.5 w-3.5" /><span>Another File</span></button>
      </div></div>}
  </>);
}
function useTool() {
  const [busy, setBusy] = useState(false); const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null); const [result, setResult] = useState<PdfResult | null>(null);
  const run = async (fn: (p: (d: number, t: number) => void) => Promise<PdfResult>) => {
    setError(null); setResult(null); setBusy(true); setProgress(0);
    try { setResult(await fn((d, t) => setProgress(Math.round(d / t * 100)))); }
    catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.'); }
    finally { setBusy(false); }
  };
  const reset = () => { setResult(null); setError(null); setProgress(0); };
  return { busy, progress, error, result, run, reset, setError };
}
const pdfHint = 'One PDF up to 25 MB and 200 pages. Processed in your browser — nothing is uploaded.';

// --------------------------------------------------------------- Watermark
export const WatermarkPdfView: React.FC = () => {
  const t = useTool(); const [text, setText] = useState('CONFIDENTIAL'); const [opacity, setOpacity] = useState(25);
  const [angle, setAngle] = useState(45); const [img, setImg] = useState<{ bytes: Uint8Array; type: string; name: string } | null>(null);
  return <Shell title="Watermark PDF Online Free | ToolsCresta" h1="Watermark PDF Online Free" path="/watermark-pdf"
    badge="Watermark PDF • Files Stay on Your Device"
    intro="Add a text or image watermark to every page of a PDF in your browser. Choose the words, transparency and angle. No sign up, file never uploaded."
    howHeading="How to Add a Watermark to a PDF"
    howText="Type your watermark text (for example CONFIDENTIAL or DRAFT) or choose a logo image, set how see-through it is and its angle, then select your PDF. The watermark is stamped on every page and the new PDF downloads ready to share. Everything runs in your browser. Honest limit: a watermark discourages copying but can be removed by determined editors — for real protection use Protect PDF as well. Password-protected PDFs must be unlocked first."
    uses={[['Mark Drafts', 'Stamp DRAFT on documents still being reviewed.'], ['Protect Your Work', 'Put your name or logo across portfolios and proposals.'], ['Private by Design', 'The document never leaves your device.']]}>
    <div className="grid sm:grid-cols-2 gap-4">
      <label className="text-xs font-semibold text-slate-700">Watermark text<input className={inputCls + ' mt-1'} value={text} onChange={e => setText(e.target.value)} placeholder="CONFIDENTIAL" /></label>
      <label className="text-xs font-semibold text-slate-700">Or watermark image (PNG/JPG, optional)
        <input type="file" accept="image/png,image/jpeg" className={inputCls + ' mt-1'} aria-label="Watermark image"
          onChange={async e => { const f = e.target.files?.[0]; if (f) setImg({ bytes: new Uint8Array(await f.arrayBuffer()), type: f.type, name: f.name }); }} /></label>
      <label className="text-xs font-semibold text-slate-700">Transparency ({opacity}%)
        <input type="range" min={5} max={80} value={opacity} onChange={e => setOpacity(Number(e.target.value))} className="w-full mt-2" aria-label="Watermark opacity" /></label>
      <label className="text-xs font-semibold text-slate-700">Angle
        <select className={inputCls + ' mt-1'} value={angle} onChange={e => setAngle(Number(e.target.value))} aria-label="Watermark angle">
          <option value={0}>Straight (0°)</option><option value={45}>Diagonal (45°)</option><option value={-45}>Diagonal (-45°)</option></select></label>
    </div>
    {img && <p className="text-xs text-slate-600">Image watermark: {img.name} (used instead of text) <button type="button" className="underline" onClick={() => setImg(null)}>remove</button></p>}
    <Upload label="Click to select or drag & drop your PDF file" hint={pdfHint} accept=".pdf,application/pdf"
      onFile={async f => t.run(p => f.arrayBuffer().then(b => watermarkPdf(f.name, new Uint8Array(b), text, opacity / 100, angle, img, p)))} />
    <Status {...t} onReset={t.reset} />
  </Shell>;
};

// --------------------------------------------------------------- Page numbers
export const AddPageNumbersView: React.FC = () => {
  const t = useTool(); const [pos, setPos] = useState<NumberPosition>('bottom-center');
  const [format, setFormat] = useState('Page {n} of {total}'); const [startAt, setStartAt] = useState(1);
  return <Shell title="Add Page Numbers to PDF Online Free | ToolsCresta" h1="Add Page Numbers to PDF Online Free" path="/add-page-numbers"
    badge="Page Numbers • Files Stay on Your Device"
    intro="Add page numbers to a PDF in your browser — choose position, format and starting number. No sign up, file never uploaded."
    howHeading="How to Add Page Numbers to a PDF"
    howText="Choose where numbers go (bottom or top, left, centre or right), the format — {n} is the page number and {total} the last number — and the number to start from, then select your PDF. Numbers are printed on every page and the PDF downloads ready. Everything runs in your browser. Password-protected PDFs must be unlocked first."
    uses={[['Assignments', 'Number every page of a thesis or assignment before submission.'], ['Reports', 'Page x of y on business reports and proposals.'], ['Books & Notes', 'Start numbering from any number for chapters.']]}>
    <div className="grid sm:grid-cols-3 gap-4">
      <label className="text-xs font-semibold text-slate-700">Position
        <select className={inputCls + ' mt-1'} value={pos} onChange={e => setPos(e.target.value as NumberPosition)} aria-label="Number position">
          <option value="bottom-center">Bottom centre</option><option value="bottom-right">Bottom right</option>
          <option value="bottom-left">Bottom left</option><option value="top-center">Top centre</option><option value="top-right">Top right</option></select></label>
      <label className="text-xs font-semibold text-slate-700">Format<input className={inputCls + ' mt-1'} value={format} onChange={e => setFormat(e.target.value)} aria-label="Number format" /></label>
      <label className="text-xs font-semibold text-slate-700">Start at<input type="number" min={0} className={inputCls + ' mt-1'} value={startAt} onChange={e => setStartAt(Number(e.target.value) || 0)} aria-label="Starting number" /></label>
    </div>
    <Upload label="Click to select or drag & drop your PDF file" hint={pdfHint} accept=".pdf,application/pdf"
      onFile={async f => t.run(p => f.arrayBuffer().then(b => addPageNumbers(f.name, new Uint8Array(b), pos, format || '{n}', startAt, p)))} />
    <Status {...t} onReset={t.reset} />
  </Shell>;
};

// --------------------------------------------------------------- Crop
export const CropPdfView: React.FC = () => {
  const t = useTool(); const [m, setM] = useState({ top: 5, bottom: 5, left: 5, right: 5 });
  const field = (k: keyof typeof m, label: string) => (
    <label className="text-xs font-semibold text-slate-700">{label} ({m[k]}%)
      <input type="range" min={0} max={45} value={m[k]} aria-label={`${label} margin`}
        onChange={e => setM({ ...m, [k]: Number(e.target.value) })} className="w-full mt-2" /></label>);
  return <Shell title="Crop PDF Online Free – Trim PDF Margins | ToolsCresta" h1="Crop PDF Online Free" path="/crop-pdf"
    badge="Crop PDF • Files Stay on Your Device"
    intro="Crop a PDF in your browser by trimming margins from the top, bottom, left and right of every page. No sign up, file never uploaded."
    howHeading="How to Crop a PDF"
    howText="Set how much to trim from each side as a percentage of the page, then select your PDF. Every page is cropped the same way and the smaller PDF downloads ready. Everything runs in your browser. Honest limit: cropping hides the trimmed area in readers; the original content can still exist inside the file, so use Redact PDF when something must truly be removed. Password-protected PDFs must be unlocked first."
    uses={[['Remove White Borders', 'Trim scanner borders so pages fill the screen.'], ['Fit E-Readers', 'Crop margins for comfortable reading on tablets.'], ['Clean Slides', 'Cut empty space around exported slides.']]}>
    <div className="grid sm:grid-cols-2 gap-4">{field('top', 'Top')}{field('bottom', 'Bottom')}{field('left', 'Left')}{field('right', 'Right')}</div>
    <Upload label="Click to select or drag & drop your PDF file" hint={pdfHint} accept=".pdf,application/pdf"
      onFile={async f => t.run(p => f.arrayBuffer().then(b => cropPdf(f.name, new Uint8Array(b), m, p)))} />
    <Status {...t} onReset={t.reset} />
  </Shell>;
};

// --------------------------------------------------------------- HTML to PDF
export const HtmlToPdfView: React.FC = () => {
  const t = useTool(); const [html, setHtml] = useState('');
  return <Shell title="HTML to PDF Converter Online Free | ToolsCresta" h1="HTML to PDF Converter Online Free" path="/html-to-pdf"
    badge="HTML to PDF • Nothing Uploaded"
    intro="Convert HTML to a clean PDF in your browser — paste HTML code or plain text and download an A4 PDF. No sign up, nothing uploaded."
    howHeading="How to Convert HTML to PDF"
    howText="Paste HTML code (headings, paragraphs and lists are kept as clean text) or type plain text, then click Convert to PDF. The result is a tidy A4 document with selectable text. Everything runs in your browser, so your code never leaves your device. Honest limits: this makes a clean reading copy — CSS styling, images, tables layout and scripts are not reproduced, and web addresses are not fetched; paste the HTML itself."
    uses={[['Save Articles', 'Turn copied page HTML into a readable PDF.'], ['Code Notes', 'Make a PDF handout from HTML you wrote.'], ['Quick Documents', 'Type text and get a clean A4 PDF in seconds.']]}>
    <label className="text-xs font-semibold text-slate-700">Paste HTML or text
      <textarea className={inputCls + ' mt-1 h-48 font-mono'} value={html} onChange={e => setHtml(e.target.value)}
        placeholder={'<h1>My Heading</h1>\n<p>My paragraph...</p>'} aria-label="HTML input" /></label>
    <button type="button" className={btn} disabled={t.busy} onClick={() => t.run(p => htmlToPdf(html, p))}>
      <Download className="h-4 w-4" /><span>Convert to PDF</span></button>
    <Status {...t} onReset={t.reset} />
  </Shell>;
};

// --------------------------------------------------------------- Repair
export const RepairPdfView: React.FC = () => {
  const t = useTool();
  return <Shell title="Repair PDF Online Free – Fix Damaged PDF | ToolsCresta" h1="Repair PDF Online Free" path="/repair-pdf"
    badge="Repair PDF • Files Stay on Your Device"
    intro="Repair a damaged PDF in your browser — readable pages are rebuilt into a clean new PDF. No sign up, file never uploaded."
    howHeading="How to Repair a Damaged PDF"
    howText="Select the PDF that will not open properly. Every readable page is copied into a brand-new document with a clean internal structure, which fixes most corruption from incomplete downloads and broken file tables. The repaired PDF downloads ready. Everything runs in your browser. Honest limits: pages that cannot be read at all cannot be recovered, and password-protected PDFs must be unlocked first — repair does not remove passwords."
    uses={[['Broken Downloads', 'Fix PDFs that fail to open after a download error.'], ['Reader Errors', 'Rebuild files that show errors in some readers.'], ['Recover Pages', 'Save the readable pages from a damaged document.']]}>
    <Upload label="Click to select or drag & drop your damaged PDF" hint={pdfHint} accept=".pdf,application/pdf"
      onFile={async f => t.run(p => f.arrayBuffer().then(b => repairPdf(f.name, new Uint8Array(b), p)))} />
    <Status {...t} onReset={t.reset} />
  </Shell>;
};

// --------------------------------------------------------------- Compare
export const ComparePdfView: React.FC = () => {
  const [a, setA] = useState<File | null>(null); const [b, setB] = useState<File | null>(null);
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const [res, setRes] = useState<CompareResult | null>(null);
  const compare = async () => {
    if (!a || !b) { setError('Select both PDF files first.'); return; }
    setBusy(true); setError(null); setRes(null);
    try { setRes(await comparePdfs(a.name, new Uint8Array(await a.arrayBuffer()), b.name, new Uint8Array(await b.arrayBuffer()))); }
    catch (e) { setError(e instanceof Error ? e.message : 'Comparison failed.'); }
    finally { setBusy(false); }
  };
  return <Shell title="Compare PDF Online Free – Find Differences | ToolsCresta" h1="Compare PDF Online Free" path="/compare-pdf"
    badge="Compare PDF • Files Stay on Your Device"
    intro="Compare two PDFs in your browser and see which pages changed and which words were added or removed. No sign up, files never uploaded."
    howHeading="How to Compare Two PDFs"
    howText="Select the original PDF and the new version, then click Compare. You get the page count of each, the pages whose text changed, and the words added and removed. Everything runs in your browser, so contracts and drafts stay private. Honest limit: this compares selectable text — scanned PDFs need OCR first, and pure layout or image changes with the same words will not show."
    uses={[['Contract Versions', 'Spot what changed between two contract drafts.'], ['Assignment Drafts', 'Check edits between submissions.'], ['Invoice Updates', 'See changed amounts and words at a glance.']]}>
    <div className="grid sm:grid-cols-2 gap-4">
      <div><p className="text-xs font-semibold text-slate-700 mb-2">Original PDF{a ? `: ${a.name}` : ''}</p>
        <Upload label="Select original PDF" hint="First file" accept=".pdf,application/pdf" onFile={setA} /></div>
      <div><p className="text-xs font-semibold text-slate-700 mb-2">New PDF{b ? `: ${b.name}` : ''}</p>
        <Upload label="Select new PDF" hint="Second file" accept=".pdf,application/pdf" onFile={setB} /></div>
    </div>
    <button type="button" className={btn} disabled={busy} onClick={compare}><FileText className="h-4 w-4" /><span>{busy ? 'Comparing...' : 'Compare PDFs'}</span></button>
    {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">{error}</div>}
    {res && <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 space-y-3 text-sm text-slate-700">
      <p className="font-bold text-emerald-700 flex items-center gap-2"><CheckCircle2 className="h-5 w-5" />
        {res.identical ? 'No text differences found — the PDFs match.' : `Differences found on page${res.changedPages.length === 1 ? '' : 's'} ${res.changedPages.join(', ')}.`}</p>
      <p>Original: {res.pagesA} pages · New: {res.pagesB} pages</p>
      {!!res.addedWords.length && <p><span className="font-semibold text-emerald-700">Added words:</span> {res.addedWords.join(' ')}</p>}
      {!!res.removedWords.length && <p><span className="font-semibold text-red-700">Removed words:</span> {res.removedWords.join(' ')}</p>}
    </div>}
  </Shell>;
};

// --------------------------------------------------------------- Redact
export const RedactPdfView: React.FC = () => {
  const t = useTool();
  const [file, setFile] = useState<{ name: string; bytes: Uint8Array } | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [page, setPage] = useState(1); const [pageCount, setPageCount] = useState(0);
  const [boxes, setBoxes] = useState<RedactBox[]>([]);
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const [cur, setCur] = useState<RedactBox | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);

  const showPage = async (bytes: Uint8Array, p: number) => setPreview(await renderPdfPageToDataUrl(bytes, p - 1, { scale: 1.4 }));
  const onFile = async (f: File) => {
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const { PDFDocument } = await import('pdf-lib');
      const doc = await PDFDocument.load(bytes);
      setFile({ name: f.name, bytes }); setPageCount(doc.getPageCount()); setPage(1); setBoxes([]);
      await showPage(bytes, 1);
    } catch { t.setError(`${f.name}: this PDF is damaged or password-protected. Remove the password first, then redact it.`); }
  };
  const frac = (e: React.MouseEvent) => {
    const r = boxRef.current!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  };
  return <Shell title="Redact PDF Online Free – Hide Sensitive Text | ToolsCresta" h1="Redact PDF Online Free" path="/redact-pdf"
    badge="Redact PDF • Files Stay on Your Device"
    intro="Redact a PDF in your browser — draw black boxes over names, numbers or any sensitive part, and the hidden text is truly removed. No sign up, file never uploaded."
    howHeading="How to Redact a PDF"
    howText="Select your PDF, drag black boxes over everything that must stay hidden on each page, then click Redact and download. Redacted pages are flattened into images with the boxes burned in, so the hidden words cannot be selected, searched or recovered from the file — unlike simply drawing a rectangle in an editor. Everything runs in your browser, which matters for ID cards, bank statements and contracts. Honest limit: text on redacted pages is no longer selectable; other pages stay normal. Password-protected PDFs must be unlocked first."
    uses={[['ID & Bank Documents', 'Hide CNIC, account and card numbers before sharing.'], ['Contracts', 'Remove prices or names from shared copies.'], ['Privacy', 'Black out addresses and phone numbers in screenshots of documents.']]}>
    {!file && <Upload label="Click to select or drag & drop your PDF file" hint={pdfHint} accept=".pdf,application/pdf" onFile={onFile} />}
    {file && preview && <>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="font-semibold text-slate-700">{file.name} — page {page} of {pageCount}</span>
        <button type="button" className="rounded-lg border border-slate-300 px-3 py-1" disabled={page <= 1}
          onClick={async () => { const p = page - 1; setPage(p); await showPage(file.bytes, p); }}>Previous</button>
        <button type="button" className="rounded-lg border border-slate-300 px-3 py-1" disabled={page >= pageCount}
          onClick={async () => { const p = page + 1; setPage(p); await showPage(file.bytes, p); }}>Next</button>
        <span className="text-xs text-slate-500">Drag on the page to draw a black box. Boxes: {boxes.length}</span>
        {!!boxes.length && <button type="button" className="underline text-xs" onClick={() => setBoxes(boxes.slice(0, -1))}>Undo last box</button>}
      </div>
      <div ref={boxRef} className="relative select-none border border-slate-300 rounded-xl overflow-hidden cursor-crosshair touch-none"
        onMouseDown={e => setDrag(frac(e))}
        onMouseMove={e => { if (!drag) return; const p = frac(e); setCur({ page, x: Math.min(drag.x, p.x), y: Math.min(drag.y, p.y), w: Math.abs(p.x - drag.x), h: Math.abs(p.y - drag.y) }); }}
        onMouseUp={() => { if (cur && cur.w > 0.01 && cur.h > 0.005) setBoxes([...boxes, cur]); setDrag(null); setCur(null); }}>
        <img src={preview} alt={`Preview of page ${page}`} className="w-full block" draggable={false} />
        {[...boxes.filter(b => b.page === page), ...(cur ? [cur] : [])].map((b, i) => (
          <div key={i} className="absolute bg-black" style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` }} />))}
      </div>
      <button type="button" className={btn} disabled={t.busy || !boxes.length}
        onClick={() => t.run(p => redactPdf(file.name, file.bytes, boxes, p))}>
        <Download className="h-4 w-4" /><span>Redact and Download</span></button>
    </>}
    <Status {...t} onReset={() => { t.reset(); setFile(null); setPreview(null); setBoxes([]); }} />
  </Shell>;
};
