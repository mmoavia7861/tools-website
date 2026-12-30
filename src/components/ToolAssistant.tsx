import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Bot, ChevronDown, MessageCircle, Send, Sparkles, X } from 'lucide-react';
import { QUICK_QUESTIONS, suggestTool } from '../utils/toolAssistant';
import { TurnstileBox } from '../invitation/TurnstileBox';

type Link = { title: string; path: string };
type ChatMessage = {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  links?: Link[];
};
const INTRO: ChatMessage = {
  id: 0, role: 'assistant',
  text: 'Assalam o Alaikum! Main ToolsCresta Guide hoon — main sirf ToolsCresta ke tools mein guide karta hoon. Koi bhi tool poochhein, masalan "PDF compress kaise karun?" ya "Is it free?"',
};

/**
 * Ask ToolsCresta: real Gemini guide (Worker /api/chat), strictly scoped
 * to ToolsCresta tools. Kill-switch CHAT_ENABLED=0 hides it (status
 * endpoint); CHAT_LEGACY_GUIDE=1 restores the old pre-written guide.
 * Layout: flex column, sticky header + sticky input, only history
 * scrolls; mobile (<640px) full-screen 100dvh so the typed text and
 * Ask button are always visible above the keyboard.
 */
export const ToolAssistant: React.FC<{ navigate: (path: string) => void }> = ({ navigate }) => {
  const [open, setOpen] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [legacy, setLegacy] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INTRO]);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [token, setToken] = useState('');
  const [verifyKey, setVerifyKey] = useState(0);
  const counter = useRef(1);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    fetch('/api/integrations/status', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (data) {
          setEnabled(data.chatEnabled !== false);
          setLegacy(Boolean(data.chatLegacyGuide));
        }
      })
      .catch(() => { /* keep defaults; chat fallback handles failures */ });
  }, []);

  useEffect(() => {
    if (open) inputRef.current?.focus();
    document.body.style.overflow = open && window.innerWidth < 640 ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  useEffect(() => {
    if (open && listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, open, busy]);

  if (!enabled) return null;

  const append = (entry: Omit<ChatMessage, 'id'>) =>
    setMessages(prev => [...prev, { ...entry, id: counter.current++ }].slice(-20));

  const send = async (raw: string) => {
    const input = raw.trim().slice(0, 500);
    if (!input || busy) return;
    setQuestion('');
    const history = messages.slice(-6).map(m => ({
      role: m.role === 'user' ? 'user' : 'model',
      text: m.text.slice(0, 350),
    }));
    append({ role: 'user', text: input });
    if (legacy) {
      const advice = suggestTool(input);
      append({
        role: 'assistant', text: advice.reply,
        links: advice.toolPath ? [{ title: advice.actionLabel || 'Tool kholein', path: advice.toolPath }] : undefined,
      });
      return;
    }
    if (!token) {
      append({ role: 'assistant', text: 'Verification complete karein, phir Ask dabayein — sawal mehfooz hai, dobara likhna nahi parega.' });
      setQuestion(input);
      return;
    }
    setBusy(true);
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: input, history, token }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || typeof data?.reply !== 'string') {
        append({
          role: 'assistant',
          text: typeof data?.error === 'string' ? data.error : 'Abhi guide jawab nahi de pa raha. Dobara koshish karein, ya support@toolscresta.com par likhein.',
        });
        setQuestion(input);
        return;
      }
      append({
        role: 'assistant', text: data.reply.slice(0, 1300),
        links: Array.isArray(data.links) ? data.links.slice(0, 3) : undefined,
      });
    } catch {
      append({ role: 'assistant', text: 'Connection masla hai. Dobara koshish karein — aap ka sawal mehfooz hai.' });
      setQuestion(input);
    } finally {
      setBusy(false);
      setToken('');
      setVerifyKey(k => k + 1); // fresh Turnstile token for next question
    }
  };

  const openTool = (path: string) => { navigate(path); setOpen(false); };

  return (
    <div className="fixed bottom-4 right-4 z-[60] sm:bottom-6 sm:right-6" data-testid="tool-assistant">
      {open && (
        <section
          role="dialog"
          aria-label="ToolsCresta Guide"
          className="fixed inset-0 flex h-[100dvh] w-full flex-col overflow-hidden bg-white shadow-2xl shadow-slate-900/20 sm:static sm:mb-3 sm:h-[min(640px,calc(100dvh-96px))] sm:w-[min(400px,calc(100vw-24px))] sm:rounded-2xl sm:border sm:border-blue-100"
          onKeyDown={event => { if (event.key === 'Escape') setOpen(false); }}
        >
          <header className="flex shrink-0 items-center justify-between bg-gradient-to-r from-blue-700 to-indigo-700 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20">
                <Bot className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-bold">ToolsCresta Guide</h2>
                <p className="text-[11px] text-blue-100">Sirf ToolsCresta tools ki guide</p>
              </div>
            </div>
            <button type="button" aria-label="Close assistant" onClick={() => setOpen(false)}
              className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white">
              <X className="h-5 w-5" />
            </button>
          </header>

          <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-slate-50 px-3.5 py-4" aria-live="polite">
            {messages.map(message => (
              <div key={message.id} className={message.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                <div className={'max-w-[93%] rounded-2xl px-3.5 py-3 text-sm leading-relaxed shadow-sm ' +
                  (message.role === 'user' ? 'rounded-br-sm bg-blue-600 text-white' : 'rounded-bl-sm border border-slate-200 bg-white text-slate-700')}>
                  <p className="whitespace-pre-wrap break-words">{message.text}</p>
                  {message.links?.map(link => (
                    <button key={link.path} type="button" onClick={() => openTool(link.path)}
                      className="mt-2 flex min-h-11 items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100">
                      <ArrowRight className="h-3.5 w-3.5" /> {link.title}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {busy && <p className="flex items-center gap-2 text-sm text-slate-500"><Sparkles className="h-4 w-4 animate-pulse" /> Jawab aa raha hai...</p>}
          </div>

          <div className="shrink-0 space-y-2 border-t border-slate-200 bg-white p-3 pb-[calc(12px+env(safe-area-inset-bottom))]">
            <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Suggested questions">
              {QUICK_QUESTIONS.map(suggestion => (
                <button key={suggestion} type="button" disabled={busy} onClick={() => void send(suggestion)}
                  className="flex min-h-11 shrink-0 items-center rounded-full border border-blue-200 bg-blue-50 px-3 text-xs font-medium text-blue-700 hover:bg-blue-100 disabled:opacity-50">
                  {suggestion}
                </button>
              ))}
            </div>
            {!legacy && (
              <div className="max-h-24 overflow-hidden">
                <TurnstileBox key={verifyKey} onToken={setToken} />
              </div>
            )}
            <div className="flex items-end gap-2">
              <label className="sr-only" htmlFor="toolcresta-assistant-input">Ask about ToolsCresta tools</label>
              <textarea
                id="toolcresta-assistant-input"
                ref={inputRef}
                value={question}
                onChange={event => setQuestion(event.target.value)}
                onKeyDown={event => {
                  if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    void send(question);
                  }
                }}
                rows={2}
                maxLength={500}
                placeholder="Misal: Is it free? PDF compress kaise karun?"
                className="min-h-11 flex-1 resize-none rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-[15px] text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
              <button type="button" disabled={busy || !question.trim()} onClick={() => void send(question)}
                className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50">
                <Send className="h-4 w-4" /> Ask
              </button>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-500">
              Aap ka sawal jawab ke liye Google (Gemini) ko bheja jata hai. Support: support@toolscresta.com
            </p>
          </div>
        </section>
      )}
      <button
        type="button"
        onClick={() => setOpen(value => !value)}
        aria-label={open ? 'Minimize ToolsCresta assistant' : 'Open ToolsCresta assistant'}
        aria-expanded={open}
        className={'ml-auto flex min-h-11 items-center gap-2 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-xl shadow-blue-600/25 transition hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 motion-reduce:transform-none ' + (open ? 'hidden sm:flex' : '')}
      >
        {open ? <ChevronDown className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />}
        <span className={open ? '' : 'hidden sm:inline'}>{open ? 'Close guide' : 'Ask ToolsCresta'}</span>
        {!open && <Sparkles className="hidden h-4 w-4 text-blue-100 sm:block" />}
      </button>
    </div>
  );
};
