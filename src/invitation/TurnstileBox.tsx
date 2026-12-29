import React, { useCallback, useEffect, useRef, useState } from 'react';

// Same public Turnstile site key source as AI Card / Contact: the build-time
// VITE_TURNSTILE_SITE_KEY. The Worker status endpoint may override it at
// runtime (key rotation), but production does not set TURNSTILE_SITE_KEY on
// the Worker (status returns turnstileSiteKey: ""), so the build-time key is
// the one that must work — without this fallback the widget never renders
// and publishing is blocked with "Verification is unavailable".
// This is the PUBLIC site key, never the secret.
const FALLBACK_TURNSTILE_SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY || '').trim();
const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
// The widget script occasionally fails or hangs on a flaky connection. The
// user must never be stuck with a dead box: retry automatically a few times
// (fresh script each time), then offer a manual retry button. Retrying only
// reloads this widget — the form around it is untouched, so nothing the
// user typed is lost.
const MAX_AUTO_RETRIES = 3;
const LOAD_TIMEOUT_MS = 12000;
const STATUS_TIMEOUT_MS = 5000;

type TurnstileApi = {
  render: (el: HTMLElement, opts: object) => string;
  remove: (id: string) => void;
  reset?: (id: string) => void;
};

const turnstileApi = (): TurnstileApi | undefined =>
  (window as unknown as { turnstile?: TurnstileApi }).turnstile;

/** Turnstile widget for the invitation builder (same pattern as contact). */
export function TurnstileBox({ onToken }: { onToken: (token: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const siteKeyRef = useRef('');
  const attemptRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const cancelledRef = useRef(false);
  const [status, setStatus] = useState('Loading verification…');
  const [failed, setFailed] = useState(false);

  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => { if (!cancelledRef.current) fn(); }, ms);
    timersRef.current.push(id);
  }, []);

  const removeWidget = useCallback(() => {
    try {
      if (widgetId.current) turnstileApi()?.remove(widgetId.current);
    } catch { /* already removed */ }
    widgetId.current = null;
    if (ref.current) ref.current.innerHTML = '';
  }, []);

  const loadWidget = useCallback(() => {
    const siteKey = siteKeyRef.current;
    if (!siteKey) {
      setFailed(true);
      setStatus('Verification is unavailable right now. Please tap retry.');
      return;
    }
    attemptRef.current += 1;
    const attempt = attemptRef.current;
    setFailed(false);
    setStatus(attempt > 1 ? 'Retrying verification…' : 'Loading verification…');
    removeWidget();

    let settled = false;
    const render = () => {
      const ts = turnstileApi();
      if (cancelledRef.current || settled || !ref.current || widgetId.current || !ts?.render) return;
      try {
        widgetId.current = ts.render(ref.current, {
          sitekey: siteKey,
          callback: (token: string) => { onToken(token); setFailed(false); setStatus('Verification complete.'); },
          'expired-callback': () => {
            onToken('');
            setFailed(true);
            setStatus('Verification expired. Please verify again.');
          },
          'error-callback': () => {
            onToken('');
            if (attemptRef.current <= MAX_AUTO_RETRIES) {
              // Transient widget error: reload it automatically.
              setStatus('Verification hit a problem — retrying…');
              later(loadWidget, 1200 * attemptRef.current);
            } else {
              setFailed(true);
              setStatus('Verification failed. Please tap retry.');
            }
          },
        });
        settled = true;
        setStatus('Please complete the verification.');
      } catch {
        fail();
      }
    };
    const fail = () => {
      if (cancelledRef.current || settled) return;
      settled = true;
      onToken('');
      if (attemptRef.current <= MAX_AUTO_RETRIES) {
        setStatus('Verification is taking long — retrying…');
        later(loadWidget, 1500 * attemptRef.current);
      } else {
        setFailed(true);
        setStatus('Verification could not load. Check your connection, then tap retry — your details above are safe.');
      }
    };

    if (turnstileApi()?.render) { render(); return; }

    // Fresh script tag per attempt: a previously failed/hung script element
    // would otherwise block every retry (its load event already fired, or
    // never will). Other widgets already rendered keep working — removing
    // the tag does not unload the API once it has executed.
    document.querySelectorAll('script[data-ranknova-turnstile]').forEach(el => el.remove());
    const script = document.createElement('script');
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.dataset.ranknovaTurnstile = '1';
    script.addEventListener('load', render);
    script.addEventListener('error', fail);
    document.head.appendChild(script);

    // Poll as a backstop (script may have been cached/executed already) and
    // give up on this attempt after the timeout so retry can kick in.
    const started = Date.now();
    const poll = window.setInterval(() => {
      if (cancelledRef.current || settled) { window.clearInterval(poll); return; }
      render();
      if (settled || Date.now() - started > LOAD_TIMEOUT_MS) {
        window.clearInterval(poll);
        if (!settled) fail();
      }
    }, 400);
    timersRef.current.push(poll);
  }, [later, onToken, removeWidget]);

  const retry = useCallback(() => {
    attemptRef.current = 0;
    onToken('');
    loadWidget();
  }, [loadWidget, onToken]);

  useEffect(() => {
    cancelledRef.current = false;
    // Runtime key override is optional; never let a hung status request
    // block the widget — fall back to the build-time key after a timeout.
    const controller = new AbortController();
    const statusTimer = window.setTimeout(() => controller.abort(), STATUS_TIMEOUT_MS);
    fetch('/api/integrations/status', { signal: controller.signal })
      .then(r => r.json())
      .then(data => {
        const runtimeKey = typeof data?.turnstileSiteKey === 'string' ? data.turnstileSiteKey.trim() : '';
        siteKeyRef.current = runtimeKey || FALLBACK_TURNSTILE_SITE_KEY;
      })
      .catch(() => { siteKeyRef.current = FALLBACK_TURNSTILE_SITE_KEY; })
      .finally(() => {
        window.clearTimeout(statusTimer);
        if (!cancelledRef.current) loadWidget();
      });
    const timers = timersRef.current;
    return () => {
      cancelledRef.current = true;
      controller.abort();
      window.clearTimeout(statusTimer);
      timers.forEach(id => { window.clearTimeout(id); window.clearInterval(id); });
      removeWidget();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <div ref={ref} />
      <p style={{ fontSize: 13, color: '#64748b', marginTop: 6 }} aria-live="polite">{status}</p>
      {failed && (
        <button
          type="button"
          onClick={retry}
          className="mt-2 rounded-full border border-amber-600 bg-white px-5 py-2 text-sm font-bold text-amber-700"
        >
          Retry verification
        </button>
      )}
    </div>
  );
}
