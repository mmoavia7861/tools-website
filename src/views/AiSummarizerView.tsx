import React, { useState } from 'react';
import { CheckCircle2, Copy, Download, Sparkles } from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { AdSlot } from '../components/AdSlot';
import { ToolUnavailable } from '../components/ToolUnavailable';
import { TOOL_SUMMARIZER_ENABLED } from '../data/toolFlags';
import {
  AI_SUMMARIZER_DAILY_LIMIT, AI_SUMMARIZER_MAX_CHARS, AI_SUMMARIZER_MAX_PAGES,
  countWords, summaryExcerpts, type AiPdfDocument,
} from '../utils/aiPdf';
import {
  AiNotice, AiPrivacyNote, LanguagePicker, PdfPicker, pillClass, useAiRequest,
  type AiLanguage,
} from './AiToolShared';

type Length = 'short' | 'medium' | 'detailed';
type Style = 'paragraph' | 'bullets' | 'simple';
const LENGTHS: { value: Length; label: string }[] = [
  { value: 'short', label: 'Short' }, { value: 'medium', label: 'Medium' }, { value: 'detailed', label: 'Detailed' },
];
const STYLES: { value: Style; label: string }[] = [
  { value: 'paragraph', label: 'Paragraph' }, { value: 'bullets', label: 'Bullet points' }, { value: 'simple', label: 'Simple words' },
];

export const AiSummarizerView: React.FC = () => {
  const [source, setSource] = useState<'text' | 'pdf'>('text');
  const [text, setText] = useState('');
  const [doc, setDoc] = useState<AiPdfDocument | null>(null);
  const [length, setLength] = useState<Length>('short');
  const [style, setStyle] = useState<Style>('paragraph');
  const [language, setLanguage] = useState<AiLanguage>('auto');
  const [summary, setSummary] = useState('');
  const [summaryNote, setSummaryNote] = useState('');
  const [inputWords, setInputWords] = useState(0);
  const [copied, setCopied] = useState(false);
  const { askAi, busy, error, setError, remaining, verification } = useAiRequest('/api/ai/summarize');

  if (!TOOL_SUMMARIZER_ENABLED) return <ToolUnavailable name="AI Summarizer" />;

  const summarize = async () => {
    setCopied(false);
    if (source === 'text') {
      const trimmed = text.trim();
      if (trimmed.length < 100) { setError('Please paste a longer text to summarize (at least a short paragraph).'); return; }
      setInputWords(countWords(trimmed));
      const reply = await askAi({ mode: 'summarize', source: 'text', text: trimmed.slice(0, AI_SUMMARIZER_MAX_CHARS), length, style, language });
      if (reply) { setSummary(reply); setSummaryNote('Summarized from your pasted text only — nothing outside it was added.'); }
      return;
    }
    if (!doc || doc.scanned) { setError('Select a PDF with selectable text first. Scanned PDFs need the free OCR PDF tool first.'); return; }
    const excerpts = summaryExcerpts(doc.pages, AI_SUMMARIZER_MAX_CHARS);
    setInputWords(countWords(doc.pages.map(p => p.text).join(' ')));
    const reply = await askAi({ mode: 'summarize', source: 'pdf', text: excerpts.text, length, style, language });
    if (reply) {
      setSummary(reply);
      setSummaryNote(excerpts.complete
        ? `Summarized from all ${doc.pageCount} ${doc.pageCount === 1 ? 'page' : 'pages'}.`
        : `Long document: summarized from excerpts across ${excerpts.pagesUsed.length} of ${doc.pageCount} pages (start, middle and end), so details between excerpts may be missed.`);
    }
  };

  const copySummary = async () => {
    try { await navigator.clipboard.writeText(summary); setCopied(true); }
    catch { setError('Copy was blocked by the browser. Use Download summary (.txt) instead.'); }
  };
  const downloadSummary = () => {
    const url = URL.createObjectURL(new Blob([summary + '\n'], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = (doc?.name.replace(/\.pdf$/i, '') || 'text') + '-summary.txt';
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  };

  return (<>
    <SEOHead title="AI Summarizer Online Free — Text & PDF | ToolsCresta" description="Summarize long text and PDFs free with AI. Short, bullet or simple summaries in seconds. 5 free summaries a day, no sign up." canonicalPath="/ai-summarizer" jsonLd={{ '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'ToolsCresta AI Summarizer Online Free', applicationCategory: 'BusinessApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } }} />
    <div className="py-10 pb-28 bg-[#F8FAFC]"><div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
      <div className="text-center max-w-2xl mx-auto mb-10">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200/80 mb-3"><Sparkles className="h-3.5 w-3.5" /><span>Free AI • Text or PDF • No Sign Up</span></div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">AI Summarizer Online Free</h1>
        <p className="mt-3 text-sm sm:text-base text-slate-600">Paste long text or select a PDF and get a short, medium or detailed summary — in paragraphs, bullet points or simple words, in the language of your input. {AI_SUMMARIZER_DAILY_LIMIT} free summaries a day.</p>
      </div>
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 sm:p-10 space-y-6">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Summarize text or PDF">
          <button type="button" aria-pressed={source === 'text'} onClick={() => setSource('text')} className={pillClass(source === 'text')}>Paste text</button>
          <button type="button" aria-pressed={source === 'pdf'} onClick={() => setSource('pdf')} className={pillClass(source === 'pdf')}>PDF file</button>
        </div>
        {source === 'text' ? (
          <div>
            <label htmlFor="summarizer-text" className="text-xs font-semibold text-slate-700">Text to summarize</label>
            <textarea id="summarizer-text" value={text} rows={10}
              onChange={e => setText(e.target.value.slice(0, AI_SUMMARIZER_MAX_CHARS))}
              placeholder="Paste the article, notes or report here…"
              className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none" />
            <p className="mt-1 text-xs text-slate-500">{text.length.toLocaleString()} / {AI_SUMMARIZER_MAX_CHARS.toLocaleString()} characters · {countWords(text).toLocaleString()} words. Only this text is sent to the AI; ToolsCresta does not store it.</p>
          </div>
        ) : (
          <PdfPicker maxPages={AI_SUMMARIZER_MAX_PAGES} label="Select a PDF file to summarize"
            onDoc={(d) => { setDoc(d); setSummary(''); }} onError={setError} />
        )}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-700">Summary length</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Summary length">
            {LENGTHS.map(l => <button key={l.value} type="button" disabled={busy} aria-pressed={length === l.value} onClick={() => setLength(l.value)} className={pillClass(length === l.value)}>{l.label}</button>)}
          </div>
          <p className="text-xs font-semibold text-slate-700">Style</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Summary style">
            {STYLES.map(s => <button key={s.value} type="button" disabled={busy} aria-pressed={style === s.value} onClick={() => setStyle(s.value)} className={pillClass(style === s.value)}>{s.label}</button>)}
          </div>
        </div>
        <LanguagePicker value={language} onChange={setLanguage} disabled={busy} />
        {verification}
        <button type="button" disabled={busy} onClick={() => void summarize()} className="w-full flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 px-6 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">
          <Sparkles className="h-4 w-4" /><span>{busy ? 'AI is reading…' : summary ? 'Summarize again' : 'Summarize'}</span>
        </button>
        {remaining !== null && <p className="text-xs text-emerald-700">Free summaries left today: {remaining}</p>}
        {summary && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 space-y-4">
            <div className="flex items-center gap-2 text-emerald-700 text-sm font-bold"><CheckCircle2 className="h-5 w-5 text-emerald-600" /><span>Summary ready{inputWords ? ` — ${inputWords.toLocaleString()} words → ${countWords(summary).toLocaleString()} words` : ''}</span></div>
            <div className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-800">{summary}</div>
            <p className="text-xs text-slate-500">{summaryNote} This is an AI summary, not a replacement for the original — read the original before important decisions.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => void copySummary()} className={pillClass(false)}><span className="inline-flex items-center gap-1.5"><Copy className="h-4 w-4" />{copied ? 'Copied' : 'Copy summary'}</span></button>
              <button type="button" onClick={downloadSummary} className={pillClass(false)}><span className="inline-flex items-center gap-1.5"><Download className="h-4 w-4" />Download summary (.txt)</span></button>
            </div>
          </div>
        )}
        <AiPrivacyNote>Your text is sent to the AI service only to make the summary; a PDF file itself stays on your device and only its extracted text excerpts are sent. ToolsCresta does not store your text, and there is no sign up. Scanned PDFs need the free <a className="font-semibold text-emerald-700 underline" href="/ocr-pdf/">OCR PDF</a> tool first. Need to ask questions instead? Use <a className="font-semibold text-emerald-700 underline" href="/chat-with-pdf/">Chat with PDF</a>.</AiPrivacyNote>
        <AiNotice error={error} title="AI Summarizer Notice" />
      </div>
      <div className="mt-12"><AdSlot slotId="ai-summarizer-page-bottom" format="horizontal" /></div>
    </div></div>
  </>);
};
