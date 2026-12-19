import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarPlus, Clock, MapPin, MessageCircle, Music, Pause, Sparkles } from 'lucide-react';
import { decodeInvite, formatInviteDate, inviteIcs, themeById, type InviteData, type InviteTheme } from '../utils/invite';

const scriptFont = '"Snell Roundhand", "Brush Script MT", "Segoe Script", cursive';
const serifFont = 'Georgia, "Times New Roman", serif';
const sansFont = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
/** Each theme carries its own typeface so templates feel genuinely different. */
const themeFont = (theme: InviteTheme) =>
  theme.font === 'serif' ? serifFont : theme.font === 'sans' ? sansFont : scriptFont;
/** Cover frame shape per theme: double rule, arch, single minimal line, or bold band. */
const frameClass = (theme: InviteTheme, inner: boolean) => {
  if (theme.frame === 'arch') return inner ? 'inset-6 rounded-t-[10rem] rounded-b-[2rem] sm:inset-8' : 'inset-4 rounded-t-[11rem] rounded-b-[2rem] sm:inset-6';
  if (theme.frame === 'bold') return inner ? 'inset-5 rounded-[1.4rem] border-4 sm:inset-7' : 'inset-3 rounded-[1.8rem] sm:inset-5';
  if (theme.frame === 'minimal') return inner ? 'hidden' : 'inset-5 rounded-none sm:inset-7';
  return inner ? 'inset-6 rounded-[1.7rem] sm:inset-8' : 'inset-4 rounded-[2rem] sm:inset-6';
};

/** Gentle generated melody — no copyrighted music file is shipped. */
function useGeneratedMusic() {
  const ctxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | undefined>(undefined);
  const [playing, setPlaying] = useState(false);

  const stop = useCallback(() => {
    window.clearInterval(timerRef.current);
    timerRef.current = undefined;
    setPlaying(false);
  }, []);

  const start = useCallback(() => {
    try {
      ctxRef.current ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const ctx = ctxRef.current;
      void ctx.resume();
      // A soft pentatonic arpeggio, generated live in the guest's browser.
      const notes = [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 440, 587.33];
      let step = 0;
      const playNote = () => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = notes[step % notes.length];
        gain.gain.setValueAtTime(0.0001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.4);
        osc.connect(gain).connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 1.5);
        step += 1;
      };
      playNote();
      timerRef.current = window.setInterval(playNote, 900);
      setPlaying(true);
    } catch {
      setPlaying(false);
    }
  }, []);

  useEffect(() => () => { window.clearInterval(timerRef.current); void ctxRef.current?.close(); }, []);
  return { playing, start, stop };
}

function useCountdown(startsAt: string) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const diff = Math.max(0, new Date(startsAt).getTime() - now);
  return {
    days: Math.floor(diff / 86400000),
    hours: Math.floor(diff / 3600000) % 24,
    minutes: Math.floor(diff / 60000) % 60,
    seconds: Math.floor(diff / 1000) % 60,
    passed: diff === 0
  };
}

const Reveal: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting) { setVisible(true); observer.disconnect(); }
    }, { threshold: 0.18 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className={className} style={{
      opacity: visible ? 1 : 0,
      transform: visible ? 'none' : 'translateY(26px)',
      transition: 'opacity .9s ease, transform .9s ease'
    }}>{children}</div>
  );
};

/** Scratch-to-reveal date panel: canvas erase layer + keyboard fallback. */
const ScratchReveal: React.FC<{ theme: InviteTheme; startsAt: string }> = ({ theme, startsAt }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scratching = useRef(false);
  const [revealed, setRevealed] = useState(false);
  const [petals, setPetals] = useState(false);
  const when = formatInviteDate(startsAt);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(300, Math.round(rect.width * 2));
    canvas.height = Math.max(180, Math.round(rect.height * 2));
    ctx.fillStyle = theme.accent;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = theme.dark ? '#16294F' : '#FFFFFF';
    ctx.font = `700 ${Math.round(canvas.width / 16)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('SCRATCH HERE', canvas.width / 2, canvas.height / 2 - 6);
    ctx.font = `${Math.round(canvas.width / 26)}px Georgia, serif`;
    ctx.fillText('Use your finger or cursor', canvas.width / 2, canvas.height / 2 + canvas.width / 18);
  }, [theme]);

  const erase = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left) * (canvas.width / rect.width);
    const y = (clientY - rect.top) * (canvas.height / rect.height);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, canvas.width / 11, 0, Math.PI * 2);
    ctx.fill();
  };

  const finish = () => {
    if (revealed) return;
    setRevealed(true);
    setPetals(true);
    window.setTimeout(() => setPetals(false), 4200);
  };

  return (
    <div className="relative mx-auto w-full max-w-sm">
      {petals && (
        <div aria-hidden className="pointer-events-none absolute inset-0 z-20 overflow-visible">
          {Array.from({ length: 26 }).map((_, i) => (
            <span key={i} className="tc-petal" style={{
              left: `${(i * 37) % 100}%`,
              background: i % 3 ? theme.accent : theme.soft,
              animationDelay: `${(i % 9) * 0.14}s`
            }} />
          ))}
        </div>
      )}
      <div className="relative overflow-hidden rounded-[2rem] border px-6 py-10 text-center shadow-sm"
        style={{ background: theme.panel, borderColor: theme.soft, color: theme.ink }}>
        <p className="text-[11px] font-bold uppercase tracking-[0.3em]" style={{ color: theme.accent }}>You&apos;re invited</p>
        <p className="mt-3 text-2xl" style={{ fontFamily: serifFont }}>{when.day}</p>
        <p className="mt-1 text-3xl font-bold" style={{ fontFamily: serifFont }}>{when.date}</p>
        <p className="mt-2 text-lg" style={{ color: theme.accent }}>{when.time}</p>
        {!revealed && (
          <canvas ref={canvasRef} role="button" tabIndex={0}
            aria-label="Scratch to reveal the date, or press Enter to reveal it"
            className="absolute inset-0 h-full w-full cursor-pointer touch-none"
            onPointerDown={e => { scratching.current = true; erase(e.clientX, e.clientY); }}
            onPointerMove={e => { if (scratching.current) erase(e.clientX, e.clientY); }}
            onPointerUp={() => { scratching.current = false; }}
            onPointerLeave={() => { scratching.current = false; }}
            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); finish(); } }}
          />
        )}
      </div>
      {!revealed && (
        <button type="button" onClick={finish} className="mx-auto mt-3 block text-xs font-semibold underline underline-offset-4" style={{ color: theme.accent }}>
          Reveal the date without scratching
        </button>
      )}
      <style>{`.tc-petal{position:absolute;top:-12px;width:10px;height:14px;border-radius:70% 0 70% 0;opacity:.9;animation:tc-fall 3.4s ease-in forwards}@keyframes tc-fall{to{transform:translateY(340px) rotate(340deg);opacity:0}}`}</style>
    </div>
  );
};

const Ornament: React.FC<{ theme: InviteTheme }> = ({ theme }) => (
  <div aria-hidden className="mx-auto flex max-w-[220px] items-center gap-3" style={{ color: theme.accent }}>
    <span className="h-px flex-1" style={{ background: theme.accent, opacity: 0.55 }} />
    <Sparkles className="h-4 w-4" />
    <span className="h-px flex-1" style={{ background: theme.accent, opacity: 0.55 }} />
  </div>
);

export const InviteView: React.FC = () => {
  const data = useMemo<InviteData | null>(() => decodeInvite(window.location.hash), []);
  const [opened, setOpened] = useState(false);
  const music = useGeneratedMusic();
  const countdown = useCountdown(data?.startsAt || new Date().toISOString());

  useEffect(() => {
    document.title = data
      ? (data.kind === 'wedding' ? 'Wedding Invitation — ' : 'Birthday Invitation — ') + data.names
      : 'Invitation | ToolsCresta';
    let meta = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (!meta) { meta = document.createElement('meta'); meta.name = 'robots'; document.head.appendChild(meta); }
    meta.content = 'noindex, nofollow';
  }, [data]);

  if (!data) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#FBF6EC] px-5 py-16 text-center">
        <div className="max-w-md">
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-[#B08A3C]">ToolsCresta Invitation</p>
          <h1 className="mt-4 text-3xl font-bold text-[#4A3421]" style={{ fontFamily: serifFont }}>This invitation link looks broken</h1>
          <p className="mt-3 leading-relaxed text-[#6B5138]">
            The link may have been cut short when it was copied or forwarded. Please ask the host to send the complete link again — the whole invitation travels inside the link itself.
          </p>
          <a href="/" className="mt-7 inline-block rounded-full bg-[#4A3421] px-6 py-3 text-sm font-bold text-white">Make your own free invitation</a>
        </div>
      </main>
    );
  }

  const theme = themeById(data.theme, data.kind);
  const when = formatInviteDate(data.startsAt);
  const isWedding = data.kind === 'wedding';
  const mapUrl = data.venue ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(data.venue) : '';
  const replyUrl = data.whatsapp
    ? 'https://wa.me/' + data.whatsapp + '?text=' + encodeURIComponent(
        isWedding ? `Assalamualaikum! Thank you for the invitation to ${data.names}'s wedding.`
                  : `Hi! Thank you for the invitation to ${data.names}'s birthday.`)
    : '';

  const downloadIcs = () => {
    const blob = new Blob([inviteIcs(data)], { type: 'text/calendar' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'toolscresta-invitation.ics';
    a.click();
    URL.revokeObjectURL(url);
  };

  const open = () => { setOpened(true); music.start(); };

  const decor = {
    backgroundImage: `radial-gradient(circle at 0 0, ${theme.soft} 0, transparent 34%), radial-gradient(circle at 100% 0, ${theme.soft} 0, transparent 34%), radial-gradient(circle at 0 100%, ${theme.soft} 0, transparent 34%), radial-gradient(circle at 100% 100%, ${theme.soft} 0, transparent 34%)`
  };
  return (
    <main className="min-h-screen" style={{ background: theme.bg, color: theme.ink, ...decor }}>
      {/* Tap-to-open cover: music can only start after a tap, so the cover
          is both the ceremony and the browser-permission moment. */}
      {!opened && (
        <button type="button" onClick={open} aria-label="Tap to open the invitation"
          className="fixed inset-0 z-40 flex w-full flex-col items-center justify-center px-6 text-center"
          style={{ background: `radial-gradient(circle at 0 0, ${theme.soft} 0, transparent 36%), radial-gradient(circle at 100% 0, ${theme.soft} 0, transparent 36%), radial-gradient(circle at 0 100%, ${theme.soft} 0, transparent 36%), radial-gradient(circle at 100% 100%, ${theme.soft} 0, transparent 36%), radial-gradient(circle at 50% 30%, ${theme.panel}, ${theme.bg} 72%)`, color: theme.ink }}>
          <span aria-hidden className={`pointer-events-none absolute border ${frameClass(theme, false)}`} style={{ borderColor: theme.accent, opacity: 0.45 }} />
          <span aria-hidden className={`pointer-events-none absolute border ${frameClass(theme, true)}`} style={{ borderColor: theme.accent, opacity: 0.25 }} />
          <span className="text-[11px] font-bold uppercase tracking-[0.35em]" style={{ color: theme.accent }}>
            {isWedding ? 'The Wedding Invitation of' : 'You are invited to celebrate'}
          </span>
          {data.photo && <img src={data.photo} alt="" className="mt-7 h-28 w-28 rounded-full border-4 object-cover shadow-lg" style={{ borderColor: theme.accent }} />}
          <span className="mt-6 block text-5xl leading-tight sm:text-6xl" style={{ fontFamily: themeFont(theme) }}>{data.names}</span>
          <span className="mt-8 inline-flex animate-pulse items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold text-white shadow-lg" style={{ background: theme.accent }}>
            <Music className="h-4 w-4" /> Tap to open
          </span>
          <span className="mt-4 text-xs opacity-70">Sound on for the full invitation</span>
        </button>
      )}

      <button type="button" onClick={() => (music.playing ? music.stop() : music.start())}
        aria-label={music.playing ? 'Pause music' : 'Play music'}
        className="fixed right-4 top-4 z-30 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[11px] font-bold uppercase tracking-widest text-white shadow-lg"
        style={{ background: theme.accent }}>
        {music.playing ? <Pause className="h-3.5 w-3.5" /> : <Music className="h-3.5 w-3.5" />}
        {music.playing ? 'Playing' : 'Music'}
      </button>

      <section className="mx-auto flex min-h-[92vh] w-full max-w-2xl flex-col items-center justify-center px-5 py-20 text-center">
        {data.opening && <p className="max-w-xl text-lg leading-relaxed" style={{ fontFamily: serifFont }}>{data.opening}</p>}
        <p className="mt-8 text-[11px] font-bold uppercase tracking-[0.35em]" style={{ color: theme.accent }}>
          {data.subtitle || (isWedding ? 'Request the honour of your presence' : 'Join us for a birthday celebration')}
        </p>
        {data.photo && <img src={data.photo} alt="" className="mt-8 h-36 w-36 rounded-full border-4 object-cover shadow-xl" style={{ borderColor: theme.accent }} />}
        <h1 className="mt-6 text-6xl leading-tight sm:text-7xl" style={{ fontFamily: themeFont(theme) }}>{data.names}</h1>
        {!isWedding && data.age && (
          <p className="mt-4 text-2xl font-bold" style={{ fontFamily: serifFont, color: theme.accent }}>Turning {data.age}!</p>
        )}
        <div className="mt-8 w-full"><Ornament theme={theme} /></div>
        <p className="mt-8 text-lg" style={{ fontFamily: serifFont }}>{when.day}, {when.date}</p>
        <p className="mt-1 inline-flex items-center gap-2 text-base opacity-80"><Clock className="h-4 w-4" /> {when.time}</p>
        <p className="mt-14 text-[10px] font-bold uppercase tracking-[0.4em] opacity-60">Scroll</p>
        <span aria-hidden className="mt-2 block h-12 w-px" style={{ background: theme.accent }} />
      </section>

      {data.message && (
        <Reveal className="mx-auto w-full max-w-2xl px-5 py-14 text-center">
          <Ornament theme={theme} />
          <p className="mx-auto mt-8 max-w-xl text-xl leading-relaxed" style={{ fontFamily: serifFont }}>{data.message}</p>
        </Reveal>
      )}

      <Reveal className="mx-auto w-full max-w-2xl px-5 py-14 text-center">
        <h2 className="text-3xl" style={{ fontFamily: themeFont(theme), color: theme.accent }}>Scratch to reveal</h2>
        <div className="mt-7"><ScratchReveal theme={theme} startsAt={data.startsAt} /></div>
      </Reveal>

      <Reveal className="mx-auto w-full max-w-2xl px-5 py-14 text-center">
        <p className="text-[11px] font-bold uppercase tracking-[0.35em]" style={{ color: theme.accent }}>
          {countdown.passed ? 'The celebration has begun' : isWedding ? 'Until the wedding' : 'Until the party'}
        </p>
        <div className="mx-auto mt-7 grid max-w-md grid-cols-4 gap-2.5">
          {([['Days', countdown.days], ['Hours', countdown.hours], ['Minutes', countdown.minutes], ['Seconds', countdown.seconds]] as const).map(([label, value]) => (
            <div key={label} className="rounded-2xl border px-2 py-4 shadow-sm" style={{ background: theme.panel, borderColor: theme.soft }}>
              <p className="text-3xl font-bold tabular-nums" style={{ fontFamily: serifFont }}>{String(value).padStart(2, '0')}</p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-widest opacity-60">{label}</p>
            </div>
          ))}
        </div>
      </Reveal>

      {data.venue && (
        <Reveal className="mx-auto w-full max-w-2xl px-5 py-14 text-center">
          <h2 className="text-3xl" style={{ fontFamily: themeFont(theme), color: theme.accent }}>{isWedding ? 'The venue' : 'Party venue'}</h2>
          <p className="mx-auto mt-6 inline-flex max-w-xl items-start gap-2 text-lg leading-relaxed" style={{ fontFamily: serifFont }}>
            <MapPin className="mt-1 h-5 w-5 shrink-0" style={{ color: theme.accent }} /> {data.venue}
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a href={mapUrl} target="_blank" rel="noreferrer" className="rounded-full px-6 py-3 text-sm font-bold text-white shadow" style={{ background: theme.accent }}>View on Map</a>
            <button type="button" onClick={downloadIcs} className="inline-flex items-center gap-2 rounded-full border px-6 py-3 text-sm font-bold" style={{ borderColor: theme.accent, color: theme.accent }}>
              <CalendarPlus className="h-4 w-4" /> Add to Calendar
            </button>
          </div>
        </Reveal>
      )}

      {replyUrl && (
        <Reveal className="mx-auto w-full max-w-2xl px-5 py-14 text-center">
          <h2 className="text-3xl" style={{ fontFamily: themeFont(theme), color: theme.accent }}>Kindly reply</h2>
          <p className="mx-auto mt-4 max-w-md leading-relaxed opacity-80">Let the host know you are coming — one tap opens WhatsApp with a message ready to send.</p>
          <a href={replyUrl} target="_blank" rel="noreferrer" className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#25D366] px-7 py-3.5 text-sm font-bold text-white shadow-lg">
            <MessageCircle className="h-4 w-4" /> Reply on WhatsApp
          </a>
        </Reveal>
      )}

      <footer className="mx-auto w-full max-w-2xl px-5 pb-16 pt-10 text-center">
        <Ornament theme={theme} />
        <p className="mt-8 text-3xl" style={{ fontFamily: themeFont(theme) }}>{data.names}</p>
        <p className="mt-2 text-sm opacity-70">{when.date} · {when.time}</p>
        <p className="mt-10 text-xs opacity-60">
          Made free with <a href={isWedding ? '/wedding-card-maker/' : '/birthday-card-maker/'} className="font-bold underline underline-offset-2">ToolsCresta Card Maker</a>
        </p>
      </footer>
    </main>
  );
};
