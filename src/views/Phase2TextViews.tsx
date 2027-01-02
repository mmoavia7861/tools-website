import React, { useEffect, useRef, useState } from 'react';
import {
  Copy, Download, FileCode2, Pause, Play, RotateCcw, ScanText, Square, Volume2,
} from 'lucide-react';
import {
  Phase2Shell, DropZone, ErrorBox, ProgressBox, SuccessLine, saveBlob,
  inputClass, labelClass, primaryButton, secondaryButton,
} from './Phase2Shared';
import { formatBytes } from '../utils/pdf';
import { trackToolEvent } from '../utils/toolAnalytics';
import {
  validateOcrImage, ocrImageFile, imageOcrTxtName,
  type ImageOcrLanguage, type ImageOcrProgress,
} from '../utils/imageToText';
import {
  inspectPdfForMarkdown, convertPdfToMarkdown, pdfMarkdownName,
  PDF_MD_MAX_PAGES, type PdfMarkdownResult,
} from '../utils/pdfToMarkdown';
import {
  splitSentences, sortVoices, hasUrduVoice, containsUrduScript, checkTtsText,
  clampRate, clampPitch, TTS_MAX_CHARS,
} from '../utils/textToSpeech';

/* ---------------- Image to Text (OCR) ---------------- */

const OCR_LANGUAGES: { value: ImageOcrLanguage; label: string }[] = [
  { value: 'eng', label: 'English' },
  { value: 'urd', label: 'Urdu (اردو)' },
  { value: 'eng+urd', label: 'English + Urdu' },
];

export const ImageToTextView: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [language, setLanguage] = useState<ImageOcrLanguage>('eng');
  const [enhance, setEnhance] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<ImageOcrProgress | null>(null);
  const [text, setText] = useState('');
  const [confidence, setConfidence] = useState<number | null>(null);
  const [lowConfidence, setLowConfidence] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const cancelRef = useRef<(() => void) | null>(null);

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null); setPreviewUrl(''); setText(''); setConfidence(null);
    setLowConfidence(false); setError(''); setCopied(false); setProgress(null);
  };

  const choose = (chosen: File) => {
    reset();
    const invalid = validateOcrImage(chosen);
    if (invalid) {
      trackToolEvent('image-to-text', 'limit_hit');
      setError(invalid);
      return;
    }
    setFile(chosen);
    setPreviewUrl(URL.createObjectURL(chosen));
    trackToolEvent('image-to-text', 'file_selected');
  };

  const run = async () => {
    if (!file || busy) return;
    setBusy(true); setError(''); setCopied(false); setText('');
    trackToolEvent('image-to-text', 'process_start');
    const handle = ocrImageFile(file, language, enhance, setProgress);
    cancelRef.current = handle.cancel;
    try {
      const result = await handle.promise;
      setText(result.text);
      setConfidence(Math.round(result.confidence));
      setLowConfidence(result.lowConfidence);
      trackToolEvent('image-to-text', 'success');
    } catch (e) {
      const message = e instanceof Error ? e.message : 'OCR could not read this image.';
      if (message !== 'OCR cancelled.') {
        trackToolEvent('image-to-text', 'error');
        setError(message);
      }
    } finally {
      cancelRef.current = null;
      setBusy(false);
      setProgress(null);
    }
  };

  const copyAll = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setError('Copy was blocked by the browser. Select the text in the box and copy it manually, or download the TXT.');
    }
  };

  return (
    <Phase2Shell id="image-to-text"
      badge={<><ScanText className="h-3.5 w-3.5" /><span>English + Urdu OCR • Image Never Uploaded</span></>}>
      <DropZone
        label={file ? 'Choose a different image' : 'Click to select or drag & drop your image'}
        hint="One JPG, PNG, WebP, BMP or GIF image up to 25 MB. OCR runs in your browser — the engine (about 6 MB) downloads on first use, then stays cached. For a scanned PDF, use OCR PDF instead."
        accept="image/jpeg,image/png,image/webp,image/bmp,image/gif,.jpg,.jpeg,.png,.webp,.bmp,.gif"
        onFile={choose}
        icon={<ScanText className="h-8 w-8" />}
      />

      {file && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-slate-900">
              {file.name} <span className="font-medium text-slate-500">· {formatBytes(file.size)}</span>
            </p>
            <button type="button" onClick={reset} disabled={busy}
              className="inline-flex min-h-11 items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800">
              <RotateCcw className="h-3.5 w-3.5" /><span>Start over</span>
            </button>
          </div>
          {previewUrl && (
            <img src={previewUrl} alt="Image selected for text extraction"
              className="mx-auto max-h-[380px] max-w-full rounded-2xl border border-slate-200 object-contain" />
          )}
          <fieldset>
            <legend className={labelClass}>Text language</legend>
            <div className="flex flex-wrap gap-2">
              {OCR_LANGUAGES.map(option => (
                <button key={option.value} type="button" disabled={busy} aria-pressed={language === option.value}
                  onClick={() => setLanguage(option.value)}
                  className={`min-h-11 rounded-xl px-4 py-2 text-sm font-semibold ${language === option.value ? 'bg-blue-600 text-white' : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}>
                  {option.label}
                </button>
              ))}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Match the language to the writing — the wrong language gives poor results. Urdu data downloads only when chosen.
            </p>
          </fieldset>
          <label className="flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-700">
            <input type="checkbox" className="h-5 w-5 accent-blue-600" checked={enhance}
              disabled={busy} onChange={e => setEnhance(e.target.checked)} />
            Contrast boost (grayscale) for faint or shadowed photos
          </label>
          <button type="button" disabled={busy} onClick={() => void run()} className={primaryButton}>
            <ScanText className="h-4 w-4" />{busy ? 'Reading…' : 'Extract text'}
          </button>
          <p className="text-xs leading-relaxed text-slate-500">
            Tip: clear, straight, well-lit text reads best. Screenshots are usually near-perfect;
            handwriting is not recognised, and some words may still be misread — proofread the result.
          </p>
        </div>
      )}

      {busy && progress && (
        <ProgressBox stage={progress.stage} percent={progress.percent}
          onCancel={() => cancelRef.current?.()} cancelLabel="Cancel OCR" />
      )}
      <ErrorBox message={error} />
      {error && file && !busy && (
        <button type="button" onClick={() => void run()} className={secondaryButton}>Try again</button>
      )}

      {text && (
        <div className="space-y-3">
          <SuccessLine>
            Text extracted{confidence !== null ? ` · OCR confidence ${confidence}%` : ''}
          </SuccessLine>
          {lowConfidence && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800" role="status">
              Confidence is low, so some words are likely wrong. Check the text carefully, or try a sharper,
              straighter image with the contrast boost on.
            </p>
          )}
          <div className="sticky top-16 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white/95 p-2 shadow-sm">
            <button type="button" onClick={() => void copyAll()}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
              <Copy className="h-4 w-4" />{copied ? 'Copied!' : 'Copy all'}
            </button>
            <button type="button"
              onClick={() => {
                trackToolEvent('image-to-text', 'download');
                if (file) saveBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), imageOcrTxtName(file.name));
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 hover:border-blue-400 hover:text-blue-700">
              <Download className="h-4 w-4" />Download .txt
            </button>
            <span className="ml-auto text-xs font-medium text-slate-500" aria-live="polite">
              {text.trim().split(/\s+/).filter(Boolean).length.toLocaleString()} words
            </span>
          </div>
          <label htmlFor="image-ocr-result" className="sr-only">Extracted text, editable</label>
          <textarea id="image-ocr-result" value={text} rows={14}
            onChange={e => { setText(e.target.value); setCopied(false); }}
            className="w-full rounded-2xl border border-slate-300 bg-slate-50/60 p-4 text-sm leading-relaxed text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100" />
          <p className="text-xs text-slate-500">The result is editable — fix any misread words here before copying.</p>
        </div>
      )}
    </Phase2Shell>
  );
};

/* ---------------- PDF to Markdown ---------------- */

/** Tiny safe Markdown preview renderer (headings, lists, paragraphs). */
function MarkdownPreview({ markdown }: { markdown: string }) {
  const blocks = markdown.split(/\n{2,}/).filter(block => block.trim());
  return (
    <div className="space-y-3 text-sm leading-relaxed text-slate-800">
      {blocks.map((block, index) => {
        const trimmed = block.trim();
        if (trimmed.startsWith('<!--')) {
          return <p key={index} className="text-xs font-semibold uppercase tracking-wider text-slate-400">{trimmed.replace(/<!--|-->/g, '').trim()}</p>;
        }
        const heading = trimmed.match(/^(#{1,3})\s+(.*)$/s);
        if (heading && !trimmed.includes('\n')) {
          const level = heading[1].length;
          const text = heading[2].replace(/\\([`*_[\]])/g, '$1');
          if (level === 1) return <h3 key={index} className="text-2xl font-extrabold text-slate-900">{text}</h3>;
          if (level === 2) return <h4 key={index} className="text-xl font-bold text-slate-900">{text}</h4>;
          return <h5 key={index} className="text-base font-bold text-slate-900">{text}</h5>;
        }
        const lines = trimmed.split('\n');
        if (lines.every(line => /^- /.test(line))) {
          return (
            <ul key={index} className="list-disc space-y-1 pl-6">
              {lines.map((line, i) => <li key={i}>{line.slice(2).replace(/\\([`*_[\]])/g, '$1')}</li>)}
            </ul>
          );
        }
        if (lines.every(line => /^\d+\. /.test(line))) {
          return (
            <ol key={index} className="list-decimal space-y-1 pl-6">
              {lines.map((line, i) => <li key={i}>{line.replace(/^\d+\. /, '').replace(/\\([`*_[\]])/g, '$1')}</li>)}
            </ol>
          );
        }
        return <p key={index}>{trimmed.replace(/\\([`*_[\]])/g, '$1')}</p>;
      })}
    </div>
  );
}

export const PdfToMarkdownView: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [result, setResult] = useState<PdfMarkdownResult | null>(null);
  const [markdown, setMarkdown] = useState('');
  const [tab, setTab] = useState<'preview' | 'raw'>('preview');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const reset = () => {
    setFile(null); setBytes(null); setPageCount(0); setResult(null);
    setMarkdown(''); setError(''); setCopied(false); setProgress('');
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
      const inspected = await inspectPdfForMarkdown(chosen.name, data);
      setFile(chosen); setBytes(data); setPageCount(inspected.pageCount);
      trackToolEvent('pdf-to-markdown', 'file_selected');
    } catch (e) {
      trackToolEvent('pdf-to-markdown', 'limit_hit');
      setError(e instanceof Error ? e.message : 'This PDF could not be opened.');
    } finally { setBusy(false); }
  };

  const run = async () => {
    if (!file || !bytes || busy) return;
    setBusy(true); setError(''); setCopied(false);
    trackToolEvent('pdf-to-markdown', 'process_start');
    try {
      const converted = await convertPdfToMarkdown(file.name, bytes,
        (done, total) => setProgress(`Reading page ${done} of ${total}…`));
      setResult(converted);
      setMarkdown(converted.scanned ? '' : converted.markdown);
      trackToolEvent('pdf-to-markdown', 'success');
    } catch (e) {
      trackToolEvent('pdf-to-markdown', 'error');
      setError(e instanceof Error ? e.message : 'Conversion failed. Please try again.');
    } finally {
      setBusy(false);
      setProgress('');
    }
  };

  const copyAll = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
    } catch {
      setError('Copy was blocked by the browser. Switch to the raw tab, select the Markdown and copy it manually.');
    }
  };

  return (
    <Phase2Shell id="pdf-to-markdown"
      badge={<><FileCode2 className="h-3.5 w-3.5" /><span>Headings &amp; Lists Kept • PDF Never Uploaded</span></>}>
      <DropZone
        label={file ? 'Choose a different PDF' : 'Click to select or drag & drop your PDF'}
        hint={`One PDF up to ${PDF_MD_MAX_PAGES} pages and 50 MB with selectable text. Tables become plain lines and images are not included. Conversion runs in your browser — nothing is uploaded.`}
        accept="application/pdf,.pdf"
        onFile={chosen => void choose(chosen)}
        icon={<FileCode2 className="h-8 w-8" />}
      />

      {file && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-slate-900">
              {file.name}{' '}
              <span className="font-medium text-slate-500">
                · {formatBytes(file.size)} · {pageCount} {pageCount === 1 ? 'page' : 'pages'}
              </span>
            </p>
            <button type="button" onClick={reset} disabled={busy}
              className="inline-flex min-h-11 items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800">
              <RotateCcw className="h-3.5 w-3.5" /><span>Start over</span>
            </button>
          </div>
          <button type="button" disabled={busy} onClick={() => void run()} className={primaryButton}>
            <FileCode2 className="h-4 w-4" />{busy ? (progress || 'Converting…') : 'Convert to Markdown'}
          </button>
        </div>
      )}

      <ErrorBox message={error} />

      {result?.scanned && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6" role="status">
          <h2 className="font-bold text-slate-900">This looks like a scanned PDF</h2>
          <p className="mt-1 text-sm leading-relaxed text-slate-700">
            Its pages have no selectable text layer — the words are part of a picture, so there is
            nothing to convert to Markdown here. Read it with OCR first, then the text is yours to use.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href="/ocr-pdf/" className="inline-flex min-h-11 items-center rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
              Open OCR PDF — scanned PDF to text
            </a>
            <a href="/image-to-text/" className={secondaryButton}>Image to Text (OCR)</a>
          </div>
        </div>
      )}

      {result && !result.scanned && (
        <div className="space-y-3">
          <SuccessLine>
            Markdown ready from {result.pageCount} {result.pageCount === 1 ? 'page' : 'pages'}
            {' '}· {result.headingCount} headings · {result.listItemCount} list items
          </SuccessLine>
          {result.emptyPages.length > 0 && (
            <p className="text-xs text-amber-700">
              Page{result.emptyPages.length > 1 ? 's' : ''} {result.emptyPages.join(', ')} had no selectable
              text (likely scanned or blank) — the <a className="font-semibold underline" href="/ocr-pdf/">OCR PDF tool</a> can read scanned pages.
            </p>
          )}
          <div className="sticky top-16 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white/95 p-2 shadow-sm">
            <div className="flex rounded-lg border border-slate-300 p-0.5" role="tablist" aria-label="Markdown view">
              {(['preview', 'raw'] as const).map(value => (
                <button key={value} type="button" role="tab" aria-selected={tab === value}
                  onClick={() => setTab(value)}
                  className={`min-h-11 rounded-md px-4 py-2 text-sm font-semibold capitalize ${tab === value ? 'bg-blue-600 text-white' : 'text-slate-700 hover:bg-slate-50'}`}>
                  {value === 'raw' ? 'Raw Markdown' : 'Preview'}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => void copyAll()}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
              <Copy className="h-4 w-4" />{copied ? 'Copied!' : 'Copy Markdown'}
            </button>
            <button type="button"
              onClick={() => {
                trackToolEvent('pdf-to-markdown', 'download');
                if (file) saveBlob(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }), pdfMarkdownName(file.name));
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 hover:border-blue-400 hover:text-blue-700">
              <Download className="h-4 w-4" />Download .md
            </button>
          </div>
          {tab === 'preview' ? (
            <div className="max-h-[560px] overflow-y-auto rounded-2xl border border-slate-300 bg-white p-5">
              <MarkdownPreview markdown={markdown} />
            </div>
          ) : (
            <>
              <label htmlFor="pdf-markdown-raw" className="sr-only">Raw Markdown, editable</label>
              <textarea id="pdf-markdown-raw" value={markdown} rows={18}
                onChange={e => { setMarkdown(e.target.value); setCopied(false); }}
                className="w-full rounded-2xl border border-slate-300 bg-slate-50/60 p-4 font-mono text-sm leading-relaxed text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100" />
            </>
          )}
          <p className="text-xs text-slate-500">
            Headings are detected from font size, so check the structure once. Tables are plain lines
            and images are not included — use PDF to Excel for tables and PDF to JPG for page images.
          </p>
        </div>
      )}
    </Phase2Shell>
  );
};

/* ---------------- Text to Speech ---------------- */

export const TextToSpeechView: React.FC = () => {
  const [text, setText] = useState('');
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceUri, setVoiceUri] = useState('');
  const [rate, setRate] = useState(1);
  const [pitch, setPitch] = useState(1);
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [current, setCurrent] = useState(-1);
  const [error, setError] = useState('');
  const queueRef = useRef<{ sentences: string[]; index: number; stopped: boolean }>({ sentences: [], index: 0, stopped: true });
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (!supported) return;
    const load = () => {
      const list = sortVoices(window.speechSynthesis.getVoices());
      setVoices(list);
      setVoiceUri(currentUri => currentUri || list.find(v => v.default)?.voiceURI || list[0]?.voiceURI || '');
    };
    load();
    window.speechSynthesis.addEventListener('voiceschanged', load);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', load);
      window.speechSynthesis.cancel();
    };
  }, [supported]);

  const sentences = splitSentences(text);
  const urduText = containsUrduScript(text);
  const urduVoiceMissing = urduText && voices.length > 0 && !hasUrduVoice(voices);

  const stop = () => {
    queueRef.current.stopped = true;
    if (supported) window.speechSynthesis.cancel();
    setSpeaking(false);
    setPaused(false);
    setCurrent(-1);
  };

  const speakFrom = (index: number) => {
    const queue = queueRef.current;
    if (queue.stopped || index >= queue.sentences.length) {
      setSpeaking(false);
      setPaused(false);
      setCurrent(-1);
      return;
    }
    queue.index = index;
    setCurrent(index);
    const utterance = new SpeechSynthesisUtterance(queue.sentences[index]);
    const voice = voices.find(v => v.voiceURI === voiceUri);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    }
    utterance.rate = clampRate(rate);
    utterance.pitch = clampPitch(pitch);
    utterance.onend = () => { if (!queue.stopped) speakFrom(index + 1); };
    utterance.onerror = event => {
      if (queue.stopped || event.error === 'canceled' || event.error === 'interrupted') return;
      setError('Speech stopped unexpectedly. Press Play to try again — on mobile, keep the screen on while listening.');
      stop();
    };
    window.speechSynthesis.speak(utterance);
  };

  const play = () => {
    if (!supported) {
      setError('This browser does not provide speech voices, so text cannot be read aloud here. Try a current Chrome, Edge or Safari.');
      return;
    }
    const invalid = checkTtsText(text);
    if (invalid) {
      trackToolEvent('text-to-speech', 'limit_hit');
      setError(invalid);
      return;
    }
    setError('');
    window.speechSynthesis.cancel();
    queueRef.current = { sentences, index: 0, stopped: false };
    setSpeaking(true);
    setPaused(false);
    trackToolEvent('text-to-speech', 'process_start');
    speakFrom(0);
  };

  const togglePause = () => {
    if (!supported || !speaking) return;
    if (paused) {
      window.speechSynthesis.resume();
      setPaused(false);
    } else {
      window.speechSynthesis.pause();
      setPaused(true);
    }
  };

  return (
    <Phase2Shell id="text-to-speech"
      badge={<><Volume2 className="h-3.5 w-3.5" /><span>Device Voices • Text Never Sent Anywhere</span></>}>
      <div className="space-y-5">
        <div>
          <label htmlFor="tts-text" className={labelClass}>Text to read aloud</label>
          <textarea id="tts-text" value={text} rows={8}
            onChange={e => setText(e.target.value)}
            placeholder="Type or paste your text here — English, Urdu, or both…"
            className="w-full rounded-2xl border border-slate-300 bg-white p-4 text-base leading-relaxed text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100" />
          <p className="mt-1 text-xs text-slate-500" aria-live="polite">
            {text.length.toLocaleString()} / {TTS_MAX_CHARS.toLocaleString()} characters
            {sentences.length > 0 && ` · ${sentences.length} sentence${sentences.length === 1 ? '' : 's'}`}
          </p>
        </div>

        {!supported && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800" role="status">
            This browser does not provide speech voices, so text cannot be read aloud here.
            Try a current Chrome, Edge or Safari.
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-1">
            <label htmlFor="tts-voice" className={labelClass}>Voice (from your device)</label>
            <select id="tts-voice" className={inputClass} value={voiceUri}
              disabled={!supported || voices.length === 0}
              onChange={e => setVoiceUri(e.target.value)}>
              {voices.length === 0 && <option value="">Loading voices…</option>}
              {voices.map(voice => (
                <option key={voice.voiceURI} value={voice.voiceURI}>
                  {voice.name} ({voice.lang})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="tts-rate" className={labelClass}>Speed: {rate.toFixed(2)}x</label>
            <input id="tts-rate" type="range" min={0.5} max={2} step={0.05} value={rate}
              onChange={e => setRate(Number(e.target.value))} className="min-h-11 w-full accent-blue-600" />
          </div>
          <div>
            <label htmlFor="tts-pitch" className={labelClass}>Pitch: {pitch.toFixed(2)}</label>
            <input id="tts-pitch" type="range" min={0.5} max={1.5} step={0.05} value={pitch}
              onChange={e => setPitch(Number(e.target.value))} className="min-h-11 w-full accent-blue-600" />
          </div>
        </div>

        {urduVoiceMissing && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800" role="status">
            Your text contains Urdu, but this device has no Urdu voice installed, so it may be read
            incorrectly or skipped. Add an Urdu voice in your device speech settings, or try another device.
          </p>
        )}

        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={play} disabled={!supported}
            className={`${primaryButton} min-w-36 text-base`}>
            <Play className="h-5 w-5" />Play
          </button>
          <button type="button" onClick={togglePause} disabled={!speaking} className={secondaryButton}>
            <Pause className="h-4 w-4" />{paused ? 'Resume' : 'Pause'}
          </button>
          <button type="button" onClick={stop} disabled={!speaking} className={secondaryButton}>
            <Square className="h-4 w-4" />Stop
          </button>
        </div>
        <p className="text-xs leading-relaxed text-slate-500">
          Voices and quality come from your device. There is no MP3 download: browsers cannot save
          speechSynthesis audio as a file, so this tool is for listening only. On mobile, speech may
          pause when the screen locks — keep the screen on for long text.
        </p>

        {sentences.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5" aria-label="Sentences">
            <p className="text-sm leading-loose text-slate-700">
              {sentences.map((sentence, index) => (
                <span key={index}
                  className={index === current && speaking
                    ? 'rounded bg-blue-100 px-1 font-semibold text-slate-900'
                    : undefined}>
                  {sentence}{' '}
                </span>
              ))}
            </p>
          </div>
        )}
      </div>
      <ErrorBox message={error} />
    </Phase2Shell>
  );
};
