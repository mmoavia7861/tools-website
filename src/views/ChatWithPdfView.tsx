import React, { useState } from 'react';
import { MessageCircleQuestion, Send, Sparkles } from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { AdSlot } from '../components/AdSlot';
import { ToolUnavailable } from '../components/ToolUnavailable';
import { TOOL_CHAT_PDF_ENABLED } from '../data/toolFlags';
import {
  CHAT_PDF_DAILY_LIMIT, CHAT_PDF_MAX_PAGES, chatExcerpts, type AiPdfDocument,
} from '../utils/aiPdf';
import {
  AiNotice, AiPrivacyNote, LanguagePicker, PdfPicker, pillClass, useAiRequest,
  type AiLanguage,
} from './AiToolShared';

type Message = { role: 'user' | 'model'; text: string };
const SUGGESTED = [
  'Summarize this PDF',
  'What are the key points?',
  'What are the most important numbers and dates?',
];

export const ChatWithPdfView: React.FC = () => {
  const [doc, setDoc] = useState<AiPdfDocument | null>(null);
  const [language, setLanguage] = useState<AiLanguage>('auto');
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState('');
  const { askAi, busy, error, setError, remaining, verification } = useAiRequest('/api/ai/chat-pdf');

  if (!TOOL_CHAT_PDF_ENABLED) return <ToolUnavailable name="Chat with PDF" />;

  const askQuestion = async (raw: string) => {
    const q = raw.trim().slice(0, 500);
    if (!doc || doc.scanned || !q || busy) return;
    const excerpts = chatExcerpts(doc.pages, q);
    const history = messages.slice(-6);
    setMessages(prev => [...prev, { role: 'user', text: q }]);
    setQuestion('');
    const reply = await askAi({ mode: 'chat', text: excerpts.text, question: q, history, language });
    if (reply) setMessages(prev => [...prev, { role: 'model', text: reply }]);
    else setQuestion(q);
  };

  return (<>
    <SEOHead title="Chat with PDF Online Free — Ask Questions | ToolsCresta" description="Upload a PDF and ask questions about it free with AI. Answers come only from your document and cite the page. 10 free questions a day, no sign up." canonicalPath="/chat-with-pdf" jsonLd={{ '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'ToolsCresta Chat with PDF Online Free', applicationCategory: 'BusinessApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } }} />
    <div className="py-10 pb-28 bg-[#F8FAFC]"><div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
      <div className="text-center max-w-2xl mx-auto mb-10">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200/80 mb-3"><MessageCircleQuestion className="h-3.5 w-3.5" /><span>Free AI • Answers Cite the Page • No Sign Up</span></div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Chat with PDF Online Free</h1>
        <p className="mt-3 text-sm sm:text-base text-slate-600">Select a PDF and ask questions about it. Answers come only from your document, with the page number for every important fact — if the answer is not in the PDF, the AI says so. {CHAT_PDF_DAILY_LIMIT} free questions a day.</p>
      </div>
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 sm:p-10 space-y-6">
        <PdfPicker maxPages={CHAT_PDF_MAX_PAGES} label="Select a PDF file to chat with"
          onDoc={(d) => { setDoc(d); setMessages([]); }} onError={setError} />
        {doc && !doc.scanned && (<>
          <LanguagePicker value={language} onChange={setLanguage} disabled={busy} />
          {messages.length === 0 && (
            <div className="flex flex-wrap gap-2">
              {SUGGESTED.map(s => (
                <button key={s} type="button" disabled={busy} onClick={() => void askQuestion(s)} className={pillClass(false)}>{s}</button>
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
          {verification}
          <div className="flex gap-2">
            <input value={question} onChange={e => setQuestion(e.target.value.slice(0, 500))}
              onKeyDown={e => { if (e.key === 'Enter') void askQuestion(question); }}
              placeholder="Ask anything about this PDF…" aria-label="Ask a question about this PDF"
              className="min-h-11 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none" />
            <button type="button" disabled={busy || !question.trim()} onClick={() => void askQuestion(question)}
              className="flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">
              <Send className="h-4 w-4" />Ask
            </button>
          </div>
          {remaining !== null && <p className="text-xs text-emerald-700">Free questions left today: {remaining}</p>}
          <p className="text-xs text-slate-500">Answers come only from your document and cite the page, like [p. 3].</p>
        </>)}
        <AiPrivacyNote>Your PDF file stays on your device. Only the text excerpts needed for your question are sent to the AI service, ToolsCresta does not store them, and the chat history lives only in this page session. Scanned PDFs need the free <a className="font-semibold text-emerald-700 underline" href="/ocr-pdf/">OCR PDF</a> tool first. Want a summary instead? Use the <a className="font-semibold text-emerald-700 underline" href="/ai-summarizer/">AI Summarizer</a>. AI answers can contain mistakes, so verify important facts on the cited page.</AiPrivacyNote>
        <AiNotice error={error} title="Chat with PDF Notice" />
      </div>
      <div className="mt-12"><AdSlot slotId="chat-with-pdf-page-bottom" format="horizontal" /></div>
    </div></div>
  </>);
};
