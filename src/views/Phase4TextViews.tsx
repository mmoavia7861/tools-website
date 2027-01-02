import React, { useState } from 'react';
import { CheckCircle2, Copy, Download, Languages, PenLine, RefreshCcw } from 'lucide-react';
import { TurnstileBox } from '../invitation/TurnstileBox';
import { isToolFlagEnabled } from '../data/toolFlags';
import { ToolUnavailable } from '../components/ToolUnavailable';
import { PdfPicker } from './AiToolShared';
import type { AiPdfDocument } from '../utils/aiPdf';
import { trackToolEvent } from '../utils/toolAnalytics';
import {
  AI_TEXT_MAX_CHARS, TRANSLATE_LANGUAGES, TRANSLATE_PDF_MAX_CHARS,
  TRANSLATE_PDF_MAX_PAGES,
} from '../utils/phase4Tools';
import {
  ErrorBox, Phase4Shell, SuccessLine, inputClass, labelClass,
  primaryButton, saveBlob, secondaryButton, usePhase4Request,
} from './Phase4Shared';

function useCopy() {
  const [copied, setCopied] = useState('');
  const copy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(''), 2000);
    } catch { /* clipboard blocked: user can select manually */ }
  };
  return { copied, copy };
}

const STYLES = [
  { value: 'simple', label: 'Simple' },
  { value: 'formal', label: 'Formal' },
  { value: 'shorter', label: 'Shorter' },
  { value: 'fluent', label: 'Fluent' },
] as const;

export const AiParaphraserView: React.FC = () => {
  const [text, setText] = useState('');
  const [style, setStyle] = useState<string>('fluent');
  const [versions, setVersions] = useState<string[]>([]);
  const { copied, copy } = useCopy();
  const { ask, busy, error, setError, remaining, setToken, verifyKey } =
    usePhase4Request('/api/ai/paraphrase');

  if (!isToolFlagEnabled('/ai-paraphraser')) return <ToolUnavailable name="AI Paraphraser" />;

  const rewrite = async () => {
    if (text.trim().length < 10) { setError('Please write a little more text first (at least one full sentence).'); return; }
    trackToolEvent('ai-paraphraser', 'process_start');
    const data = await ask({ text: text.trim(), style });
    if (!data || typeof data.reply !== 'string') { trackToolEvent('ai-paraphraser', 'error'); return; }
    const parts = data.reply.split(/Version\s*\d+\s*:/i).map(p => p.trim()).filter(Boolean);
    setVersions(parts.length ? parts : [data.reply.trim()]);
    trackToolEvent('ai-paraphraser', 'success');
  };

  return (
    <Phase4Shell id="ai-paraphraser" badge={<><RefreshCcw className="h-3.5 w-3.5" /> AI rewrite · 10 free/day shared</>}>
      <div className="space-y-4">
        <div>
          <label htmlFor="paraphrase-input" className={labelClass}>Your text</label>
          <textarea id="paraphrase-input" value={text} rows={6} maxLength={AI_TEXT_MAX_CHARS + 200}
            onChange={e => setText(e.target.value)} className={inputClass}
            placeholder="Paste a sentence or paragraph to rewrite…" />
          <p className="mt-1 text-xs text-slate-500">{text.length} / {AI_TEXT_MAX_CHARS} characters</p>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Rewrite style">
          {STYLES.map(s => (
            <button key={s.value} type="button" disabled={busy} onClick={() => setStyle(s.value)}
              aria-pressed={style === s.value}
              className={`min-h-11 rounded-lg px-4 py-2 text-sm font-semibold ${style === s.value
                ? 'bg-emerald-600 text-white' : 'border border-slate-300 bg-white text-slate-700'}`}>
              {s.label}
            </button>
          ))}
        </div>
        <TurnstileBox key={verifyKey} onToken={setToken} />
        <button type="button" onClick={rewrite} disabled={busy} className={primaryButton}>
          <RefreshCcw className="h-4 w-4" /> {busy ? 'Rewriting…' : 'Rewrite text'}
        </button>
        {remaining !== null && (
          <p className="text-xs font-medium text-slate-600">{remaining} free use{remaining === 1 ? '' : 's'} left today (shared with Grammar Checker).</p>
        )}
        <ErrorBox message={error} />
        {versions.length > 0 && (
          <div className="space-y-3">
            <SuccessLine>Rewritten — meaning kept, words changed. Read before using.</SuccessLine>
            {versions.map((version, i) => (
              <div key={i} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-800">Version {i + 1}</h2>
                  <button type="button" onClick={() => copy(version, `v${i}`)} className={secondaryButton}>
                    {copied === `v${i}` ? <CheckCircle2 className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copied === `v${i}` ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{version}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </Phase4Shell>
  );
};

export const GrammarCheckerView: React.FC = () => {
  const [text, setText] = useState('');
  const [corrected, setCorrected] = useState('');
  const [mistakes, setMistakes] = useState<string[]>([]);
  const { copied, copy } = useCopy();
  const { ask, busy, error, setError, remaining, setToken, verifyKey } =
    usePhase4Request('/api/ai/grammar');

  if (!isToolFlagEnabled('/grammar-checker')) return <ToolUnavailable name="Grammar Checker" />;

  const check = async () => {
    if (text.trim().length < 10) { setError('Please write a little more text first (at least one full sentence).'); return; }
    trackToolEvent('grammar-checker', 'process_start');
    const data = await ask({ text: text.trim() });
    if (!data || typeof data.reply !== 'string') { trackToolEvent('grammar-checker', 'error'); return; }
    const reply = data.reply;
    const splitAt = reply.search(/Mistakes explained:/i);
    const correctedPart = (splitAt >= 0 ? reply.slice(0, splitAt) : reply)
      .replace(/Corrected text:/i, '').trim();
    const mistakesPart = splitAt >= 0 ? reply.slice(splitAt).replace(/Mistakes explained:/i, '') : '';
    setCorrected(correctedPart);
    setMistakes(mistakesPart.split('\n').map(l => l.replace(/^[-•]\s*/, '').trim()).filter(Boolean));
    trackToolEvent('grammar-checker', 'success');
  };

  return (
    <Phase4Shell id="grammar-checker" badge={<><PenLine className="h-3.5 w-3.5" /> Corrections explained · 10 free/day shared</>}>
      <div className="space-y-4">
        <div>
          <label htmlFor="grammar-input" className={labelClass}>Your text</label>
          <textarea id="grammar-input" value={text} rows={6} maxLength={AI_TEXT_MAX_CHARS + 200}
            onChange={e => setText(e.target.value)} className={inputClass}
            placeholder="Paste text to check — for example: He go to school every day and dont likes it." />
          <p className="mt-1 text-xs text-slate-500">{text.length} / {AI_TEXT_MAX_CHARS} characters</p>
        </div>
        <TurnstileBox key={verifyKey} onToken={setToken} />
        <button type="button" onClick={check} disabled={busy} className={primaryButton}>
          <PenLine className="h-4 w-4" /> {busy ? 'Checking…' : 'Check grammar'}
        </button>
        {remaining !== null && (
          <p className="text-xs font-medium text-slate-600">{remaining} free use{remaining === 1 ? '' : 's'} left today (shared with AI Paraphraser).</p>
        )}
        <ErrorBox message={error} />
        {corrected && (
          <div className="space-y-3">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-800">Corrected text</h2>
                <button type="button" onClick={() => copy(corrected, 'corrected')} className={secondaryButton}>
                  {copied === 'corrected' ? <CheckCircle2 className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied === 'corrected' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{corrected}</p>
            </div>
            {mistakes.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h2 className="mb-2 text-sm font-bold text-slate-800">Mistakes explained</h2>
                <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
                  {mistakes.map((m, i) => <li key={i}>{m}</li>)}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </Phase4Shell>
  );
};

/** Render translated text to a clean PDF via canvas (Urdu/Arabic shaping
 *  comes from the browser, so no font embedding is needed). */
async function translatedPdfBlob(text: string, rtl: boolean): Promise<Blob> {
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  const pageW = 595;
  const pageH = 842;
  const scale = 2;
  const margin = 48;
  const fontSize = 15;
  const lineHeight = 24;
  const canvas = document.createElement('canvas');
  canvas.width = pageW * scale;
  canvas.height = pageH * scale;
  const ctx = canvas.getContext('2d')!;
  const setFont = () => { ctx.font = `${fontSize * scale}px system-ui, sans-serif`; };
  setFont();
  const maxWidth = (pageW - margin * 2) * scale;
  const lines: string[] = [];
  for (const paragraph of text.split(/\n+/)) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    if (!words.length) { lines.push(''); continue; }
    let line = '';
    for (const word of words) {
      const trial = line ? `${line} ${word}` : word;
      if (ctx.measureText(trial).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else line = trial;
    }
    if (line) lines.push(line);
  }
  const linesPerPage = Math.floor((pageH - margin * 2) / lineHeight);
  for (let start = 0; start < Math.max(lines.length, 1); start += linesPerPage) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#0f172a';
    setFont();
    ctx.textBaseline = 'top';
    const pageLines = lines.slice(start, start + linesPerPage);
    pageLines.forEach((line, i) => {
      const y = (margin + i * lineHeight) * scale;
      if (rtl) {
        ctx.textAlign = 'right';
        ctx.direction = 'rtl';
        ctx.fillText(line, (pageW - margin) * scale, y);
      } else {
        ctx.textAlign = 'left';
        ctx.direction = 'ltr';
        ctx.fillText(line, margin * scale, y);
      }
    });
    const jpg = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(b => (b ? resolve(b) : reject(new Error('render'))), 'image/jpeg', 0.92));
    const image = await doc.embedJpg(new Uint8Array(await jpg.arrayBuffer()));
    const page = doc.addPage([pageW, pageH]);
    page.drawImage(image, { x: 0, y: 0, width: pageW, height: pageH });
  }
  const bytes = await doc.save();
  return new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
}

export const TranslatePdfView: React.FC = () => {
  const [doc, setDoc] = useState<AiPdfDocument | null>(null);
  const [language, setLanguage] = useState<string>('urdu');
  const [result, setResult] = useState('');
  const [note, setNote] = useState('');
  const [partial, setPartial] = useState(false);
  const { copied, copy } = useCopy();
  const { ask, busy, error, setError, remaining, setToken, verifyKey } =
    usePhase4Request('/api/ai/translate-pdf');

  if (!isToolFlagEnabled('/translate-pdf')) return <ToolUnavailable name="Translate PDF" />;

  const translate = async () => {
    if (!doc || doc.scanned) {
      setError('Select a PDF with selectable text first. Scanned PDFs need the free OCR PDF tool first.');
      return;
    }
    const text = doc.pages.map(p => `[Page ${p.page}]\n${p.text}`).join('\n\n');
    if (text.length > TRANSLATE_PDF_MAX_CHARS) {
      setError(`That PDF has ${text.length.toLocaleString()} characters of text — over the free limit of ${TRANSLATE_PDF_MAX_CHARS.toLocaleString()}. Split it into smaller parts, then translate each part.`);
      trackToolEvent('translate-pdf', 'limit_hit');
      return;
    }
    setResult(''); setNote(''); setPartial(false);
    trackToolEvent('translate-pdf', 'process_start');
    const data = await ask({ text, pages: doc.pageCount, language });
    if (!data || typeof data.reply !== 'string') { trackToolEvent('translate-pdf', 'error'); return; }
    setResult(data.reply);
    setPartial(data.partial === true);
    setNote(typeof data.note === 'string' ? data.note : '');
    trackToolEvent('translate-pdf', 'success');
  };

  const baseName = (doc?.name.replace(/\.pdf$/i, '') || 'document') + `-translated-${language}`;
  const rtl = language === 'urdu' || language === 'arabic';

  return (
    <Phase4Shell id="translate-pdf" badge={<><Languages className="h-3.5 w-3.5" /> English ↔ Urdu & more · 2 free/day</>}>
      <div className="space-y-4">
        <PdfPicker maxPages={TRANSLATE_PDF_MAX_PAGES}
          label={`Select a PDF to translate (up to ${TRANSLATE_PDF_MAX_PAGES} pages)`}
          onDoc={d => { setDoc(d); if (d) trackToolEvent('translate-pdf', 'file_selected'); }}
          onError={message => setError(message || '')} />
        <p className="text-xs leading-relaxed text-slate-500">
          Honest limit before you start: you get the translated text in a clean new PDF/TXT.
          The original layout, fonts, tables and images are not preserved, and scanned PDFs need OCR first.
        </p>
        <div>
          <label htmlFor="translate-language" className={labelClass}>Translate into</label>
          <select id="translate-language" value={language} disabled={busy}
            onChange={e => setLanguage(e.target.value)} className={inputClass}>
            {TRANSLATE_LANGUAGES.map(l => (
              <option key={l.value} value={l.value}>{l.label}</option>
            ))}
          </select>
        </div>
        <TurnstileBox key={verifyKey} onToken={setToken} />
        <button type="button" onClick={translate} disabled={busy || !doc} className={primaryButton}>
          <Languages className="h-4 w-4" /> {busy ? 'Translating section by section…' : 'Translate PDF'}
        </button>
        {remaining !== null && (
          <p className="text-xs font-medium text-slate-600">{remaining} free PDF{remaining === 1 ? '' : 's'} left today.</p>
        )}
        <ErrorBox message={error} />
        {result && (
          <div className="space-y-3">
            <SuccessLine>
              {partial ? 'Partial translation ready — download it below.' : 'Translation ready.'}
            </SuccessLine>
            {note && <p className="text-sm text-amber-700">{note}</p>}
            <div dir={rtl ? 'rtl' : 'ltr'}
              className="max-h-96 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-800">
              {result}
            </div>
            <div className="flex flex-wrap gap-3">
              <button type="button" className={primaryButton} onClick={async () => {
                try {
                  saveBlob(await translatedPdfBlob(result, rtl), `${baseName}.pdf`);
                  trackToolEvent('translate-pdf', 'download');
                } catch { setError('The PDF could not be created. Download the TXT instead.'); }
              }}>
                <Download className="h-4 w-4" /> Download translated PDF
              </button>
              <button type="button" className={secondaryButton} onClick={() => {
                saveBlob(new Blob([result + '\n'], { type: 'text/plain;charset=utf-8' }), `${baseName}.txt`);
                trackToolEvent('translate-pdf', 'download');
              }}>
                <Download className="h-4 w-4" /> Download TXT
              </button>
              <button type="button" className={secondaryButton} onClick={() => copy(result, 'translation')}>
                {copied === 'translation' ? <CheckCircle2 className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied === 'translation' ? 'Copied' : 'Copy text'}
              </button>
            </div>
          </div>
        )}
      </div>
    </Phase4Shell>
  );
};
