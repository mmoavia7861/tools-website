import React, { useEffect, useRef, useState } from 'react';

// Same public Turnstile site key source as AI Card / Contact: the build-time
// VITE_TURNSTILE_SITE_KEY. The Worker status endpoint may override it at
// runtime (key rotation), but production does not set TURNSTILE_SITE_KEY on
// the Worker (status returns turnstileSiteKey: ""), so the build-time key is
// the one that must work — without this fallback the widget never renders
// and publishing is blocked with "Verification is unavailable".
// This is the PUBLIC site key, never the secret.
const FALLBACK_TURNSTILE_SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY || '').trim();

/** Turnstile widget for the invitation builder (same pattern as contact). */
export function TurnstileBox({ onToken }: { onToken: (token: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const [status, setStatus] = useState('Loading verification…');

  useEffect(() => {
    let cancelled = false;
    let interval = 0;
    const render = (siteKey: string) => {
      const ts = (window as unknown as { turnstile?: { render: (el: HTMLElement, opts: object) => string; remove: (id: string) => void } }).turnstile;
      if (cancelled || !ref.current || widgetId.current || !ts?.render) return;
      widgetId.current = ts.render(ref.current, {
        sitekey: siteKey,
        callback: (token: string) => { onToken(token); setStatus('Verification complete.'); },
        'expired-callback': () => { onToken(''); setStatus('Verification expired. Please verify again.'); },
        'error-callback': () => { onToken(''); setStatus('Verification failed. Please try again.'); },
      });
    };
    const start = (siteKey: string) => {
      if (!siteKey || cancelled) { setStatus('Verification is unavailable right now.'); return; }
      let script = document.querySelector<HTMLScriptElement>('script[data-ranknova-turnstile]');
      if (!script) {
        script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.defer = true;
        script.dataset.ranknovaTurnstile = '1';
        document.head.appendChild(script);
      }
      script.addEventListener('load', () => render(siteKey));
      let checks = 0;
      interval = window.setInterval(() => {
        render(siteKey);
        if (++checks >= 60 || widgetId.current) window.clearInterval(interval);
      }, 500);
    };
    fetch('/api/integrations/status')
      .then(r => r.json())
      .then(data => {
        const runtimeKey = typeof data?.turnstileSiteKey === 'string' ? data.turnstileSiteKey.trim() : '';
        start(runtimeKey || FALLBACK_TURNSTILE_SITE_KEY);
      })
      .catch(() => start(FALLBACK_TURNSTILE_SITE_KEY));
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      try {
        const ts = (window as unknown as { turnstile?: { remove: (id: string) => void } }).turnstile;
        if (widgetId.current) ts?.remove(widgetId.current);
      } catch { /* already removed */ }
      widgetId.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <div ref={ref} />
      <p style={{ fontSize: 13, color: '#64748b', marginTop: 6 }}>{status}</p>
    </div>
  );
}
