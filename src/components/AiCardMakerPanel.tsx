import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Film, Sparkles, Dices, RefreshCcw, Share2, Link2, Play, Pause, MessageCircle } from 'lucide-react';
import gsap from 'gsap';
import confetti from 'canvas-confetti';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/800.css';
import '@fontsource/great-vibes/400.css';
import '@fontsource/playfair-display/600.css';
import '@fontsource/poppins/300.css';
import '@fontsource/poppins/400.css';

const API_URL = (import.meta.env.VITE_AI_CARD_API_URL || '').trim().replace(/\/+$/, '');
export const NEW_YEAR_DEFAULT_PROMPT = 'Elegant Happy New Year 2027 greeting card, golden fireworks over a midnight city skyline, sparkling confetti, luxurious dark navy and gold design, festive celebration mood, space for a personal message';
export const NEW_YEAR_STYLES = [
  { label: 'Golden Fireworks', prompt: 'Luxurious Happy New Year 2027 card, golden fireworks bursting over a city skyline at midnight, dark navy background, gold sparkles, elegant serif greeting text space' },
  { label: 'Minimal White & Gold', prompt: 'Minimalist Happy New Year 2027 greeting card, white background, thin gold line art of fireworks and stars, clean modern typography space, lots of empty space' },
  { label: 'Family Warmth', prompt: 'Warm cozy Happy New Year 2027 card, family silhouettes watching fireworks from a rooftop, soft orange and purple sunset sky, heartfelt festive mood' },
  { label: 'Corporate Professional', prompt: 'Professional corporate Happy New Year 2027 greeting card, deep blue and silver geometric design, subtle light trails, clean business style, space for company name' },
  { label: 'Islamic Geometric', prompt: 'Elegant Happy New Year 2027 card with Islamic geometric patterns in emerald green and gold, crescent moon and stars, ornate border, respectful festive design' },
  { label: 'Fun Confetti', prompt: 'Fun colorful Happy New Year 2027 party card, bright confetti explosion, balloons and streamers, playful bold design, joyful celebration energy' },
] as const;
const CATEGORIES = [
  { value: 'new-year', label: 'Happy New Year 2027' },
  { value: 'birthday', label: 'Birthday' },
  { value: 'wedding', label: 'Wedding' },
  { value: 'anniversary', label: 'Anniversary' },
  { value: 'eid', label: 'Eid' },
  { value: 'general', label: 'General' },
] as const;
const STYLES = [
  { value: 'luxury-gold', label: 'Luxury Gold' },
  { value: 'pastel-dreamy', label: 'Pastel Dreamy' },
  { value: '3d-render', label: '3D Render' },
  { value: 'neon-party', label: 'Neon Party' },
  { value: 'floral-watercolor', label: 'Floral Watercolor' },
  { value: 'photo-real', label: 'Photo-real' },
  { value: 'minimal', label: 'Minimal' },
  { value: 'royal-wedding', label: 'Royal Wedding' },
] as const;
const RATIOS = [
  { value: 'portrait', label: 'Portrait 4:5', css: '4 / 5', w: 1080, h: 1350 },
  { value: 'square', label: 'Square 1:1', css: '1 / 1', w: 1080, h: 1080 },
  { value: 'story', label: 'Story 9:16', css: '9 / 16', w: 1080, h: 1920 },
] as const;
const FONTS = [
  { value: 'script', label: 'Script', family: "'Great Vibes', cursive" },
  { value: 'elegant', label: 'Elegant', family: "'Playfair Display', Georgia, serif" },
  { value: 'modern', label: 'Modern', family: "'Plus Jakarta Sans', sans-serif" },
  { value: 'cute', label: 'Cute', family: "'Poppins', sans-serif" },
] as const;
const SURPRISE = [
  'A cute 3D birthday cake with smiling candles and balloons in a pastel garden',
  'Elegant wedding arch with white roses and golden fairy lights at sunset',
  'Crescent moon and lanterns over a peaceful mosque, teal and gold night sky',
  'A dreamy picnic under cherry blossom trees, soft pink petals falling',
  'Luxury black and gold birthday balloons with sparkling confetti',
];
const FX_COLORS: Record<string, string[]> = {
  'new-year': ['#ffd166', '#ffffff', '#f4c542'],
  birthday: ['#ff7ac6', '#ffd166', '#8be9fd'],
  wedding: ['#ffd9e8', '#fff3f8', '#f7c8d8'],
  anniversary: ['#ffb3c6', '#ffe5ec', '#ffd166'],
  eid: ['#ffe9a8', '#b8f1e4', '#ffffff'],
  general: ['#ffffff', '#ffd166', '#ff7ac6'],
};
// Code-generated tunes only (Web Audio synth): no files, no copyright.
// Happy Birthday melody is public domain; the rest are simple original arpeggios.
const TUNES: Record<string, { tempo: number; notes: [number, number][] }> = {
  'new-year': { tempo: 100, notes: [[72,.5],[76,.5],[79,.5],[84,1],[79,.5],[84,1],[81,.5],[79,.5],[76,1],[72,2]] },
  birthday: { tempo: 112, notes: [[67,.75],[67,.25],[69,1],[67,1],[72,1],[71,2],[67,.75],[67,.25],[69,1],[67,1],[74,1],[72,2],[67,.75],[67,.25],[79,1],[76,1],[72,1],[71,1],[69,2],[77,.75],[77,.25],[76,1],[72,1],[74,1],[72,2]] },
  wedding: { tempo: 72, notes: [[60,1],[64,1],[67,1],[72,2],[71,1],[67,1],[69,1],[65,1],[64,2],[62,1],[64,1],[60,3]] },
  anniversary: { tempo: 66, notes: [[65,1],[69,1],[72,1],[77,2],[76,1],[72,1],[74,1],[70,1],[69,2],[67,1],[69,1],[65,3]] },
  eid: { tempo: 84, notes: [[62,1],[63,1],[66,1],[67,2],[66,1],[63,1],[62,1],[58,1],[62,3],[65,1],[67,1],[69,2],[67,1],[66,1],[63,1],[62,3]] },
  general: { tempo: 96, notes: [[60,.5],[64,.5],[67,.5],[72,1],[69,.5],[67,.5],[64,1],[62,.5],[64,.5],[60,2]] },
};

type Props = {
  ready: boolean;
  hasToken: boolean;
  consumeToken: () => string;
  releaseToken: () => void;
  initialCategory?: string;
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
  return cursor;
}

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const AiCardMakerPanel: React.FC<Props> = ({ ready, hasToken, consumeToken, releaseToken, initialCategory }) => {
  const [category, setCategory] = useState<string>(
    CATEGORIES.some(c => c.value === initialCategory) ? String(initialCategory) : 'birthday');
  const [style, setStyle] = useState<string>('pastel-dreamy');
  const [ratio, setRatio] = useState<string>('portrait');
  const [prompt, setPrompt] = useState(() => category === 'new-year' ? NEW_YEAR_DEFAULT_PROMPT : '');
  const [headline, setHeadline] = useState('');
  const [message, setMessage] = useState('');
  const [font, setFont] = useState<string>('script');
  const [textSize, setTextSize] = useState(44);
  const [textColor, setTextColor] = useState('#ffffff');
  const [position, setPosition] = useState<string>('bottom');
  const [effect, setEffect] = useState<string>('shadow');
  const [animated, setAnimated] = useState(true);
  const [image, setImage] = useState('');
  const [remaining, setRemaining] = useState<number | null>(null);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  const [sharing, setSharing] = useState(false);
  const [sharedCard, setSharedCard] = useState(false);
  const [playOverlay, setPlayOverlay] = useState(false);
  const [tune, setTune] = useState<string>(() => (TUNES[category] ? category : 'general'));
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(50);
  const cardRef = useRef<HTMLDivElement>(null);
  const fxRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<{ ctx: AudioContext; master: GainNode } | null>(null);
  const musicTimer = useRef<number>(0);
  const playingRef = useRef(false);
  const tuneRef = useRef(tune);
  tuneRef.current = tune;
  const ratioDef = RATIOS.find(r => r.value === ratio) || RATIOS[0];
  const fontDef = FONTS.find(f => f.value === font) || FONTS[0];
  const webmSupported = typeof MediaRecorder !== 'undefined';

  // ---- Music (synth, never autoplay) ----
  const ensureAudio = useCallback(() => {
    if (!audioRef.current) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AC();
      const master = ctx.createGain();
      master.gain.value = volume / 100;
      master.connect(ctx.destination);
      audioRef.current = { ctx, master };
    }
    if (audioRef.current.ctx.state === 'suspended') void audioRef.current.ctx.resume();
    return audioRef.current;
  }, [volume]);

  const stopTune = useCallback(() => {
    window.clearTimeout(musicTimer.current);
    playingRef.current = false;
    setPlaying(false);
  }, []);

  const playTune = useCallback((name: string) => {
    if (name === 'none' || !TUNES[name]) { stopTune(); return; }
    const { ctx, master } = ensureAudio();
    window.clearTimeout(musicTimer.current);
    const noteHz = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
    const t = TUNES[name];
    const beat = 60 / t.tempo;
    let at = ctx.currentTime + 0.06;
    for (const [midi, beats] of t.notes) {
      const dur = beats * beat * 0.95;
      const osc = ctx.createOscillator(); const gain = ctx.createGain();
      osc.type = 'triangle'; osc.frequency.value = noteHz(midi);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.55, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, at + dur);
      osc.connect(gain); gain.connect(master);
      osc.start(at); osc.stop(at + dur + 0.05);
      const sub = ctx.createOscillator(); const subGain = ctx.createGain();
      sub.type = 'sine'; sub.frequency.value = noteHz(midi - 12);
      subGain.gain.setValueAtTime(0.16, at);
      subGain.gain.exponentialRampToValueAtTime(0.001, at + dur);
      sub.connect(subGain); subGain.connect(master);
      sub.start(at); sub.stop(at + dur + 0.05);
      at += beats * beat;
    }
    playingRef.current = true;
    setPlaying(true);
    musicTimer.current = window.setTimeout(() => {
      if (playingRef.current) playTune(tuneRef.current);
    }, (at - ctx.currentTime) * 1000 + 900);
  }, [ensureAudio, stopTune]);

  useEffect(() => () => { window.clearTimeout(musicTimer.current); }, []);
  useEffect(() => { if (audioRef.current) audioRef.current.master.gain.value = volume / 100; }, [volume]);

  const selectCategory = (next: string) => {
    setCategory(next);
    if (next === 'new-year') { setPrompt(NEW_YEAR_DEFAULT_PROMPT); setStyle('luxury-gold'); }
    const matched = TUNES[next] ? next : 'general';
    setTune(matched);
    if (playingRef.current) playTune(matched);
  };

  // ---- Floating particles ----
  useEffect(() => {
    const canvas = fxRef.current;
    if (!canvas || !animated || reducedMotion()) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, canvas.clientWidth * dpr);
    canvas.height = Math.max(1, canvas.clientHeight * dpr);
    const count = window.innerWidth < 700 ? 26 : 48;
    const colors = FX_COLORS[category] || FX_COLORS.general;
    const parts = Array.from({ length: count }, () => ({
      x: Math.random() * canvas.width, y: Math.random() * canvas.height,
      r: (2 + Math.random() * 4) * dpr, s: 0.25 + Math.random() * 0.7,
      sway: Math.random() * Math.PI * 2,
      c: colors[Math.floor(Math.random() * colors.length)],
      a: 0.35 + Math.random() * 0.55,
    }));
    let raf = 0;
    const tick = (t: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const q of parts) {
        q.y -= q.s; q.sway += 0.012;
        if (q.y < -10) { q.y = canvas.height + 10; q.x = Math.random() * canvas.width; }
        ctx.globalAlpha = q.a * (0.7 + 0.3 * Math.sin(t / 600 + q.sway));
        ctx.fillStyle = q.c;
        ctx.beginPath();
        ctx.arc(q.x + Math.sin(q.sway) * 14 * dpr, q.y, q.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [animated, category, image, ratio]);

  const celebrate = useCallback(() => {
    if (!animated || reducedMotion()) return;
    if (cardRef.current) {
      gsap.fromTo(cardRef.current,
        { rotateY: -90, scale: 0.92, opacity: 0.4 },
        { rotateY: 0, scale: 1, opacity: 1, duration: 0.9, ease: 'back.out(1.4)', clearProps: 'opacity' });
      const r = cardRef.current.getBoundingClientRect();
      confetti({
        particleCount: window.innerWidth < 700 ? 70 : 130,
        spread: 75, startVelocity: 38, disableForReducedMotion: true,
        origin: { x: (r.left + r.width / 2) / window.innerWidth, y: (r.top + r.height / 3) / window.innerHeight },
        colors: ['#ff7ac6', '#ffd166', '#f7c8d8', '#ffffff'],
      });
    }
  }, [animated]);

  // ---- Shared card link (#card=<id>) ----
  useEffect(() => {
    const match = window.location.hash.match(/card=([a-z0-9]{9})/);
    if (!match) return;
    let cancelled = false;
    fetch(`${API_URL}/api/card/share/${match[1]}`)
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (cancelled || !data?.card?.image) {
          if (!cancelled) setStatus('This card link could not be opened. It may have expired.');
          return;
        }
        const card = data.card;
        setImage(card.image);
        setHeadline(card.headline || '');
        setMessage(card.message || '');
        if (CATEGORIES.some(c => c.value === card.category)) { setCategory(card.category); setTune(TUNES[card.category] ? card.category : 'general'); }
        if (RATIOS.some(r => r.value === card.ratio)) setRatio(card.ratio);
        if (FONTS.some(f => f.value === card.font)) setFont(card.font);
        if (typeof card.color === 'string') setTextColor(card.color);
        if (['top', 'middle', 'bottom'].includes(card.position)) setPosition(card.position);
        if (['none', 'gradient', 'shadow', 'outline'].includes(card.effect)) setEffect(card.effect);
        if (typeof card.size === 'number') setTextSize(card.size);
        setSharedCard(true);
        setPlayOverlay(true);
        setStatus('Someone made this card for you. Press Play card for music and animation.');
      })
      .catch(() => { if (!cancelled) setStatus('This card link could not be opened.'); });
    return () => { cancelled = true; };
  }, []);

  const generate = async () => {
    if (!ready) { setStatus('AI Card Maker is not connected yet. The free templates still work.'); return; }
    if (prompt.trim().length < 3) { setStatus('Please describe your card first, or tap Surprise me.'); return; }
    const token = consumeToken();
    if (!token) { setStatus('Complete a fresh verification below before generating.'); return; }
    setBusy(true);
    setShareUrl('');
    setSharedCard(false);
    setPlayOverlay(false);
    setStatus('AI is painting your card, this takes a few seconds.');
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 85000);
    try {
      const res = await fetch(`${API_URL}/api/card`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: prompt.trim(), category, style, ratio, animated, token }),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !/^data:image\/(png|jpeg);base64,/.test(data.image || '')) {
        throw new Error(typeof data?.error === 'string' ? data.error : 'Card maker is busy right now. Please try again in a little while.');
      }
      setImage(data.image);
      setRemaining(typeof data.remaining === 'number' ? data.remaining : null);
      setStatus(typeof data.remaining === 'number'
        ? `Done! Free AI cards left today: ${data.remaining}. Changing text is free — no new AI call.`
        : 'Done! Changing text is free — no new AI call.');
      window.setTimeout(celebrate, 60);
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

  const loadImage = () => new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Card image could not be loaded.'));
    img.src = image;
  });

  // Draw artwork cover-cropped to the chosen ratio + scrim + chosen text.
  const drawCard = (canvas: HTMLCanvasElement, img: HTMLImageElement, zoom = 1, sparks: { x: number; y: number; r: number }[] = []) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const scale = Math.max(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight) * zoom;
    const w = img.naturalWidth * scale;
    const h = img.naturalHeight * scale;
    ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    const scrim = ctx.createLinearGradient(0, canvas.height * 0.45, 0, canvas.height);
    scrim.addColorStop(0, 'rgba(0,0,0,0)');
    scrim.addColorStop(1, 'rgba(0,0,0,.55)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, canvas.height * 0.45, canvas.width, canvas.height * 0.55);
    ctx.fillStyle = 'rgba(255,225,130,.9)';
    for (const s of sparks) { ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill(); }
    const headlinePx = Math.round((textSize / 420) * canvas.width);
    const messagePx = Math.round(canvas.width * 0.04);
    const blockH = headlinePx * 1.3 + messagePx * 1.6;
    let y = position === 'top' ? canvas.height * 0.1 + headlinePx
      : position === 'middle' ? (canvas.height - blockH) / 2 + headlinePx
      : canvas.height * 0.93 - blockH + headlinePx;
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,.6)';
    ctx.shadowBlur = effect === 'none' ? 0 : 16;
    ctx.font = `${font === 'modern' ? '800' : '400'} ${headlinePx}px ${fontDef.family}`;
    if (effect === 'gradient') {
      const grad = ctx.createLinearGradient(canvas.width * 0.15, 0, canvas.width * 0.85, 0);
      grad.addColorStop(0, '#ffd166'); grad.addColorStop(0.5, '#ff7ac6'); grad.addColorStop(1, '#f7c8d8');
      ctx.fillStyle = grad;
    } else ctx.fillStyle = textColor;
    if (effect === 'outline') { ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = Math.max(1, headlinePx / 28); }
    const headlineEnd = (() => {
      const words = headline.split(/\s+/).filter(Boolean);
      let line = ''; let cursor = y;
      const lines: string[] = [];
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > canvas.width * 0.84 && line) { lines.push(line); line = word; } else line = test;
      }
      if (line) lines.push(line);
      for (const l of lines) {
        if (effect === 'outline') ctx.strokeText(l, canvas.width / 2, cursor);
        ctx.fillText(l, canvas.width / 2, cursor);
        cursor += headlinePx * 1.15;
      }
      return cursor;
    })();
    y = headlineEnd + messagePx * 0.4;
    ctx.font = `300 ${messagePx}px 'Poppins', sans-serif`;
    ctx.fillStyle = '#ffffff';
    wrapText(ctx, message, canvas.width / 2, y, canvas.width * 0.84, messagePx * 1.35);
  };

  const downloadPng = async () => {
    if (!image) return;
    try {
      await document.fonts.ready;
      const img = await loadImage();
      const canvas = document.createElement('canvas');
      canvas.width = ratioDef.w; canvas.height = ratioDef.h;
      drawCard(canvas, img);
      canvas.toBlob(blob => { if (blob) saveBlob(blob, 'toolscresta-card.png'); }, 'image/png');
    } catch { setStatus('PNG download failed. Please generate the card again.'); }
  };

  const downloadWebm = async () => {
    if (!image || recording) return;
    if (!webmSupported) { setStatus('Animated download is not supported in this browser. PNG download still works.'); return; }
    try {
      await document.fonts.ready;
      const img = await loadImage();
      const canvas = document.createElement('canvas');
      canvas.width = 720;
      canvas.height = Math.round(720 * ratioDef.h / ratioDef.w);
      const tracks: MediaStreamTrack[] = [...canvas.captureStream(30).getVideoTracks()];
      let dest: MediaStreamAudioDestinationNode | null = null;
      let master: GainNode | null = null;
      if (tune !== 'none') {
        const audio = ensureAudio();
        master = audio.master;
        dest = audio.ctx.createMediaStreamDestination();
        master.connect(dest);
        tracks.push(...dest.stream.getAudioTracks());
        if (!playingRef.current) playTune(tune);
      }
      const stream = new MediaStream(tracks);
      const mime = ['video/webm;codecs=vp9,opus', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m)) || '';
      const rec = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: 4_000_000 });
      const chunks: Blob[] = [];
      rec.ondataavailable = e => chunks.push(e.data);
      rec.onstop = () => {
        if (master && dest) { try { master.disconnect(dest); } catch { /* already disconnected */ } }
        saveBlob(new Blob(chunks, { type: 'video/webm' }), 'toolscresta-animated-card.webm');
        setRecording(false);
        setStatus('Animated card downloaded with music!');
      };
      const sparks = Array.from({ length: 40 }, () => ({
        x: Math.random() * canvas.width, y: Math.random() * canvas.height,
        r: 2 + Math.random() * 5, s: 0.4 + Math.random() * 1.2,
      }));
      setRecording(true);
      setStatus('Recording your animated card with music (5 seconds)...');
      const start = performance.now();
      rec.start();
      const frame = (now: number) => {
        const t = (now - start) / 1000;
        const zoom = 1.04 + 0.04 * (0.5 + 0.5 * Math.sin(t * 0.8));
        for (const s of sparks) { s.y -= s.s; if (s.y < -10) { s.y = canvas.height + 10; s.x = Math.random() * canvas.width; } }
        drawCard(canvas, img, zoom, sparks);
        if (t < 5) requestAnimationFrame(frame); else rec.stop();
      };
      requestAnimationFrame(frame);
    } catch { setRecording(false); setStatus('Animated download failed in this browser. PNG download still works.'); }
  };

  const createShareLink = async (): Promise<string> => {
    if (shareUrl) return shareUrl;
    setSharing(true);
    try {
      const res = await fetch(`${API_URL}/api/card/share`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image, headline, message, category, ratio, font, color: textColor, position, effect, size: textSize }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !data.id) {
        throw new Error(typeof data?.error === 'string' ? data.error : 'Share link could not be created.');
      }
      const url = `${window.location.origin}/ai-card-generator/#card=${data.id}`;
      setShareUrl(url);
      return url;
    } finally { setSharing(false); }
  };

  const copyShareLink = async () => {
    try {
      const url = await createShareLink();
      await navigator.clipboard.writeText(url);
      setStatus('Share link copied. It stays live for 30 days.');
    } catch (err) { setStatus(err instanceof Error ? err.message : 'Share link could not be created.'); }
  };

  const shareWhatsApp = async () => {
    try {
      const url = await createShareLink();
      window.open(`https://wa.me/?text=${encodeURIComponent('I made this card for you: ' + url)}`, '_blank');
    } catch (err) { setStatus(err instanceof Error ? err.message : 'Share link could not be created.'); }
  };

  const shareFile = async () => {
    try {
      await document.fonts.ready;
      const img = await loadImage();
      const canvas = document.createElement('canvas');
      canvas.width = ratioDef.w; canvas.height = ratioDef.h;
      drawCard(canvas, img);
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('Card could not be prepared.');
      const file = new File([blob], 'toolscresta-card.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'My card' });
      } else {
        saveBlob(blob, 'toolscresta-card.png');
        setStatus('Sharing is not supported here, so the card was downloaded instead.');
      }
    } catch { setStatus('Share failed. Download PNG still works.'); }
  };

  const onTilt = (e: React.PointerEvent) => {
    if (!animated || !cardRef.current || reducedMotion()) return;
    if (!window.matchMedia('(hover: hover)').matches) return;
    const r = cardRef.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    gsap.to(cardRef.current, { rotateY: x * 14, rotateX: -y * 12, transformPerspective: 900, duration: 0.4, ease: 'power2.out' });
  };
  const resetTilt = () => {
    if (cardRef.current) gsap.to(cardRef.current, { rotateX: 0, rotateY: 0, duration: 0.6, ease: 'power3.out' });
  };

  const chip = (active: boolean) =>
    `inline-flex min-h-11 items-center rounded-full border px-3.5 py-2 text-xs font-semibold transition ${active
      ? 'border-transparent bg-gradient-to-r from-[#ff7ac6] to-[#ffd166] text-[#24102b] font-extrabold'
      : 'border-white/20 bg-white/5 text-[#f5f3ff] hover:border-[#ffd166]/60'}`;
  const inputCls = 'w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 text-sm font-normal text-[#f5f3ff] placeholder:text-[#b8b3d9]/60 focus:border-[#ff7ac6] focus:outline-none focus:ring-2 focus:ring-[#ff7ac6]/30';
  const labelCls = 'flex flex-col gap-1.5 text-xs font-bold text-[#e8e2f5]';
  const headlineStyle: React.CSSProperties = {
    fontFamily: fontDef.family,
    fontSize: `clamp(22px, ${(textSize / 420) * 100}cqw, ${textSize + 14}px)`,
    lineHeight: 1.15,
    color: effect === 'gradient' ? 'transparent' : textColor,
    textShadow: effect === 'shadow' || effect === 'none' ? '0 3px 18px rgba(0,0,0,.5)' : undefined,
    WebkitTextStroke: effect === 'outline' ? '1.5px rgba(0,0,0,.55)' : undefined,
    backgroundImage: effect === 'gradient' ? 'linear-gradient(90deg,#ffd166,#ff7ac6,#f7c8d8)' : undefined,
    WebkitBackgroundClip: effect === 'gradient' ? 'text' : undefined,
    backgroundClip: effect === 'gradient' ? 'text' : undefined,
    filter: effect === 'gradient' ? 'drop-shadow(0 3px 10px rgba(0,0,0,.35))' : undefined,
  };

  return (
    <section aria-label="AI Card Maker" className="relative mt-6 overflow-hidden rounded-[24px] p-5 sm:p-7 text-[#f5f3ff] shadow-2xl"
      style={{ background: 'radial-gradient(600px 400px at 12% 0%, rgba(255,122,198,.20), transparent 60%), radial-gradient(700px 500px at 88% 100%, rgba(212,175,55,.18), transparent 60%), linear-gradient(150deg,#17121f,#241a2e 55%,#17121f)', fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
      <style>{`
        @keyframes acm-shine { 0%,55%{left:-80%} 85%,100%{left:130%} }
        @keyframes acm-zoom { from{transform:scale(1)} to{transform:scale(1.07)} }
        .acm-shine{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:4}
        .acm-shine::after{content:"";position:absolute;top:-60%;left:-80%;width:55%;height:220%;transform:rotate(20deg);background:linear-gradient(90deg,transparent,rgba(255,255,255,.28),transparent);animation:acm-shine 4.5s ease-in-out infinite}
        .acm-anim-img{animation:acm-zoom 9s ease-in-out infinite alternate}
        .acm-glass{background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14);border-radius:20px;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 20px 50px rgba(0,0,0,.35)}
        @media (prefers-reduced-motion: reduce){.acm-shine::after,.acm-anim-img{animation:none!important}}
      `}</style>
      <div className="flex items-center gap-2">
        <Sparkles className="w-6 h-6 text-[#ffd166]" />
        <h2 className="text-xl sm:text-2xl font-extrabold">AI Card Maker</h2>
        <span className="rounded-full bg-gradient-to-r from-[#ff7ac6] to-[#ffd166] px-2.5 py-0.5 text-[11px] font-extrabold text-[#24102b]">NEW</span>
      </div>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#cfc8e8]">
        Describe your card, AI designs it — free, no sign-up, <strong className="text-white">3 free cards per day</strong>.
        Add your own headline, music and animation, then share it on WhatsApp. Your text is placed on top in your
        browser, so spelling always stays exactly as you write it. AI images can sometimes be imperfect — do not
        enter private details in the prompt.
      </p>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[420px_1fr] items-start">
        {/* Stage first on mobile, right on desktop */}
        <div className="order-1 lg:order-2 acm-glass p-5 sm:p-6 flex flex-col items-center gap-4">
          <div ref={cardRef} onPointerMove={onTilt} onPointerLeave={resetTilt}
            className="relative w-full overflow-hidden rounded-[18px] shadow-[0_30px_70px_rgba(0,0,0,.5)]"
            style={{ maxWidth: ratio === 'story' ? 380 : 520, aspectRatio: ratioDef.css, transformStyle: 'preserve-3d', containerType: 'inline-size' }}>
            {image ? (
              <img src={image} alt="Your AI greeting card"
                className={`absolute inset-0 h-full w-full object-cover ${animated ? 'acm-anim-img' : ''}`} />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-8 text-center"
                style={{ background: 'radial-gradient(400px 300px at 30% 20%, rgba(255,122,198,.45), transparent 65%), radial-gradient(400px 300px at 75% 85%, rgba(212,175,55,.45), transparent 65%), linear-gradient(160deg,#2b1d3a,#17121f)' }}>
                <Sparkles className="w-10 h-10 text-[#ffd166]" />
                <p className="text-sm text-[#e8e2f5]">Your card will appear here — big, animated, with music.</p>
                <p className="text-xs text-[#b8b3d9]">Pick an occasion, describe it, and generate.</p>
              </div>
            )}
            <canvas ref={fxRef} aria-hidden="true" className="absolute inset-0 h-full w-full pointer-events-none" style={{ zIndex: 2 }} />
            <div aria-hidden="true" className="absolute inset-x-0 bottom-0 pointer-events-none"
              style={{ height: '55%', background: 'linear-gradient(transparent, rgba(0,0,0,.55))', zIndex: 2 }} />
            <div className="absolute left-[6%] right-[6%] text-center pointer-events-none"
              style={{ zIndex: 3, ...(position === 'top' ? { top: '7%' } : position === 'middle' ? { top: '50%', transform: 'translateY(-50%)' } : { bottom: '7%' }) }}>
              <div style={headlineStyle}>{headline || (image ? '' : 'Your Headline')}</div>
              {(message || !image) && (
                <div className="mt-1.5 text-white/95" style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 300, fontSize: 'clamp(13px,3.4vw,17px)', textShadow: '0 2px 10px rgba(0,0,0,.5)' }}>
                  {message || 'Your message here'}
                </div>
              )}
            </div>
            {animated && image && <div className="acm-shine" aria-hidden="true" />}
            {playOverlay && image && (
              <button type="button" onClick={() => { setPlayOverlay(false); celebrate(); if (tune !== 'none') playTune(tune); }}
                className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black/45 text-white">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-r from-[#ff7ac6] to-[#ffd166] text-[#24102b] shadow-xl">
                  <Play className="w-7 h-7" />
                </span>
                <span className="text-base font-extrabold">Play card</span>
                <span className="text-xs text-white/80">Music and animation will start</span>
              </button>
            )}
          </div>
          <p className="text-center text-[11px] text-[#b8b3d9]">Made free at ToolsCresta</p>

          {image && !sharedCard && (
            <div className="w-full space-y-3">
              <button type="button" disabled={sharing} onClick={() => void shareWhatsApp()}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-5 py-3.5 text-sm font-extrabold text-[#0b2e1a] shadow-lg transition hover:-translate-y-0.5 disabled:opacity-50">
                <MessageCircle className="w-5 h-5" /> {sharing ? 'Creating link...' : 'Share on WhatsApp'}
              </button>
              <div className="flex flex-wrap justify-center gap-2.5">
                <button type="button" onClick={() => void downloadPng()}
                  className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-extrabold text-slate-900 transition hover:-translate-y-0.5">
                  <Download className="w-4 h-4" /> Download PNG
                </button>
                {animated && webmSupported && (
                  <button type="button" disabled={recording} onClick={() => void downloadWebm()}
                    className="inline-flex items-center gap-2 rounded-full border border-[#ffd166]/70 px-5 py-3 text-sm font-extrabold text-[#ffd166] transition hover:-translate-y-0.5 disabled:opacity-50">
                    <Film className="w-4 h-4" /> {recording ? 'Recording...' : 'Animated + Music (WebM)'}
                  </button>
                )}
                <button type="button" disabled={sharing} onClick={() => void copyShareLink()}
                  className="inline-flex items-center gap-2 rounded-full border border-white/25 px-5 py-3 text-sm font-bold text-white transition hover:-translate-y-0.5 disabled:opacity-50">
                  <Link2 className="w-4 h-4" /> Copy share link
                </button>
                <button type="button" onClick={() => void shareFile()}
                  className="inline-flex items-center gap-2 rounded-full border border-white/25 px-5 py-3 text-sm font-bold text-white transition hover:-translate-y-0.5">
                  <Share2 className="w-4 h-4" /> Share
                </button>
                <button type="button" disabled={busy || !ready || !hasToken} onClick={() => void generate()}
                  title={!hasToken ? 'Complete verification below first' : undefined}
                  className="inline-flex items-center gap-2 rounded-full border border-white/25 px-5 py-3 text-sm font-bold text-white transition hover:-translate-y-0.5 disabled:opacity-45">
                  <RefreshCcw className="w-4 h-4" /> Regenerate{remaining !== null ? ` (${remaining} left)` : ''}
                </button>
              </div>
              {shareUrl && <p className="break-all text-center text-xs text-[#cfc8e8]">{shareUrl} <span className="text-[#b8b3d9]">(live for 30 days)</span></p>}
            </div>
          )}
          {image && sharedCard && (
            <div className="flex flex-wrap justify-center gap-2.5">
              <button type="button" onClick={() => void downloadPng()}
                className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-extrabold text-slate-900">
                <Download className="w-4 h-4" /> Download PNG
              </button>
              {animated && webmSupported && (
                <button type="button" disabled={recording} onClick={() => void downloadWebm()}
                  className="inline-flex items-center gap-2 rounded-full border border-[#ffd166]/70 px-5 py-3 text-sm font-extrabold text-[#ffd166] disabled:opacity-50">
                  <Film className="w-4 h-4" /> {recording ? 'Recording...' : 'Animated + Music (WebM)'}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="order-2 lg:order-1 acm-glass p-5 space-y-5 lg:sticky lg:top-20">
          <div>
            <p className="mb-2 text-xs font-bold text-[#e8e2f5]">Occasion</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Occasion">
              {CATEGORIES.map(c => (
                <button type="button" key={c.value} aria-pressed={category === c.value}
                  onClick={() => selectCategory(c.value)} className={chip(category === c.value)}>{c.label}</button>
              ))}
            </div>
          </div>
          {category === 'new-year' && (
            <div>
              <p className="mb-2 text-xs font-bold text-[#e8e2f5]">New Year styles — tap to fill the prompt</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="New Year card styles">
                {NEW_YEAR_STYLES.map(s => (
                  <button type="button" key={s.label} aria-pressed={prompt === s.prompt}
                    onClick={() => setPrompt(s.prompt)} className={chip(prompt === s.prompt) + ' min-h-11'}>{s.label}</button>
                ))}
              </div>
            </div>
          )}
          <div>
            <p className="mb-2 text-xs font-bold text-[#e8e2f5]">Style</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Style">
              {STYLES.map(s => (
                <button type="button" key={s.value} aria-pressed={style === s.value}
                  onClick={() => setStyle(s.value)} className={chip(style === s.value)}>{s.label}</button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-xs font-bold text-[#e8e2f5]">Card size</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Card size">
              {RATIOS.map(r => (
                <button type="button" key={r.value} aria-pressed={ratio === r.value}
                  onClick={() => setRatio(r.value)} className={chip(ratio === r.value)}>{r.label}</button>
              ))}
            </div>
          </div>
          <label className={labelCls}>Describe your card
            <textarea rows={3} maxLength={300} value={prompt} onChange={e => setPrompt(e.target.value)}
              placeholder="e.g. pink flowers and gold balloons for my sister" className={inputCls} />
            <span className="flex items-center justify-between text-xs font-normal text-[#b8b3d9]">
              <span>{prompt.length}/300 characters</span>
              <button type="button" onClick={() => setPrompt(SURPRISE[Math.floor(Math.random() * SURPRISE.length)])}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#ffd166]/60 px-3 py-1.5 font-bold text-[#ffd166] hover:bg-[#ffd166]/10">
                <Dices className="w-3.5 h-3.5" /> Surprise me
              </button>
            </span>
          </label>
          <label className={labelCls}>Headline (name / greeting)
            <input maxLength={40} value={headline} onChange={e => setHeadline(e.target.value)}
              placeholder="Write your headline" className={inputCls} />
          </label>
          <label className={labelCls}>Message
            <input maxLength={80} value={message} onChange={e => setMessage(e.target.value)}
              placeholder="Write your message" className={inputCls} />
          </label>
          <p className="-mt-2 text-[11px] text-[#b8b3d9]">Changing text is free — it never uses a new AI card.</p>

          <div className="space-y-3 rounded-2xl border border-white/10 bg-black/20 p-4">
            <p className="text-xs font-bold text-[#e8e2f5]">Text style</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Headline font">
              {FONTS.map(f => (
                <button type="button" key={f.value} aria-pressed={font === f.value}
                  onClick={() => setFont(f.value)} className={chip(font === f.value)}
                  style={{ fontFamily: f.family }}>{f.label}</button>
              ))}
            </div>
            <label className="flex items-center gap-3 text-xs font-bold text-[#e8e2f5]">Size
              <input type="range" min={24} max={64} value={textSize} aria-label="Headline size"
                onChange={e => setTextSize(Number(e.target.value))} className="flex-1 accent-[#ff7ac6]" />
              <span className="w-8 text-right font-normal">{textSize}</span>
            </label>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#e8e2f5]">Colour</span>
              {['#ffffff', '#ffd166', '#ff7ac6', '#17121f'].map(c => (
                <button type="button" key={c} aria-label={`Text colour ${c}`} aria-pressed={textColor === c}
                  onClick={() => setTextColor(c)}
                  className={`h-7 w-7 rounded-full border-2 ${textColor === c ? 'border-[#ffd166]' : 'border-white/30'}`}
                  style={{ backgroundColor: c }} />
              ))}
              <input type="color" value={textColor} aria-label="Custom text colour"
                onChange={e => setTextColor(e.target.value)} className="h-8 w-10 cursor-pointer rounded bg-transparent" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-[#e8e2f5]">Position</span>
              {(['top', 'middle', 'bottom'] as const).map(pos => (
                <button type="button" key={pos} aria-pressed={position === pos}
                  onClick={() => setPosition(pos)} className={chip(position === pos)}>
                  {pos[0].toUpperCase() + pos.slice(1)}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-[#e8e2f5]">Effect</span>
              {(['shadow', 'gradient', 'outline', 'none'] as const).map(fx => (
                <button type="button" key={fx} aria-pressed={effect === fx}
                  onClick={() => setEffect(fx)} className={chip(effect === fx)}>
                  {fx[0].toUpperCase() + fx.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/20 p-4">
            <button type="button" aria-label={playing ? 'Pause music' : 'Play music'}
              onClick={() => (playing ? stopTune() : playTune(tune))}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-[#ff7ac6] to-[#ffd166] text-[#24102b] shadow-lg transition hover:scale-105">
              {playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
            </button>
            <label className="flex-1 text-xs font-bold text-[#e8e2f5]">Music
              <select aria-label="Music tune" value={tune}
                onChange={e => { setTune(e.target.value); if (playingRef.current) playTune(e.target.value); }}
                className={`${inputCls} mt-1`}>
                <option value="birthday">Birthday tune</option>
                <option value="wedding">Wedding piano</option>
                <option value="new-year">New Year celebration</option>
                <option value="anniversary">Anniversary piano</option>
                <option value="eid">Eid instrumental</option>
                <option value="general">Cheerful</option>
                <option value="none">No music</option>
              </select>
            </label>
            <label className="text-xs font-bold text-[#e8e2f5]">Volume
              <input type="range" min={0} max={100} value={volume} aria-label="Music volume"
                onChange={e => setVolume(Number(e.target.value))} className="mt-2 w-20 accent-[#ffd166]" />
            </label>
          </div>

          <label className="flex items-center gap-2.5 text-sm font-semibold text-[#e8e2f5]">
            <input type="checkbox" checked={animated} onChange={e => setAnimated(e.target.checked)} className="h-4 w-4 accent-[#ff7ac6]" />
            Animated card (confetti, floating effects, 3D tilt, shine)
          </label>
          <button type="button" disabled={busy || !ready || !hasToken} onClick={() => void generate()}
            title={!ready ? 'Requires Cloudflare Workers AI and verification' : !hasToken ? 'Complete verification below first' : undefined}
            className="w-full rounded-full bg-gradient-to-r from-[#ff7ac6] to-[#ffd166] px-5 py-4 text-base font-extrabold text-[#24102b] shadow-[0_10px_26px_rgba(255,122,198,.35)] transition hover:-translate-y-0.5 hover:scale-[1.01] active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0">
            {busy ? 'Designing your card...' : image && !sharedCard ? 'Generate New Card' : 'Generate Card'}
          </button>
          <p role="status" className="min-h-[20px] text-center text-sm text-[#cfc8e8]">
            {status || (!ready
              ? 'AI Card Maker connects after Cloudflare Workers AI verification is ready. Free templates still work.'
              : !hasToken ? 'Complete the anti-bot verification below, then generate your card.' : '')}
          </p>
          {remaining !== null && <p className="text-center text-xs text-[#b8b3d9]">Free AI cards left today: {remaining}</p>}
        </div>
      </div>
    </section>
  );
};
