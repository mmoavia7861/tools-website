import React, { useMemo, useRef, useState } from 'react';
import { Download, Film, Sparkles } from 'lucide-react';

const API_URL = (import.meta.env.VITE_AI_CARD_API_URL || '').trim().replace(/\/+$/, '');
const CATEGORIES = [
  { value: 'birthday', label: 'Birthday' },
  { value: 'wedding', label: 'Wedding' },
  { value: 'anniversary', label: 'Anniversary' },
  { value: 'eid', label: 'Eid' },
  { value: 'general', label: 'General' },
] as const;
const STYLES = [
  { value: 'watercolor', label: 'Watercolor' },
  { value: '3d', label: '3D Cute' },
  { value: 'flat', label: 'Flat Illustration' },
  { value: 'photo', label: 'Photo-real' },
  { value: 'minimal', label: 'Minimal' },
] as const;

type Props = {
  ready: boolean;
  hasToken: boolean;
  consumeToken: () => string;
  releaseToken: () => void;
};

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number) {
  const words = text.split(/\s+/).filter(Boolean);
  let line = '';
  let cursor = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cursor);
      line = word;
      cursor += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, cursor);
}

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export const AiCardMakerPanel: React.FC<Props> = ({ ready, hasToken, consumeToken, releaseToken }) => {
  const [category, setCategory] = useState<string>('birthday');
  const [style, setStyle] = useState<string>('watercolor');
  const [prompt, setPrompt] = useState('');
  const [headline, setHeadline] = useState('');
  const [message, setMessage] = useState('');
  const [animated, setAnimated] = useState(true);
  const [image, setImage] = useState('');
  const [remaining, setRemaining] = useState<number | null>(null);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [tilt, setTilt] = useState('perspective(800px)');
  const cardRef = useRef<HTMLDivElement>(null);
  const sparkles = useMemo(() => Array.from({ length: 26 }, (_, i) => ({
    left: (i * 37) % 96,
    size: 8 + ((i * 13) % 20),
    duration: 3.5 + ((i * 7) % 40) / 10,
    delay: ((i * 11) % 40) / 10,
  })), []);

  const generate = async () => {
    if (!ready) { setStatus('AI Card Maker is not connected yet. The free templates below still work.'); return; }
    if (prompt.trim().length < 3) { setStatus('Please describe your card first.'); return; }
    const token = consumeToken();
    if (!token) { setStatus('Complete a fresh verification below before generating.'); return; }
    setBusy(true);
    setStatus('AI is painting your card, this takes a few seconds.');
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 85000);
    try {
      const res = await fetch(`${API_URL}/api/card`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: prompt.trim(), category, style, animated, token }),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !/^data:image\/(png|jpeg);base64,/.test(data.image || '')) {
        throw new Error(typeof data?.error === 'string' ? data.error : 'Card maker is busy right now. Please try again in a little while.');
      }
      setImage(data.image);
      setRemaining(typeof data.remaining === 'number' ? data.remaining : null);
      setStatus(typeof data.remaining === 'number'
        ? `Done! Free AI cards left today: ${data.remaining}. Edit the headline or message any time — no new AI call needed.`
        : 'Done! Edit the headline or message any time — no new AI call needed.');
    } catch (err) {
      setStatus(err instanceof Error && err.name === 'AbortError'
        ? 'Card generation timed out. Please try again.'
        : err instanceof Error ? err.message : 'Card generation failed. Please try again.');
    } finally {
      window.clearTimeout(timer);
      setBusy(false);
      releaseToken();
    }
  };

  const drawCard = (canvas: HTMLCanvasElement, img: HTMLImageElement, zoom = 1, sparks: { x: number; y: number; r: number }[] = []) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width * zoom;
    const h = canvas.height * zoom;
    ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    ctx.fillStyle = 'rgba(255,225,130,.9)';
    for (const s of sparks) { ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill(); }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,.6)';
    ctx.shadowBlur = 18;
    ctx.font = `800 ${Math.round(canvas.width * 0.075)}px Georgia, serif`;
    wrapText(ctx, headline, canvas.width / 2, canvas.height * 0.13, canvas.width * 0.84, canvas.width * 0.09);
    ctx.font = `${Math.round(canvas.width * 0.038)}px Georgia, serif`;
    wrapText(ctx, message, canvas.width / 2, canvas.height * 0.24, canvas.width * 0.84, canvas.width * 0.05);
  };

  const loadImage = () => new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Card image could not be loaded.'));
    img.src = image;
  });

  const downloadPng = async () => {
    if (!image) return;
    try {
      const img = await loadImage();
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || 1024;
      canvas.height = img.naturalHeight || 1024;
      drawCard(canvas, img);
      canvas.toBlob(blob => { if (blob) saveBlob(blob, 'toolscresta-ai-card.png'); }, 'image/png');
    } catch { setStatus('PNG download failed. Please generate the card again.'); }
  };

  const downloadWebm = async () => {
    if (!image || recording) return;
    if (typeof MediaRecorder === 'undefined') { setStatus('Animated download is not supported in this browser. PNG download still works.'); return; }
    try {
      const img = await loadImage();
      const canvas = document.createElement('canvas');
      canvas.width = 720; canvas.height = 960;
      const stream = canvas.captureStream(30);
      const rec = new MediaRecorder(stream, { mimeType: 'video/webm', videoBitsPerSecond: 4_000_000 });
      const chunks: Blob[] = [];
      rec.ondataavailable = e => chunks.push(e.data);
      rec.onstop = () => {
        saveBlob(new Blob(chunks, { type: 'video/webm' }), 'toolscresta-animated-card.webm');
        setRecording(false);
        setStatus('Animated card downloaded!');
      };
      const sparks = Array.from({ length: 40 }, () => ({
        x: Math.random() * canvas.width, y: Math.random() * canvas.height,
        r: 2 + Math.random() * 5, s: 0.4 + Math.random() * 1.2,
      }));
      setRecording(true);
      setStatus('Recording your animated card (5 seconds)...');
      const start = performance.now();
      rec.start();
      const frame = (now: number) => {
        const t = (now - start) / 1000;
        const zoom = 1.08 + 0.05 * (0.5 + 0.5 * Math.sin(t * 0.8));
        for (const s of sparks) { s.y -= s.s; if (s.y < -10) { s.y = canvas.height + 10; s.x = Math.random() * canvas.width; } }
        drawCard(canvas, img, zoom, sparks);
        if (t < 5) requestAnimationFrame(frame); else rec.stop();
      };
      requestAnimationFrame(frame);
    } catch { setRecording(false); setStatus('Animated download failed in this browser. PNG download still works.'); }
  };

  const onTilt = (e: React.PointerEvent) => {
    if (!animated || !cardRef.current) return;
    const r = cardRef.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    setTilt(`perspective(800px) rotateY(${x * 14}deg) rotateX(${-y * 14}deg)`);
  };

  const inputCls = 'w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-normal text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-100';
  return (
    <section aria-label="AI Card Maker" className="mt-6 rounded-2xl border border-teal-200 bg-white p-5 sm:p-6 shadow-sm">
      <style>{`
        @keyframes acm-float { 0%{transform:translateY(30px) scale(.6);opacity:0} 15%{opacity:1} 85%{opacity:1} 100%{transform:translateY(-420px) scale(1.15);opacity:0} }
        @keyframes acm-zoom { from{transform:scale(1)} to{transform:scale(1.07)} }
        @keyframes acm-glow { 0%,100%{text-shadow:0 2px 14px rgba(0,0,0,.55)} 50%{text-shadow:0 2px 22px rgba(255,215,0,.95)} }
        .acm-spark{position:absolute;border-radius:50%;background:radial-gradient(circle,#fff8c9 0%,rgba(255,215,0,0) 70%);animation:acm-float linear infinite;opacity:0;pointer-events:none}
        .acm-anim-img{animation:acm-zoom 9s ease-in-out infinite alternate}
        .acm-anim-headline{animation:acm-glow 2.6s ease-in-out infinite}
        @media (prefers-reduced-motion: reduce){.acm-spark,.acm-anim-img,.acm-anim-headline{animation:none!important}}
      `}</style>
      <div className="flex items-center gap-2">
        <Sparkles className="w-5 h-5 text-teal-700" />
        <h2 className="text-lg font-bold text-slate-900">AI Card Maker</h2>
      </div>
      <p className="mt-2 text-sm text-slate-600 leading-relaxed">
        Describe your card and AI designs the artwork for you. Free, no sign-up — <strong>3 free AI cards per day</strong>.
        Your headline and message are placed on top in your browser, so spelling always stays exactly as you write it.
        AI images can sometimes be imperfect. Do not enter private details in the prompt.
      </p>
      <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5 text-xs font-bold text-slate-700">Occasion
              <select aria-label="Occasion" value={category} onChange={e => setCategory(e.target.value)} className={inputCls}>
                {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-bold text-slate-700">Style
              <select aria-label="Style" value={style} onChange={e => setStyle(e.target.value)} className={inputCls}>
                {STYLES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-1.5 text-xs font-bold text-slate-700">Describe your card
            <textarea rows={3} maxLength={300} value={prompt} onChange={e => setPrompt(e.target.value)}
              placeholder="e.g. pink flowers and gold balloons for my sister" className={inputCls} />
            <span className="text-xs font-normal text-slate-500">{prompt.length}/300 characters</span>
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-bold text-slate-700">Headline (name / greeting)
            <input maxLength={40} value={headline} onChange={e => setHeadline(e.target.value)}
              placeholder="Write your headline" className={inputCls} />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-bold text-slate-700">Message
            <input maxLength={80} value={message} onChange={e => setMessage(e.target.value)}
              placeholder="Write your message" className={inputCls} />
          </label>
          <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <input type="checkbox" checked={animated} onChange={e => setAnimated(e.target.checked)} className="h-4 w-4 accent-teal-700" />
            Animated card (sparkles, floating effects, 3D tilt)
          </label>
          <button type="button" disabled={busy || !ready || !hasToken} onClick={() => void generate()}
            title={!ready ? 'Requires Cloudflare Workers AI and verification' : !hasToken ? 'Complete verification below first' : undefined}
            className="w-full rounded-xl bg-teal-700 px-5 py-3.5 text-sm font-bold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-45">
            {busy ? 'Designing your card...' : 'Generate Card'}
          </button>
          <p role="status" className="min-h-[20px] text-center text-sm text-slate-600">
            {status || (!ready
              ? 'AI Card Maker connects after Cloudflare Workers AI verification is ready. Free templates below always work.'
              : !hasToken ? 'Complete the anti-bot verification below, then generate your card.' : '')}
          </p>
          {remaining !== null && <p className="text-center text-xs text-slate-500">Free AI cards left today: {remaining}</p>}
        </div>
        <div className="text-center">
          {image ? (
            <>
              <div ref={cardRef} onPointerMove={onTilt} onPointerLeave={() => setTilt('perspective(800px)')}
                className="relative mx-auto w-full max-w-[420px] overflow-hidden rounded-[18px] shadow-2xl transition-transform duration-300"
                style={{ transform: animated ? tilt : undefined, transformStyle: 'preserve-3d' }}>
                <img src={image} alt="Your AI greeting card" className={`block w-full h-auto ${animated ? 'acm-anim-img' : ''}`} />
                {animated && <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
                  {sparkles.map((s, i) => <span key={i} className="acm-spark" style={{
                    width: s.size, height: s.size, left: `${s.left}%`, bottom: -30,
                    animationDuration: `${s.duration}s`, animationDelay: `${s.delay}s`,
                  }} />)}
                </div>}
                <div className="absolute left-0 right-0 top-[6%] px-[8%] text-center pointer-events-none">
                  <div className={`text-white font-extrabold leading-tight ${animated ? 'acm-anim-headline' : ''}`}
                    style={{ fontSize: 'clamp(24px,6vw,38px)', textShadow: '0 2px 14px rgba(0,0,0,.55)', fontFamily: 'Georgia, serif' }}>{headline}</div>
                  <div className="mt-2 text-white" style={{ fontSize: 'clamp(14px,3.4vw,18px)', textShadow: '0 1px 10px rgba(0,0,0,.6)', fontFamily: 'Georgia, serif' }}>{message}</div>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap justify-center gap-3">
                <button type="button" onClick={() => void downloadPng()}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white hover:bg-slate-800">
                  <Download className="w-4 h-4" /> Download PNG
                </button>
                {animated && <button type="button" disabled={recording} onClick={() => void downloadWebm()}
                  className="inline-flex items-center gap-2 rounded-xl border border-teal-700 px-5 py-3 text-sm font-bold text-teal-800 hover:bg-teal-50 disabled:opacity-50">
                  <Film className="w-4 h-4" /> {recording ? 'Recording...' : 'Download Animated (WebM)'}
                </button>}
              </div>
            </>
          ) : (
            <div className="mx-auto flex min-h-[320px] w-full max-w-[420px] items-center justify-center rounded-[18px] border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-500">
              Your AI card will appear here. Pick an occasion, describe it, add your own headline, and generate.
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
