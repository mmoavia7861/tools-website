import React, { useRef, useState } from 'react';
import { Presentation, FileDown, Images, UploadCloud, Download, AlertCircle, CheckCircle2, RotateCcw, ShieldCheck } from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { AdSlot } from '../components/AdSlot';
import { formatBytes } from '../utils/pdf';
import {
  convertPdfToPowerpoint, convertPowerpointToPdf, extractImagesFromPdf,
  type PdfToPptxResult, type PptxToPdfResult, type ExtractImagesResult
} from '../utils/pptTools';

function save(data: Uint8Array, fileName: string, type: string) {
  const blob = new Blob([data as unknown as BlobPart], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = fileName;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

interface ShellProps {
  title: string; description: string; canonicalPath: string; appName: string;
  badge: string; h1: string; intro: string; accept: string; ariaLabel: string;
  uploadTitle: string; uploadHint: string; privacyNote: string; progressLabel: string;
  howHeading: string; howText: string;
  uses: [string, string][];
  children: React.ReactNode;
  onFile: (file: File) => void;
  busy: boolean; progress: number; error: string | null;
  resultNode: React.ReactNode; onReset: () => void;
}

const Shell: React.FC<ShellProps> = props => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  return (
    <>
      <SEOHead title={props.title} description={props.description} canonicalPath={props.canonicalPath}
        jsonLd={{ '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: props.appName, applicationCategory: 'UtilityApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } }} />
      <div className="py-10 pb-28 bg-[#F8FAFC]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200/80 mb-3">
              <Presentation className="h-3.5 w-3.5" /><span>{props.badge}</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{props.h1}</h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600">{props.intro}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 sm:p-10 space-y-6">
            {props.children}
            <div
              onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) props.onFile(f); }}
              onDragOver={e => e.preventDefault()}
              onClick={() => fileInputRef.current?.click()}
              className="cursor-pointer border-2 border-dashed border-slate-300 rounded-2xl p-10 text-center hover:border-emerald-500 hover:bg-emerald-50/20 transition group">
              <input ref={fileInputRef} type="file" accept={props.accept} className="hidden" aria-label={props.ariaLabel}
                onChange={e => { const f = e.target.files?.[0]; if (f) props.onFile(f); e.target.value = ''; }} />
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 group-hover:scale-105 transition">
                <UploadCloud className="h-8 w-8" />
              </div>
              <h2 className="mt-4 text-base font-bold text-slate-900">{props.uploadTitle}</h2>
              <p className="mt-1 text-xs text-slate-500">{props.uploadHint}</p>
            </div>
            {props.busy && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-700">{props.progressLabel} ({props.progress}%)...</p>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuenow={props.progress} aria-valuemin={0} aria-valuemax={100} aria-label="Conversion progress">
                  <div className="h-full bg-emerald-600 transition-all" style={{ width: `${props.progress}%` }} />
                </div>
              </div>
            )}
            <p className="flex items-center gap-2 text-xs text-slate-700 font-medium">
              <ShieldCheck className="h-4 w-4 text-emerald-600" /><span>{props.privacyNote}</span>
            </p>
            {props.error && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                <div><p className="font-semibold">Notice</p><p className="mt-0.5">{props.error}</p></div>
              </div>
            )}
            {props.resultNode}
          </div>
          <div className="mt-12"><AdSlot slotId={`${props.canonicalPath.slice(1)}-page-bottom`} format="horizontal" /></div>
          <div className="mt-16 bg-white rounded-2xl border border-slate-200/90 p-8 sm:p-12 space-y-8">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">{props.howHeading}</h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{props.howText}</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-100">
              {props.uses.map(([h, t]) => (
                <div key={h}><h3 className="font-semibold text-slate-900 text-sm">{h}</h3>
                  <p className="mt-1 text-xs text-slate-500 leading-relaxed">{t}</p></div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

function ResultBox({ summary, children, onReset }: { summary: string; children: React.ReactNode; onReset: () => void }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 sm:p-8 space-y-5">
      <div className="flex items-center gap-2 text-emerald-700 text-sm font-bold">
        <CheckCircle2 className="h-5 w-5 text-emerald-600" /><span>{summary}</span>
      </div>
      <div className="flex flex-col sm:flex-row gap-3">
        {children}
        <button type="button" onClick={onReset} className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 transition flex items-center justify-center gap-1.5">
          <RotateCcw className="h-3.5 w-3.5" /><span>Convert Another File</span>
        </button>
      </div>
    </div>
  );
}

const downloadBtn = 'flex-1 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 px-6 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 transition';

export const PdfToPowerpointView: React.FC = () => {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [withText, setWithText] = useState(true);
  const [result, setResult] = useState<PdfToPptxResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const onFile = async (file: File) => {
    setError(null); setResult(null); setBusy(true); setProgress(0);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      setResult(await convertPdfToPowerpoint(file.name, bytes, withText, (d, t) => setProgress(Math.round(d / t * 100))));
    } catch (err) { setError(err instanceof Error ? err.message : `${file.name}: could not be converted.`); }
    finally { setBusy(false); }
  };
  return (
    <Shell
      title="PDF to PowerPoint Converter Online Free | ToolsCresta"
      description="PDF to PowerPoint converter online free: turn PDF pages into PowerPoint slides in your browser, with editable page text. No sign up, file never uploaded."
      canonicalPath="/pdf-to-powerpoint" appName="ToolsCresta PDF to PowerPoint Converter Online Free"
      badge="PDF to PPTX • Files Stay on Your Device"
      h1="PDF to PowerPoint Converter Online Free"
      intro="Turn a PDF into a PowerPoint presentation — every page becomes a slide that looks exactly like the original, with the page text added as an editable text box. No sign up, no watermark, nothing uploaded."
      accept=".pdf,application/pdf" ariaLabel="Select a PDF file to convert to PowerPoint"
      uploadTitle="Click to select or drag & drop your PDF file"
      uploadHint="One PDF up to 25 MB and 200 pages. Converted in your browser — nothing is uploaded."
      privacyNote="On-device browser conversion — your PDF never leaves this device. Slides are page images, so layout is exact; text is editable in the side text box."
      progressLabel="Converting PDF to PowerPoint"
      howHeading="How to Convert PDF to PowerPoint"
      howText="Select your PDF and every page is rendered as a slide image that matches the original layout exactly. With the editable-text option on, the page's selectable text is also placed in a text box beside the image so you can copy and edit it in PowerPoint. Everything runs in your browser. Honest limit: the slide itself is an image, so words inside it cannot be edited directly — use the text box, or our PDF to Word tool for fully editable documents. Password-protected PDFs must be unlocked first."
      uses={[['Present a Report', 'Turn a PDF report or assignment into slides you can present in class or a meeting.'],
        ['Reuse Old Slides', 'A PDF export of an old presentation becomes a .pptx again, page for page.'],
        ['Private by Design', 'Business PDFs stay on your device; conversion never touches a server.']]}
      onFile={onFile} busy={busy} progress={progress} error={error}
      onReset={() => { setResult(null); setError(null); setProgress(0); }}
      resultNode={result && (
        <ResultBox summary={`PowerPoint ready — ${result.slideCount} ${result.slideCount === 1 ? 'slide' : 'slides'}, ${formatBytes(result.data.byteLength)}`}
          onReset={() => { setResult(null); setError(null); }}>
          <button type="button" className={downloadBtn} onClick={() => save(result.data, result.fileName, 'application/vnd.openxmlformats-officedocument.presentationml.presentation')}>
            <Download className="h-4 w-4" /><span>Download PowerPoint (.pptx)</span>
          </button>
        </ResultBox>
      )}>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Slide text option">
        <span className="text-xs font-semibold text-slate-700">Slides:</span>
        {([true, false] as boolean[]).map(option => (
          <button key={String(option)} type="button" onClick={() => setWithText(option)} aria-pressed={withText === option}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${withText === option ? 'bg-emerald-600 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}>
            {option ? 'Page image + editable text' : 'Full-page image only'}
          </button>
        ))}
      </div>
    </Shell>
  );
};

export const PowerpointToPdfView: React.FC = () => {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<PptxToPdfResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const onFile = async (file: File) => {
    setError(null); setResult(null); setBusy(true); setProgress(0);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      setResult(await convertPowerpointToPdf(file.name, bytes, (d, t) => setProgress(Math.round(d / t * 100))));
    } catch (err) { setError(err instanceof Error ? err.message : `${file.name}: could not be converted.`); }
    finally { setBusy(false); }
  };
  return (
    <Shell
      title="PowerPoint to PDF Converter Online Free | ToolsCresta"
      description="PowerPoint to PDF converter online free: convert PPTX slides to a PDF in your browser with text and pictures. No sign up, file never uploaded."
      canonicalPath="/powerpoint-to-pdf" appName="ToolsCresta PowerPoint to PDF Converter Online Free"
      badge="PPTX to PDF • Files Stay on Your Device"
      h1="PowerPoint to PDF Converter Online Free"
      intro="Convert a PowerPoint presentation into a PDF you can share anywhere — slide text and pictures, one page per slide. No sign up, no watermark, and your presentation is never uploaded."
      accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation" ariaLabel="Select a PowerPoint file to convert to PDF"
      uploadTitle="Click to select or drag & drop your PowerPoint file"
      uploadHint="One .pptx file up to 25 MB and 200 slides. Converted in your browser — nothing is uploaded."
      privacyNote="On-device browser conversion — your presentation never leaves this device. Text and JPG/PNG pictures are kept; animations, charts and exact slide design are not reproduced."
      progressLabel="Converting PowerPoint to PDF"
      howHeading="How to Convert PowerPoint to PDF"
      howText="Select your .pptx file and each slide becomes a 16:9 PDF page with its title, body text and JPG/PNG pictures, plus a page number. Everything runs in your browser, so nothing is uploaded. Honest limits: this is a clean reading copy, not a pixel-perfect render — animations, transitions, charts, SmartArt and exact fonts or background design are not reproduced. Old .ppt files must be saved as .pptx in PowerPoint first."
      uses={[['Share Slides Safely', 'Send a PDF of your slides so the layout cannot shift on someone else\'s computer.'],
        ['Print Handouts', 'Turn a presentation into printable PDF pages for class or a meeting.'],
        ['Private by Design', 'Company presentations stay on your device; conversion never touches a server.']]}
      onFile={onFile} busy={busy} progress={progress} error={error}
      onReset={() => { setResult(null); setError(null); setProgress(0); }}
      resultNode={result && (
        <ResultBox summary={`PDF ready — ${result.slideCount} ${result.slideCount === 1 ? 'slide' : 'slides'}, ${formatBytes(result.data.byteLength)}`}
          onReset={() => { setResult(null); setError(null); }}>
          <button type="button" className={downloadBtn} onClick={() => save(result.data, result.fileName, 'application/pdf')}>
            <FileDown className="h-4 w-4" /><span>Download PDF</span>
          </button>
        </ResultBox>
      )}>
      <span />
    </Shell>
  );
};

export const ExtractImagesView: React.FC = () => {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ExtractImagesResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const onFile = async (file: File) => {
    setError(null); setResult(null); setBusy(true); setProgress(0);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      setResult(await extractImagesFromPdf(file.name, bytes, (d, t) => setProgress(Math.round(d / t * 100))));
    } catch (err) { setError(err instanceof Error ? err.message : `${file.name}: images could not be extracted.`); }
    finally { setBusy(false); }
  };
  return (
    <Shell
      title="Extract Images from PDF Online Free | ToolsCresta"
      description="Extract images from PDF online free: pull embedded photos and pictures out of a PDF at full stored resolution in your browser. No sign up, file never uploaded."
      canonicalPath="/extract-images-from-pdf" appName="ToolsCresta Extract Images from PDF Online Free"
      badge="PDF Images • Files Stay on Your Device"
      h1="Extract Images from PDF Online Free"
      intro="Pull the photos and pictures embedded inside a PDF out as PNG files, at the resolution they were stored — not screenshots. No sign up, no watermark, and your PDF is never uploaded."
      accept=".pdf,application/pdf" ariaLabel="Select a PDF file to extract images from"
      uploadTitle="Click to select or drag & drop your PDF file"
      uploadHint="One PDF up to 25 MB and 200 pages. Extracted in your browser — nothing is uploaded."
      privacyNote="On-device browser extraction — your PDF never leaves this device. Images come out at stored resolution as PNG."
      progressLabel="Extracting images from PDF"
      howHeading="How to Extract Images from a PDF"
      howText="Select your PDF and every embedded image is pulled out at its stored resolution and saved as a PNG — download them one by one or all together in a ZIP. Everything runs in your browser. Honest limits: tiny spacers and masks are skipped, and vector drawings are not images so they do not come out. If a page is one scanned picture, use PDF to JPG to save the whole page instead. Password-protected PDFs must be unlocked first."
      uses={[['Reuse Photos', 'Get the original photos back out of a catalogue, report or assignment PDF.'],
        ['Save Diagrams', 'Extract charts and diagrams as PNG files for your own documents.'],
        ['Private by Design', 'Personal PDFs stay on your device; extraction never touches a server.']]}
      onFile={onFile} busy={busy} progress={progress} error={error}
      onReset={() => { setResult(null); setError(null); setProgress(0); }}
      resultNode={result && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2 text-emerald-700 text-sm font-bold">
            <Images className="h-5 w-5 text-emerald-600" />
            <span>{result.images.length} {result.images.length === 1 ? 'image' : 'images'} extracted</span>
          </div>
          <ul className="space-y-2 text-xs text-slate-700">
            {result.images.map(img => (
              <li key={img.name} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
                <span>{img.name} — page {img.page}, {img.width}×{img.height}, {formatBytes(img.data.byteLength)}</span>
                <button type="button" className="font-semibold text-emerald-700 hover:underline"
                  onClick={() => save(img.data, img.name, 'image/png')}>Download</button>
              </li>
            ))}
          </ul>
          <div className="flex flex-col sm:flex-row gap-3">
            {result.zipData && (
              <button type="button" className={downloadBtn} onClick={() => save(result.zipData!, result.zipName, 'application/zip')}>
                <Download className="h-4 w-4" /><span>Download All (ZIP)</span>
              </button>
            )}
            <button type="button" onClick={() => { setResult(null); setError(null); }}
              className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 transition flex items-center justify-center gap-1.5">
              <RotateCcw className="h-3.5 w-3.5" /><span>Extract Another File</span>
            </button>
          </div>
        </div>
      )}>
      <span />
    </Shell>
  );
};
