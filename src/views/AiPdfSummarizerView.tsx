import React, { useRef, useState } from 'react';
import {
  AlertCircle, CheckCircle2, Copy, Download, FileText, ListChecks,
  MessageCircleQuestion, RotateCcw, Send, ShieldCheck, Sparkles, UploadCloud,
} from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { AdSlot } from '../components/AdSlot';
import { TurnstileBox } from '../invitation/TurnstileBox';
import { formatBytes } from '../utils/pdf';
import {
  AI_PDF_DAILY_LIMIT, chatExcerpts, extractPdfText, summaryExcerpts,
  type AiPdfDocument,
} from '../utils/aiPdf';

type Mode = 'summarize' | 'chat';
type Style = 'short' | 'detailed' | 'bullets';
type Language = 'auto' | 'english' | 'urdu' | 'roman-urdu';
type Message = { role: 'user' | 'model'; text: string };

const STYLES: { value: Style; label: string; hint: string }[] = [
  { value: 'short', label: 'Short summary', hint: 'Overview + key points' },
  { value: 'detailed', label: 'Detailed summary', hint: 'Sections, numbers, takeaways' },
  { value: 'bullets', label: 'Bullet points', hint: '8–12 clear facts' },
];
const LANGUAGES: { value: Language; label: string }[] = [
  { value: 'auto', label: 'Same as document' },
  { value: 'english', label: 'English' },
  { value: 'urdu', label: 'Urdu' },
  { value: 'roman-urdu', label: 'Roman Urdu' },
];
const SUGGESTED = [
  'What is this document about?',
  'What are the most important numbers and dates?',
  'What should I do next according to this document?',
];

export const AiPdfSummarizerView: React.FC = () => {
  const [doc, setDoc] = useState<AiPdfDocument | null>(null);
  const [fileSize, setFileSize] = useState(0);
  const [mode, setMode] = useState<Mode>('summarize');
  const [style, setStyle] = useState<Style>('short');
  const [language, setLanguage] = useState<Language>('auto');
  const [summary, setSummary] = useState('');
  const [summaryNote, setSummaryNote] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState('');
  const [remaining, setRemaining] = useState<number | null>(null);
  const [token, setToken] = useState('');
  const [verifyKey, setVerifyKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const addFile = async (f: File) => {
    setError(null); setSummary(''); setMessages([]); setCopied(false); setBusy(true);
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      setFileSize(bytes.byteLength);
      const extracted = await extractPdfText(f.name, bytes, (page, total) =>
        setReading(`Reading text in your browser… page ${page} of ${total}`));
      setDoc(extracted);
      if (extracted.scanned) {
        setError('This PDF has almost no selectable text — it looks like a scan. AI cannot read page pictures. Run it through the free OCR PDF tool first to make it searchable, then summarize that PDF here.');
      }
    } catch (e) {
      setDoc(null);
      setError(e instanceof Error ? e.message : `${f.name}: could not be opened.`);
    } finally {
      setReading('');
      setBusy(false);
    }
  };

  const askAi = async (payload: Record<string, unknown>): Promise<string | null> => {
    if (!token) {
      setError('Please complete the verification first, then try again — your document and question are safe.');
      return null;
    }
    setBusy(true); setError(null);
    try {
      const response = await fetch('/api/pdf-ai', {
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
      setError('Connection problem — please check your internet and try again. Your document is still loaded.');
      return null;
    } finally {
      setBusy(false);
      setToken('');
      setVerifyKey(k => k + 1); // fresh Turnstile token for the next request
    }
  };

  const summarize = async () => {
    if (!doc || doc.scanned) return;
    const excerpts = summaryExcerpts(doc.pages);
    const reply = await askAi({ mode: 'summarize', text: excerpts.text, style, language });
    if (reply) {
      setSummary(reply);
      setSummaryNote(excerpts.complete
        ? `Summarized from all ${doc.pageCount} ${doc.pageCount === 1 ? 'page' : 'pages'}.`
        : `Long document: summarized from excerpts across ${excerpts.pagesUsed.length} of ${doc.pageCount} pages (start, middle and end), so details between excerpts may be missed.`);
    }
  };

  const askQuestion = async (raw: string) => {
    const q = raw.trim().slice(0, 500);
    if (!doc || doc.scanned || !q || busy) return;
    const excerpts = chatExcerpts(doc.pages, q);
    const history = messages.slice(-6);
    setMessages(prev => [...prev, { role: 'user', text: q }]);
    setQuestion('');
    const reply = await askAi({ mode: 'chat', text: excerpts.text, question: q, history, language });
    if (reply) {
      setMessages(prev => [...prev, { role: 'model', text: reply }]);
    } else {
      setQuestion(q); // keep the question so nothing typed is lost
    }
  };

  const copySummary = async () => {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
    } catch {
      setError('Copy was blocked by the browser. Use Download summary (.txt) instead.');
    }
  };

  const downloadSummary = () => {
    const url = URL.createObjectURL(new Blob([summary + '\n'], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = (doc?.name.replace(/\.pdf$/i, '') || 'document') + '-summary.txt';
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  };

  const reset = () => {
    setDoc(null); setSummary(''); setMessages([]); setError(null); setCopied(false);
  };

  const pill = (active: boolean) =>
    `min-h-11 rounded-lg px-3 py-2 text-xs font-semibold disabled:opacity-60 ${active
      ? 'bg-emerald-600 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:border-emerald-500'}`;

  return (<>
    <SEOHead title="AI PDF Summarizer Online Free – Chat with PDF | ToolsCresta" description="AI PDF summarizer online free: summarize a PDF or chat with it, answers cite the page. English, Urdu or Roman Urdu. No sign up, 10 free AI requests a day." canonicalPath="/ai-pdf-summarizer" jsonLd={{ '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'ToolsCresta AI PDF Summarizer Online Free', applicationCategory: 'BusinessApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } }} />
    <div className="py-10 pb-28 bg-[#F8FAFC]"><div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
      <div className="text-center max-w-2xl mx-auto mb-10">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200/80 mb-3"><Sparkles className="h-3.5 w-3.5" /><span>Free AI • Answers Cite the Page • No Sign Up</span></div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">AI PDF Summarizer Online Free</h1>
        <p className="mt-3 text-sm sm:text-base text-slate-600">Summarize a long PDF in seconds, or chat with it — ask questions and get answers from the document itself, with the page number for every important fact.</p>
      </div>
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 sm:p-10 space-y-6">
        <div onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) addFile(f); }} onDragOver={e => e.preventDefault()} onClick={() => fileRef.current?.click()} className="cursor-pointer border-2 border-dashed border-slate-300 rounded-2xl p-10 text-center hover:border-emerald-500 hover:bg-emerald-50/20 transition group">
          <input ref={fileRef} type="file" accept=".pdf,application/pdf" className="hidden" aria-label="Select a PDF file to summarize" onChange={e => { const f = e.target.files?.[0]; if (f) addFile(f); e.target.value = ''; }} />
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 group-hover:scale-105 transition"><UploadCloud className="h-8 w-8" /></div>
          <h2 className="mt-4 text-base font-bold text-slate-900">Click to select or drag &amp; drop your PDF</h2>
          <p className="mt-1 text-xs text-slate-500">One PDF up to 25 MB and 100 pages. Text is read in your browser; only the excerpts needed for your summary or question are sent to the AI, and ToolsCresta does not store them. {AI_PDF_DAILY_LIMIT} free AI requests per day.</p>
        </div>

        {reading && <p className="text-xs font-medium text-slate-700" role="status" aria-live="polite">{reading}</p>}
        {doc && (
          <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-700">
            <span className="inline-flex items-center gap-1.5"><FileText className="h-4 w-4 text-emerald-600" />{doc.name} — {doc.pageCount} {doc.pageCount === 1 ? 'page' : 'pages'}, {formatBytes(fileSize)}, {doc.totalChars.toLocaleString()} characters of text</span>
            <button type="button" onClick={reset} className="inline-flex min-h-11 items-center gap-1 font-semibold text-slate-500 hover:text-slate-800"><RotateCcw className="h-3.5 w-3.5" />Use a different PDF</button>
            {remaining !== null && <span className="text-emerald-700">Free AI requests left today: {remaining}</span>}
          </div>
        )}

        {doc && !doc.scanned && (<>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Choose summarize or chat">
            <button type="button" aria-pressed={mode === 'summarize'} onClick={() => setMode('summarize')} className={pill(mode === 'summarize')}>
              <span className="inline-flex items-center gap-1.5"><ListChecks className="h-4 w-4" />Summarize</span>
            </button>
            <button type="button" aria-pressed={mode === 'chat'} onClick={() => setMode('chat')} className={pill(mode === 'chat')}>
              <span className="inline-flex items-center gap-1.5"><MessageCircleQuestion className="h-4 w-4" />Chat with PDF</span>
            </button>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-700" id="ai-pdf-language-label">Answer language</p>
            <div className="flex flex-wrap gap-2" role="group" aria-labelledby="ai-pdf-language-label">
              {LANGUAGES.map(l => (
                <button key={l.value} type="button" disabled={busy} onClick={() => setLanguage(l.value)} aria-pressed={language === l.value} className={pill(language === l.value)}>{l.label}</button>
              ))}
            </div>
          </div>

          {mode === 'summarize' && (<>
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700" id="ai-pdf-style-label">Summary style</p>
              <div className="flex flex-wrap gap-2" role="group" aria-labelledby="ai-pdf-style-label">
                {STYLES.map(s => (
                  <button key={s.value} type="button" disabled={busy} onClick={() => setStyle(s.value)} aria-pressed={style === s.value} className={pill(style === s.value)}>{s.label} — {s.hint}</button>
                ))}
              </div>
            </div>
            <button type="button" disabled={busy} onClick={summarize} className="w-full flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 px-6 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">
              <Sparkles className="h-4 w-4" /><span>{busy ? 'AI is reading your document…' : summary ? 'Summarize again' : 'Summarize PDF'}</span>
            </button>
            {summary && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 space-y-4">
                <div className="flex items-center gap-2 text-emerald-700 text-sm font-bold"><CheckCircle2 className="h-5 w-5 text-emerald-600" /><span>Summary ready</span></div>
                <div className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-800">{summary}</div>
                {summaryNote && <p className="text-xs text-slate-500">{summaryNote} AI can make mistakes — check important facts against the cited pages.</p>}
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={copySummary} className={pill(false)}><span className="inline-flex items-center gap-1.5"><Copy className="h-4 w-4" />{copied ? 'Copied' : 'Copy summary'}</span></button>
                  <button type="button" onClick={downloadSummary} className={pill(false)}><span className="inline-flex items-center gap-1.5"><Download className="h-4 w-4" />Download summary (.txt)</span></button>
                </div>
              </div>
            )}
          </>)}

          {mode === 'chat' && (<>
            {messages.length === 0 && (
              <div className="flex flex-wrap gap-2">
                {SUGGESTED.map(s => (
                  <button key={s} type="button" disabled={busy} onClick={() => askQuestion(s)} className={pill(false)}>{s}</button>
                ))}
              </div>
            )}
            {messages.length > 0 && (
              <div className="space-y-3" aria-live="polite">
                {messages.map((m, i) => (
                  <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                    <div className={`max-w-[93%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-3 text-sm leading-relaxed shadow-sm ${m.role === 'user' ? 'rounded-br-sm bg-emerald-600 text-white' : 'rounded-bl-sm border border-slate-200 bg-white text-slate-800'}`}>{m.text}</div>
                  </div>
                ))}
                {busy && <p className="flex items-center gap-2 text-sm text-slate-500"><Sparkles className="h-4 w-4 animate-pulse" />AI is checking the document…</p>}
              </div>
            )}
            <div className="flex gap-2">
              <input
                value={question}
                onChange={e => setQuestion(e.target.value.slice(0, 500))}
                onKeyDown={e => { if (e.key === 'Enter') askQuestion(question); }}
                placeholder="Ask anything about this PDF…"
                aria-label="Ask a question about this PDF"
                className="min-h-11 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
              />
              <button type="button" disabled={busy || !question.trim()} onClick={() => askQuestion(question)} className="flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">
                <Send className="h-4 w-4" />Ask
              </button>
            </div>
            <p className="text-xs text-slate-500">Answers come only from your document and cite the page, like [p. 3]. If the answer is not in the document, the AI says so instead of guessing.</p>
          </>)}

          <TurnstileBox key={verifyKey} onToken={setToken} />
        </>)}

        <p className="flex items-start gap-2 text-xs text-slate-700 font-medium"><ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" /><span>Your PDF file stays on your device. Only the text excerpts needed for your summary or question are sent to the AI service, ToolsCresta does not store them, and there is no sign up. Scanned PDFs have no selectable text — make them searchable with the free OCR PDF tool first. AI answers can contain mistakes, so verify important facts on the cited page.</span></p>
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 flex items-start gap-2.5" role="alert"><AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" /><div><p className="font-semibold">AI PDF Summarizer Notice</p><p className="mt-0.5">{error}</p></div></div>}
      </div>
      <div className="mt-12"><AdSlot slotId="ai-pdf-summarizer-page-bottom" format="horizontal" /></div>
    </div></div>
  </>);
};
