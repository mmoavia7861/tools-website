import React, { useRef, useState } from 'react';
import { Lock, LockOpen, UploadCloud, Download, AlertCircle, CheckCircle2, RotateCcw, ShieldCheck, Eye, EyeOff } from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { formatBytes } from '../utils/pdf';
import {
  inspectPdfForProtect, protectPdfFile, unlockPdfFile, PROTECT_MAX_PAGES, type ProtectResult
} from '../utils/protectPdf';

interface SourceFile { name: string; size: number; pageCount: number; isEncrypted: boolean; bytes: Uint8Array }

export const ProtectUnlockPdfView: React.FC<{ mode: 'protect' | 'unlock' }> = ({ mode }) => {
  const protect = mode === 'protect';
  const [source, setSource] = useState<SourceFile | null>(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ProtectResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const title = protect
    ? 'Protect PDF Online Free – Add Password | ToolsCresta'
    : 'Unlock PDF Online Free – Remove Password | ToolsCresta';
  const description = protect
    ? 'Protect PDF online free: add a password with AES-256 encryption in your browser. No sign up, no watermark, file and password never uploaded.'
    : 'Unlock PDF online free: remove the password you know from your PDF in your browser. No sign up, no watermark, file and password never uploaded.';
  const heading = protect ? 'Protect PDF Online Free' : 'Unlock PDF Online Free';

  const addFile = async (file: File) => {
    setErrorMessage(null); setResult(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const info = await inspectPdfForProtect(file.name, bytes);
      setSource({ name: file.name, size: file.size, pageCount: info.pageCount, isEncrypted: info.isEncrypted, bytes });
      if (protect && info.isEncrypted) {
        setErrorMessage(`${file.name} already has a password. Unlock it first, then set a new password.`);
      }
      if (!protect && !info.isEncrypted) {
        setErrorMessage(`${file.name} does not appear to be password-protected. You can still continue — the copy will simply have no password.`);
      }
    } catch (err: unknown) {
      setSource(null);
      setErrorMessage(err instanceof Error ? err.message : `${file.name}: could not be read.`);
    }
  };

  const run = async () => {
    if (!source) return;
    if (protect && password !== confirm) { setErrorMessage('The two passwords do not match. Type the same password twice.'); return; }
    setBusy(true); setProgress(0); setErrorMessage(null); setResult(null);
    try {
      const onProgress = (done: number, total: number) => setProgress(Math.round((done / total) * 100));
      const out = protect
        ? await protectPdfFile(source.name, source.bytes, password, onProgress)
        : await unlockPdfFile(source.name, source.bytes, password, onProgress);
      setResult(out);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally { setBusy(false); }
  };

  const download = () => {
    if (!result) return;
    const blob = new Blob([result.data as unknown as BlobPart], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = result.name;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const reset = () => { setSource(null); setPassword(''); setConfirm(''); setResult(null); setErrorMessage(null); setProgress(0); };

  return (
    <>
      <SEOHead title={title} description={description} canonicalPath={protect ? '/protect-pdf' : '/unlock-pdf'}
        jsonLd={{ '@context': 'https://schema.org', '@type': 'SoftwareApplication',
          name: `ToolsCresta ${heading}`, applicationCategory: 'UtilityApplication', operatingSystem: 'Any',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } }} />
      <div className="py-10 pb-28 bg-[#F8FAFC]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 border border-indigo-200/80 mb-3">
              {protect ? <Lock className="h-3.5 w-3.5" /> : <LockOpen className="h-3.5 w-3.5" />}
              <span>{protect ? 'AES-256 Password • Files Stay on Your Device' : 'Your Password, Your File • Nothing Uploaded'}</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{heading}</h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600">
              {protect
                ? 'Add a password to your PDF with strong AES-256 encryption, right in your browser. No sign up, no watermark — your file and password are never uploaded. Keep the password safe: without it, the file cannot be opened.'
                : 'Remove the password from a PDF you own, using the correct password, right in your browser. No sign up, no watermark — your file and password are never uploaded. This cannot crack or bypass a password you do not know.'}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 sm:p-10 space-y-6">
            <div
              onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) addFile(f); }}
              onDragOver={e => e.preventDefault()}
              onClick={() => fileInputRef.current?.click()}
              className="cursor-pointer border-2 border-dashed border-slate-300 rounded-2xl p-10 text-center hover:border-blue-500 hover:bg-blue-50/20 transition group"
            >
              <input ref={fileInputRef} type="file" accept="application/pdf,.pdf" className="hidden"
                aria-label={protect ? 'Select a PDF file to protect' : 'Select a PDF file to unlock'}
                onChange={e => { const f = e.target.files?.[0]; if (f) addFile(f); e.target.value = ''; }} />
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 group-hover:scale-105 transition">
                <UploadCloud className="h-8 w-8" />
              </div>
              <h2 className="mt-4 text-base font-bold text-slate-900">Click to select or drag &amp; drop your PDF file</h2>
              <p className="mt-1 text-xs text-slate-500">
                One PDF up to 25 MB and {PROTECT_MAX_PAGES} pages. {protect ? 'Protected' : 'Unlocked'} in your browser — nothing is uploaded.
              </p>
            </div>

            {source && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900">
                    {source.name} — {source.pageCount} {source.pageCount === 1 ? 'page' : 'pages'}, {formatBytes(source.size)}
                    {source.isEncrypted ? ', password-protected' : ''}
                  </h2>
                  <button type="button" onClick={reset} disabled={busy}
                    className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 font-medium">
                    <RotateCcw className="h-3.5 w-3.5" /><span>Start over</span>
                  </button>
                </div>

                <div>
                  <label htmlFor="pdf-password" className="block text-sm font-bold text-slate-900">
                    {protect ? 'New password (at least 4 characters)' : 'Current password for this PDF'}
                  </label>
                  <div className="relative mt-2">
                    <input id="pdf-password" type={show ? 'text' : 'password'} value={password} disabled={busy}
                      autoComplete="off"
                      onChange={e => { setPassword(e.target.value); setResult(null); }}
                      placeholder={protect ? 'Choose a strong password' : 'Type the correct password'}
                      className="w-full rounded-xl border border-slate-300 px-4 py-3 pr-12 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none" />
                    <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800">
                      {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {protect && (
                  <div>
                    <label htmlFor="pdf-password-confirm" className="block text-sm font-bold text-slate-900">Type the password again</label>
                    <input id="pdf-password-confirm" type={show ? 'text' : 'password'} value={confirm} disabled={busy}
                      autoComplete="off"
                      onChange={e => { setConfirm(e.target.value); setResult(null); }}
                      placeholder="Same password again"
                      className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none" />
                    <p className="mt-1 text-xs text-slate-500">
                      Write this password down somewhere safe. If you forget it, nobody — including ToolsCresta — can open the protected file.
                    </p>
                  </div>
                )}

                <p className="flex items-center gap-2 text-xs text-slate-700 font-medium">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <span>On-device browser processing — your PDF and password never leave this device.</span>
                </p>

                <button type="button" onClick={run} disabled={busy}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 px-6 font-semibold text-white shadow-md shadow-blue-500/20 hover:bg-blue-700 disabled:opacity-50 transition">
                  {busy ? (
                    <><div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>{protect ? 'Protecting' : 'Unlocking'} PDF ({progress}%)...</span></>
                  ) : (
                    <span>{protect ? 'Protect PDF with Password' : 'Unlock PDF'}</span>
                  )}
                </button>
                {busy && (
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden" role="progressbar"
                    aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Progress">
                    <div className="h-full bg-blue-600 transition-all" style={{ width: `${progress}%` }} />
                  </div>
                )}
              </div>
            )}

            {errorMessage && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                <div><p className="font-semibold">{protect ? 'Protect' : 'Unlock'} Notice</p><p className="mt-0.5">{errorMessage}</p></div>
              </div>
            )}

            {result && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 sm:p-8 space-y-5">
                <div className="flex items-center gap-2 text-emerald-700 text-sm font-bold">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <span>{protect ? 'Protected' : 'Unlocked'} PDF ready — {result.pageCount} pages, {formatBytes(result.data.byteLength)}
                    {protect ? '. It will ask for your password when opened.' : '. It now opens without a password.'}</span>
                </div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <button type="button" onClick={download}
                    className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 px-6 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 transition">
                    <Download className="h-4 w-4" /><span>Download {protect ? 'Protected' : 'Unlocked'} PDF</span>
                  </button>
                  <button type="button" onClick={reset}
                    className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 transition">
                    {protect ? 'Protect' : 'Unlock'} Another PDF
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};
