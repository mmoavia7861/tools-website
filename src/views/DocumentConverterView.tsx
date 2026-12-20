import React, { useEffect, useRef, useState } from 'react';
import { SEOHead } from '../components/SEOHead';

type Mode = 'pdf-to-word' | 'word-to-pdf';
const MAX_BYTES = 50 * 1024 * 1024;
// Cloud APIs are same-origin; Cloudflare routes /api/* while GitHub Pages serves the UI.
// Fetch the PUBLIC Turnstile site key from the deployed Worker at runtime so that
// a GitHub Pages rebuild is not required when a widget key is rotated.
const FALLBACK_TURNSTILE_SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY || '').trim();


async function convertLocally(
  file: File,
  mode: Mode,
  onProgress?: (percent: number, message: string) => void,
  signal?: AbortSignal,
): Promise<Blob> {
  const bytes = await file.arrayBuffer();
  if (mode === 'pdf-to-word') {
    const { convertPdfBytesToDocxBlob } = await import('../utils/pdfToWord');
    return convertPdfBytesToDocxBlob(bytes, {
      signal,
      onProgress: (p) => onProgress?.(p.percent, p.message),
    });
  }
  const { convertDocxBytesToPdfBlob } = await import('../utils/wordToPdf');
  return convertDocxBytesToPdfBlob(bytes);
}

export const DocumentConverterView: React.FC<{ mode: Mode }> = ({ mode }) => {
  const toWord = mode === 'pdf-to-word';
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ percent: number; message: string } | null>(null);
  const [etaSeconds, setEtaSeconds] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const startedRef = useRef(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [method, setMethod] = useState<'browser' | 'adobe'>('browser');
  const [ADOBE_READY, setAdobeReady] = useState(false);
  const [turnstileSiteKey, setTurnstileSiteKey] = useState(FALLBACK_TURNSTILE_SITE_KEY);
  useEffect(() => {
    let cancelled = false;
    // Never send user files to an arbitrary preview origin. Only same-origin API
    // requests are permitted by the Worker, and the Turnstile hostname must match.
    fetch('/api/integrations/status', { cache: 'no-store' })
      .then(async response => {
        if (!response.ok || !(response.headers.get('content-type') || '').includes('application/json')) return null;
        return response.json();
      })
      .then(data => {
        if (cancelled) return;
        const key = typeof data?.turnstileSiteKey === 'string' && data.turnstileSiteKey.trim()
          ? data.turnstileSiteKey.trim() : FALLBACK_TURNSTILE_SITE_KEY;
        setTurnstileSiteKey(key);
        setAdobeReady(Boolean(data?.adobe && data?.turnstile && key));
      })
      .catch(() => { if (!cancelled) setAdobeReady(false); });
    return () => { cancelled = true; };
  }, []);

  const [turnstileToken, setTurnstileToken] = useState('');
  const [verificationStatus, setVerificationStatus] = useState('');
  const widgetElementRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (method !== 'adobe' || !ADOBE_READY || !widgetElementRef.current) return;
    let cancelled = false;
    let attempts = 0;
    const renderWidget = () => {
      const widgetApi = (window as any).turnstile;
      if (cancelled || !widgetElementRef.current || !widgetApi?.render || widgetIdRef.current) return;
      widgetIdRef.current = widgetApi.render(widgetElementRef.current, {
        sitekey: turnstileSiteKey,
        callback: (value: string) => { setTurnstileToken(value); setVerificationStatus('Verification complete.'); },
        'expired-callback': () => { setTurnstileToken(''); setVerificationStatus('Verification expired.'); },
        'error-callback': () => { setTurnstileToken(''); setVerificationStatus('Security check failed. Try again.'); }
      });
    };
    let script = document.querySelector<HTMLScriptElement>('script[data-toolscresta-turnstile]');
    if (!script) {
      script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      script.dataset.toolscrestaTurnstile = '1';
      document.head.appendChild(script);
    }
    script.addEventListener('load', renderWidget);
    renderWidget();
    const interval = window.setInterval(() => {
      renderWidget();
      attempts++;
      if (attempts >= 60) window.clearInterval(interval);
    }, 500);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      script?.removeEventListener('load', renderWidget);
      if (widgetIdRef.current) {
        try { (window as any).turnstile?.remove(widgetIdRef.current); } catch { /* widget already removed */ }
        widgetIdRef.current = null;
      }
      setTurnstileToken('');
    };
  }, [method, ADOBE_READY, turnstileSiteKey]);

  const title = toWord ? 'PDF to Word Converter Online Free' : 'Word to PDF Converter Online Free';
  const seoTitle = toWord ? 'PDF to Word Converter Online Free – Editable DOCX | ToolsCresta' : 'Word to PDF Converter Online Free – DOCX to PDF | ToolsCresta';
  const ext = toWord ? '.pdf' : '.docx';
  const outputExt = toWord ? '.docx' : '.pdf';

  const convert = async () => {
    if (!file || busy) return;
    setBusy(true); setError(''); setNotice(''); setProgress(null); setEtaSeconds(null);
    startedRef.current = Date.now();
    try {
      let blob: Blob;
      if (method === 'adobe') {
        if (!ADOBE_READY) throw new Error('Adobe conversion is not connected yet.');
        if (!turnstileToken) throw new Error('Complete the anti-bot verification first.');
        const form = new FormData();
        form.append('file', file);
        form.append('turnstileToken', turnstileToken);
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 240000);
        try {
          const response = await fetch('/api/convert/' + mode, { method: 'POST', body: form, signal: controller.signal });
          if (!response.ok) {
            const data = await response.json().catch(() => null);
            throw new Error(typeof data?.error === 'string' ? data.error : response.status === 429 ? 'Conversion limit reached. Please retry later.' : 'Adobe conversion failed.');
          }
          blob = await response.blob();
        } finally {
          window.clearTimeout(timer);
          setTurnstileToken('');
          if (widgetIdRef.current) (window as any).turnstile?.reset(widgetIdRef.current);
        }
        const header = new Uint8Array(await blob.slice(0, 5).arrayBuffer());
        if (toWord ? (header[0] !== 0x50 || header[1] !== 0x4B) : new TextDecoder().decode(header) !== '%PDF-') {
          throw new Error('Adobe did not return a valid converted file.');
        }
      } else {
        const controller = new AbortController();
        abortRef.current = controller;
        try {
          blob = await convertLocally(file, mode, (percent, message) => {
            setProgress({ percent, message });
            // Honest estimate from real elapsed time and real percent done.
            const elapsed = (Date.now() - startedRef.current) / 1000;
            setEtaSeconds(percent >= 10 && percent < 100 ? Math.max(1, Math.round((elapsed * (100 - percent)) / percent)) : null);
          }, controller.signal);
        } finally {
          abortRef.current = null;
        }
      }

      if (!blob.size) throw new Error('Conversion produced an empty file.');
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name.replace(/\.[^.]+$/, '') + outputExt;
      document.body.appendChild(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
      setNotice(method === 'adobe' ? 'Adobe conversion completed. Review the downloaded document before sharing it.' : 'Free browser conversion completed. Review the downloaded file for formatting differences.');
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError' && method !== 'adobe') {
        setNotice('Conversion cancelled. No file was created.');
      } else {
        setError(e instanceof Error && e.name === 'AbortError' ? 'Adobe cloud conversion timed out. Try browser mode or a smaller file; large documents can require more processing time.' : e instanceof Error ? e.message : 'Conversion failed. Please try another document.');
      }
    } finally { setBusy(false); setProgress(null); setEtaSeconds(null); }
  };

  return <section className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
    <SEOHead title={seoTitle} description={toWord ? 'PDF to Word converter online free: convert PDF to Word (DOCX) in your browser and keep text position, size, bold, colour and images in place. Scanned PDFs need OCR.' : 'Word to PDF converter online free: convert Word to PDF (DOCX to PDF) in your browser keeping headings, colour, tables, images, lists and headers/footers. Urdu and Arabic supported.'} canonicalPath={'/' + mode} jsonLd={{
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'ToolsCresta ' + title,
      applicationCategory: 'UtilityApplication',
      operatingSystem: 'Any (web browser)',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      publisher: { '@type': 'Organization', name: 'ToolsCresta', url: 'https://toolscresta.com/' }
    }} />
    <h1 className="text-3xl font-bold text-slate-900">{title}</h1>
    <p className="mt-3 text-slate-600">{toWord ? 'Convert PDFs into editable DOCX that keeps the original layout: text position, size, bold, colour and images stay where they were. Scanned PDFs need OCR and are not supported.' : 'Convert DOCX to PDF keeping headings, bold/italic, colour, font sizes, alignment, lists, tables, images, page size, margins and headers/footers — including Urdu and Arabic text. Exact Word fonts, floating text boxes, shapes and footnotes may differ, so check the PDF after converting.'}</p>
    <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <label htmlFor="document-upload" className="block text-sm font-semibold text-slate-900">Select {ext.toUpperCase()} file (maximum 50 MB)</label>
      <input id="document-upload" className="mt-3 block w-full text-sm" type="file" accept={toWord ? '.pdf,application/pdf' : '.docx,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document'} onChange={e => {
        setError(''); setNotice(''); const selected = e.target.files?.[0] || null;
        if (!selected) { setFile(null); return; }
        const nameOk = toWord ? selected.name.toLowerCase().endsWith(ext)
          : /\.(docx|doc)$/i.test(selected.name);
        if ((!nameOk && selected.type !== (toWord ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')) || selected.size > MAX_BYTES || selected.size === 0) {
          setFile(null); setError('Choose a valid ' + ext + ' file up to 50 MB.'); return;
        }
        setFile(selected);
      }} />
      <fieldset className="mt-5 rounded-xl border border-slate-200 p-4">
        <legend className="px-1 text-sm font-bold text-slate-800">Conversion method</legend>
        <label className="flex items-start gap-2 text-sm text-slate-800">
          <input type="radio" name="conversion-method" checked={method === 'browser'} onChange={() => { setMethod('browser'); setError(''); }} className="mt-1" />
          <span><strong>Free browser conversion</strong><span className="block text-xs text-slate-500">Layout-preserving conversion; file stays on your device.</span></span>
        </label>
        <label className="mt-3 flex items-start gap-2 text-sm text-slate-800">
          <input type="radio" name="conversion-method" checked={method === 'adobe'} disabled={!ADOBE_READY} onChange={() => { setMethod('adobe'); setError(''); }} className="mt-1" />
          <span><strong>Adobe PDF Services cloud conversion</strong><span className="block text-xs text-slate-500">{ADOBE_READY ? 'Adobe processes your file on its servers. API usage may be billed to the site operator; complete verification to continue.' : 'Cloud mode not connected. Requires Adobe credentials, a valid Turnstile site key, and a production Cloudflare Worker route.'}</span></span>
        </label>
      </fieldset>
      {method === 'adobe' && ADOBE_READY && <>
        <p className="mt-3 text-xs text-amber-900 rounded-lg border border-amber-200 bg-amber-50 p-3">Your document will be uploaded to Adobe PDF Services for conversion. Adobe's data handling policies apply. Avoid uploading confidential files without permission. Choosing Adobe cloud conversion is optional.</p>
        <div ref={widgetElementRef} className="mt-3" aria-label="Anti-bot verification" />
        {verificationStatus && <p className="mt-2 text-xs text-slate-600">{verificationStatus}</p>}
      </>}
      <button type="button" disabled={!file || busy || (method === 'adobe' && !turnstileToken)} onClick={convert} className="mt-5 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{busy ? 'Converting…' : method === 'adobe' ? 'Convert with Adobe & download' : 'Convert in browser & download'}</button>
      {busy && method === 'browser' && toWord && (
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span role="status">{progress?.message || 'Reading the PDF…'}</span>
            <span className="font-semibold">{progress?.percent ?? 0}%</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress?.percent ?? 0} aria-label="Conversion progress">
            <div className="h-full bg-blue-600 transition-all" style={{ width: `${progress?.percent ?? 0}%` }} />
          </div>
          <div className="mt-2 flex items-center justify-between">
            <span className="text-xs text-slate-500">{etaSeconds !== null ? `About ${etaSeconds} second${etaSeconds === 1 ? '' : 's'} left (estimate)` : 'Large or image-heavy PDFs take longer; progress shows each page.'}</span>
            <button type="button" onClick={() => abortRef.current?.abort()} className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50">Cancel conversion</button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="mt-3 text-sm text-emerald-700">{notice}</p>}
    </div>
  </section>;
};
