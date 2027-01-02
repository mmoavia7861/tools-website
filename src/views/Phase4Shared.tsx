import React from 'react';
import { AlertCircle, CheckCircle2, ShieldCheck, UploadCloud, X } from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { AdSlot } from '../components/AdSlot';
import { PHASE4_CONTENT } from '../data/phase4Content';
import { INSTALLED_TOOLS } from '../data/toolCatalog';
import { isToolFlagEnabled } from '../data/toolFlags';

export const inputClass =
  'min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100';
export const labelClass = 'mb-1 block text-sm font-semibold text-slate-700';
export const primaryButton =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-md shadow-blue-500/20 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600';
export const secondaryButton =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition hover:border-blue-400 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600';

export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function ErrorBox({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
      <p>{message}</p>
    </div>
  );
}

export function ProgressBox({ stage, percent, elapsedSeconds, onCancel, cancelLabel }: {
  stage: string; percent: number; elapsedSeconds?: number;
  onCancel?: () => void; cancelLabel?: string;
}) {
  return (
    <div className="space-y-2" role="status" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-medium text-slate-700">
        <span>{stage}</span>
        <span>
          {percent}%
          {elapsedSeconds !== undefined && elapsedSeconds >= 2
            ? ` · ${Math.floor(elapsedSeconds)}s elapsed`
            : ''}
        </span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100" role="progressbar"
        aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Processing progress">
        <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${percent}%` }} />
      </div>
      {onCancel && (
        <button type="button" onClick={onCancel}
          className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-red-600 hover:text-red-700">
          <X className="h-4 w-4" />{cancelLabel || 'Cancel'}
        </button>
      )}
    </div>
  );
}

export function SuccessLine({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-sm font-bold text-emerald-700" role="status">
      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
      <span>{children}</span>
    </div>
  );
}

export function DropZone({ label, hint, accept, onFile, icon }: {
  label: string; hint: string; accept: string;
  onFile: (file: File) => void; icon?: React.ReactNode;
}) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  return (
    <div
      onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) onFile(f); }}
      onDragOver={e => e.preventDefault()}
      onClick={() => inputRef.current?.click()}
      className="cursor-pointer rounded-2xl border-2 border-dashed border-slate-300 p-8 text-center transition hover:border-blue-500 hover:bg-blue-50/20 sm:p-10"
    >
      <input ref={inputRef} type="file" accept={accept} className="hidden" aria-label={label}
        onChange={e => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ''; }} />
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
        {icon || <UploadCloud className="h-8 w-8" />}
      </div>
      <h2 className="mt-4 text-base font-bold text-slate-900">{label}</h2>
      <p className="mt-1 text-xs leading-relaxed text-slate-500">{hint}</p>
    </div>
  );
}

/**
 * Phase 4 page shell: SEO head, breadcrumb with category, H1, intro and
 * honest-limit copy all come from the single content source, so the
 * visible page, prerendered HTML and schema cannot drift apart.
 */
export function Phase4Shell({ id, badge, children }: {
  id: string; badge: React.ReactNode; children: React.ReactNode;
}) {
  const content = PHASE4_CONTENT[id];
  const heading = content.title.split(' | ')[0];
  const related = content.related
    .map(path => INSTALLED_TOOLS.find(tool => tool.path === path.replace(/\/$/, '')))
    .filter((tool): tool is (typeof INSTALLED_TOOLS)[number] => Boolean(tool))
    .filter(tool => isToolFlagEnabled(tool.path));
  return (
    <>
      <SEOHead title={content.title} description={content.meta} canonicalPath={`/${id}`}
        jsonLd={{ '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: `ToolsCresta ${heading}`, applicationCategory: 'UtilityApplication', operatingSystem: 'Any (web browser)', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } }} />
      <div className="bg-[#F8FAFC] py-10 pb-28">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="mb-5 text-sm text-slate-500">
            <a href="/" className="inline-flex min-h-11 items-center font-medium text-blue-700 hover:underline">Home</a>
            {' / '}<span>{content.category}</span>
            {' / '}<span aria-current="page">{content.name}</span>
          </nav>
          <div className="mx-auto mb-10 max-w-3xl text-center">
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
              {badge}
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{heading}</h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">{content.intro}</p>
          </div>

          <div className="space-y-6 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-10">
            {children}
            <p className="flex items-start gap-2 text-xs font-medium leading-relaxed text-slate-700">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{content.privacy}</span>
            </p>
            <nav aria-label="Related tools" className="border-t border-slate-100 pt-5">
              <h2 className="text-sm font-bold text-slate-900">Related free tools</h2>
              <ul className="mt-2 flex flex-wrap gap-2">
                {related.map(tool => (
                  <li key={tool.id}>
                    <a href={`${tool.path}/`}
                      className="inline-flex min-h-11 items-center rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700">
                      {tool.title}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          <div className="mt-12"><AdSlot slotId={`${id}-page-bottom`} format="horizontal" /></div>
          <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
            <h2 className="text-2xl font-bold text-slate-900">{content.detailsHeading}</h2>
            {content.details.map(paragraph => (
              <p key={paragraph.slice(0, 40)} className="mt-3 text-sm leading-relaxed text-slate-600">{paragraph}</p>
            ))}
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              <strong className="text-slate-800">Honest limit:</strong> {content.limit}
            </p>
          </section>
        </div>
      </div>
    </>
  );
}

/** One Phase 4 AI call through the Worker: Turnstile token + remaining. */
export function usePhase4Request(route: string) {
  const [token, setToken] = React.useState('');
  const [verifyKey, setVerifyKey] = React.useState(0);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [remaining, setRemaining] = React.useState<number | null>(null);
  const ask = async (payload: Record<string, unknown>): Promise<Record<string, unknown> | null> => {
    if (!token) {
      setError('Please complete the verification first, then try again — your input is safe.');
      return null;
    }
    setBusy(true); setError('');
    try {
      const response = await fetch(route, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, token }),
      });
      const data = await response.json().catch(() => null) as Record<string, unknown> | null;
      if (typeof data?.remaining === 'number') setRemaining(data.remaining);
      if (!response.ok || !data || data.success !== true) {
        setError(typeof data?.error === 'string' ? data.error
          : 'The AI could not answer right now. Please try again in a moment.');
        return null;
      }
      return data;
    } catch {
      setError('Connection problem — please check your internet and try again. Your input is still here.');
      return null;
    } finally {
      setBusy(false);
      setToken('');
      setVerifyKey(k => k + 1);
    }
  };
  return { ask, busy, error, setError, remaining, token, setToken, verifyKey };
}
