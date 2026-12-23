import React, { useEffect, useRef, useState } from 'react';
import { Mail, Send, CheckCircle2, AlertCircle, ShieldCheck } from 'lucide-react';
import { SEOHead } from '../components/SEOHead';

// Same public Turnstile site key source as AI Card / Document Converter:
// the build-time VITE_TURNSTILE_SITE_KEY. The Worker status endpoint may
// override it at runtime (key rotation without a rebuild), but production
// does not set TURNSTILE_SITE_KEY on the Worker, so the build-time key is
// the one that must work. This is the PUBLIC site key, never the secret.
const FALLBACK_TURNSTILE_SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY || '').trim();

export const ContactView: React.FC = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState<
    'General question' | 'Tool issue' | 'Privacy request' | 'Copyright/DMCA' | 'Security report'
  >('General question');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState(''); // Anti-bot honeypot

  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileStatus, setTurnstileStatus] = useState('');
  const widgetRef = useRef<HTMLDivElement | null>(null);
  const widgetId = useRef<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      const draft = sessionStorage.getItem('toolscresta:support-draft');
      if (draft) {
        setMessage(draft.slice(0, 900));
        setCategory('Tool issue');
        sessionStorage.removeItem('toolscresta:support-draft');
      }
    } catch { /* Browser storage might be disabled. Manual contact still works. */ }
  }, []);

  // Anti-spam: the Worker verifies this Turnstile token server-side before
  // storing the message; the browser cannot write to Firestore directly.
  useEffect(() => {
    let cancelled = false;
    let interval = 0;
    const render = (siteKey: string) => {
      const ts = (window as any).turnstile;
      if (cancelled || !widgetRef.current || widgetId.current || !ts?.render) return;
      widgetId.current = ts.render(widgetRef.current, {
        sitekey: siteKey,
        callback: (token: string) => { setTurnstileToken(token); setTurnstileStatus('Verification complete.'); },
        'expired-callback': () => { setTurnstileToken(''); setTurnstileStatus('Verification expired. Please verify again.'); },
        'error-callback': () => { setTurnstileToken(''); setTurnstileStatus('Verification failed. Please try again.'); }
      });
    };
    const start = (siteKey: string) => {
      if (!siteKey || cancelled) { setTurnstileStatus('Verification is unavailable right now. Please email support@toolscresta.com instead.'); return; }
      let script = document.querySelector<HTMLScriptElement>('script[data-ranknova-turnstile]');
      if (!script) {
        script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true; script.defer = true;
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
      .then((r) => r.json())
      .then((data) => {
        const runtimeKey = typeof data?.turnstileSiteKey === 'string' ? data.turnstileSiteKey.trim() : '';
        start(runtimeKey || FALLBACK_TURNSTILE_SITE_KEY);
      })
      .catch(() => start(FALLBACK_TURNSTILE_SITE_KEY));
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      try { (window as any).turnstile?.remove(widgetId.current); } catch { /* widget already removed */ }
      widgetId.current = null;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);


    if (!name.trim() || !email.trim() || !message.trim()) {
      setErrorMessage('Please fill in all required fields.');
      return;
    }
    if (!turnstileToken) {
      setErrorMessage('Please complete the verification below before sending.');
      return;
    }

    setIsSubmitting(true);

    try {
      // Show success only after the Worker confirms the inquiry is stored.
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim().slice(0, 120),
          email: email.trim().slice(0, 256),
          category,
          message: message.trim().slice(0, 5000),
          website: honeypot,
          token: turnstileToken
        })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || data?.success !== true) {
        throw new Error(typeof data?.error === 'string' ? data.error : 'Message was not saved.');
      }
      setSubmitted(true);
    } catch (err: unknown) {
      console.warn('Contact message was not saved:', err);
      setErrorMessage(err instanceof Error && err.message
        ? err.message
        : 'We could not save your message. Please try again shortly, or email support@toolscresta.com instead; no submission was confirmed.');
      try { (window as any).turnstile?.reset(widgetId.current); } catch { /* widget closed */ }
      setTurnstileToken('');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <SEOHead
        title="Contact ToolsCresta | Support and Privacy Requests"
        description="Contact ToolsCresta about tool errors, feature requests, copyright questions or privacy requests. Tell us the tool, your browser and what happened."
        canonicalPath="/contact"
      />

      <div className="py-12 bg-[#F8FAFC]">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="text-center max-w-xl mx-auto mb-10">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 border border-blue-200/80 mb-3">
              <Mail className="h-3.5 w-3.5" />
              <span>Direct Support & Security Reports</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Contact & Inquiries
            </h1>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              Have a question about our tools, a bug to report, or a privacy inquiry? Email us at{' '}
              <a href="mailto:support@toolscresta.com" className="font-semibold text-blue-700 hover:underline">support@toolscresta.com</a>{' '}
              or fill out the form below.
            </p>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200/90 shadow-xs p-6 sm:p-10">
            {submitted ? (
              <div className="text-center py-8 space-y-4">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <h2 className="text-xl font-bold text-slate-900">Message Received</h2>
                <p className="text-sm text-slate-600 max-w-md mx-auto">
                  Thank you for reaching out. Your message was saved for our team to review. We cannot promise a specific response time.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSubmitted(false);
                    setName('');
                    setEmail('');
                    setMessage('');
                  }}
                  className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                >
                  Send Another Inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                {errorMessage && (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 flex items-start gap-2.5">
                    <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                {/* Honeypot field (hidden from screen, bots fill it) */}
                <div className="hidden" aria-hidden="true">
                  <label htmlFor="website-url-extra">Leave this empty</label>
                  <input
                    id="website-url-extra"
                    type="text"
                    tabIndex={-1}
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                    autoComplete="off"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="contact-name" className="block text-xs font-semibold text-slate-700 mb-1">
                      Your Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Jane Doe"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                    />
                  </div>

                  <div>
                    <label htmlFor="contact-email" className="block text-xs font-semibold text-slate-700 mb-1">
                      Email Address <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="jane@example.com"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-category" className="block text-xs font-semibold text-slate-700 mb-1">
                    Inquiry Category <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="contact-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as any)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                  >
                    <option value="General question">General question</option>
                    <option value="Tool issue">Tool issue or bug report</option>
                    <option value="Privacy request">Privacy or data inquiry (GDPR / CCPA)</option>
                    <option value="Copyright/DMCA">Copyright / DMCA Takedown Notice</option>
                    <option value="Security report">Security vulnerability report</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="contact-message" className="block text-xs font-semibold text-slate-700 mb-1">
                    Message Details <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    id="contact-message"
                    required
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Please describe your question or issue in detail..."
                    className="w-full rounded-xl border border-slate-300 p-3.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                  />
                  <p className="mt-1 text-[11px] text-slate-400">
                    Maximum 5,000 characters. Never submit passwords or confidential document contents.
                  </p>
                </div>

                <div>
                  <div ref={widgetRef} />
                  {turnstileStatus && <p className="mt-1 text-[11px] text-slate-500">{turnstileStatus}</p>}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 px-6 font-semibold text-white shadow-xs hover:bg-blue-700 disabled:opacity-50 transition"
                >
                  {isSubmitting ? (
                    <span>Submitting message...</span>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      <span>Submit Inquiry</span>
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </>
  );
};
