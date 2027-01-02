import React, { useRef, useState } from 'react';
import { AlertCircle, FileText, RotateCcw, ShieldCheck, UploadCloud } from 'lucide-react';
import { TurnstileBox } from '../invitation/TurnstileBox';
import { formatBytes } from '../utils/pdf';
import { extractPdfText, type AiPdfDocument } from '../utils/aiPdf';

export type AiLanguage = 'auto' | 'english' | 'urdu' | 'roman-urdu';
export const AI_LANGUAGES: { value: AiLanguage; label: string }[] = [
  { value: 'auto', label: 'Same as input' },
  { value: 'english', label: 'English' },
  { value: 'urdu', label: 'Urdu' },
  { value: 'roman-urdu', label: 'Roman Urdu' },
];
export const pillClass = (active: boolean) =>
  `min-h-11 rounded-lg px-3 py-2 text-xs font-semibold disabled:opacity-60 ${active
    ? 'bg-emerald-600 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:border-emerald-500'}`;

/** One AI call through the Worker route: Turnstile token, remaining count. */
export function useAiRequest(route: string) {
  const [token, setToken] = useState('');
  const [verifyKey, setVerifyKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const askAi = async (payload: Record<string, unknown>): Promise<string | null> => {
    if (!token) {
      setError('Please complete the verification first, then try again — your input is safe.');
      return null;
    }
    setBusy(true); setError(null);
    try {
      const response = await fetch(route, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, token }),
      });
      const data = await response.json().catch(() => null);
      if (typeof data?.remaining === 'number') setRemaining(data.remaining);
      if (!response.ok || typeof data?.reply !== 'string') {
        setError(typeof data?.error === 'string' ? data.error
          : 'The AI could not answer right now. Please try again in a moment.');
        return null;
      }
      return data.reply;
    } catch {
      setError('Connection problem — please check your internet and try again. Your input is still here.');
      return null;
    } finally {
      setBusy(false);
      setToken('');
      setVerifyKey(k => k + 1);
    }
  };
  const verification = <TurnstileBox key={verifyKey} onToken={setToken} />;
  return { askAi, busy, error, setError, remaining, verification };
}

export function LanguagePicker({ value, onChange, disabled }: {
  value: AiLanguage; onChange: (v: AiLanguage) => void; disabled: boolean;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-slate-700" id="ai-language-label">Answer language</p>
      <div className="flex flex-wrap gap-2" role="group" aria-labelledby="ai-language-label">
        {AI_LANGUAGES.map(l => (
          <button key={l.value} type="button" disabled={disabled} onClick={() => onChange(l.value)}
            aria-pressed={value === l.value} className={pillClass(value === l.value)}>{l.label}</button>
        ))}
      </div>
    </div>
  );
}

/** PDF picker: text extracted in the browser, file never uploaded. */
export function PdfPicker({ maxPages, label, onDoc, onError }: {
  maxPages: number; label: string;
  onDoc: (doc: AiPdfDocument | null, fileSize: number) => void;
  onError: (message: string | null) => void;
}) {
  const [reading, setReading] = useState('');
  const [doc, setDoc] = useState<AiPdfDocument | null>(null);
  const [fileSize, setFileSize] = useState(0);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const addFile = async (f: File) => {
    onError(null); setDoc(null); onDoc(null, 0);
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      setFileSize(bytes.byteLength);
      const extracted = await extractPdfText(f.name, bytes, (page, total) =>
        setReading(`Reading text in your browser… page ${page} of ${total}`), maxPages);
      setDoc(extracted);
      onDoc(extracted, bytes.byteLength);
      if (extracted.scanned) {
        onError('This PDF has almost no selectable text — it looks like a scan. AI cannot read page pictures. Run it through the free OCR PDF tool first to make it searchable, then try that PDF here.');
      }
    } catch (e) {
      onError(e instanceof Error ? e.message : `${f.name}: could not be opened.`);
    } finally { setReading(''); }
  };
  return (<>
    <div onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) void addFile(f); }}
      onDragOver={e => e.preventDefault()} onClick={() => fileRef.current?.click()}
      className="cursor-pointer border-2 border-dashed border-slate-300 rounded-2xl p-10 text-center hover:border-emerald-500 hover:bg-emerald-50/20 transition group">
      <input ref={fileRef} type="file" accept=".pdf,application/pdf" className="hidden"
        aria-label={label}
        onChange={e => { const f = e.target.files?.[0]; if (f) void addFile(f); e.target.value = ''; }} />
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 group-hover:scale-105 transition"><UploadCloud className="h-8 w-8" /></div>
      <h2 className="mt-4 text-base font-bold text-slate-900">Click to select or drag &amp; drop your PDF</h2>
      <p className="mt-1 text-xs text-slate-500">One PDF up to 25 MB and {maxPages} pages. Text is read in your browser; only the excerpts needed are sent to the AI, and ToolsCresta does not store them.</p>
    </div>
    {reading && <p className="text-xs font-medium text-slate-700" role="status" aria-live="polite">{reading}</p>}
    {doc && (
      <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-700">
        <span className="inline-flex items-center gap-1.5"><FileText className="h-4 w-4 text-emerald-600" />{doc.name} — {doc.pageCount} {doc.pageCount === 1 ? 'page' : 'pages'}, {formatBytes(fileSize)}, {doc.totalChars.toLocaleString()} characters of text</span>
        <button type="button" onClick={() => { setDoc(null); onDoc(null, 0); onError(null); }}
          className="inline-flex min-h-11 items-center gap-1 font-semibold text-slate-500 hover:text-slate-800"><RotateCcw className="h-3.5 w-3.5" />Use a different PDF</button>
      </div>
    )}
  </>);
}

export function AiNotice({ error, title }: { error: string | null; title: string }) {
  if (!error) return null;
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 flex items-start gap-2.5" role="alert">
      <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
      <div><p className="font-semibold">{title}</p><p className="mt-0.5">{error}</p></div>
    </div>
  );
}

export function AiPrivacyNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 text-xs text-slate-700 font-medium">
      <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" /><span>{children}</span>
    </p>
  );
}
