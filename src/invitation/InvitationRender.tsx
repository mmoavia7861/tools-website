/**
 * Guest invitation render — the SAME component powers the builder live
 * preview and the shared /invite/:id page, so preview == published.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  InvitationData, RsvpEntry, calendarLinks, formatInviteDate, mapsLink, themeById, FONTS,
} from './data';
import { InviteMusicPlayer } from './music';
import './invitation.css';

function ScratchBox({ label, accent, accent2, scratchEnabled, children }: {
  label: string; accent: string; accent2: string; scratchEnabled: boolean; children: React.ReactNode;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [revealed, setRevealed] = useState(!scratchEnabled);

  useEffect(() => { setRevealed(!scratchEnabled); }, [scratchEnabled]);

  useEffect(() => {
    if (revealed) return;
    const box = boxRef.current;
    const canvas = canvasRef.current;
    if (!box || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const paint = () => {
      canvas.width = box.offsetWidth;
      canvas.height = box.offsetHeight;
      const g = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      g.addColorStop(0, accent2);
      g.addColorStop(0.5, '#f3e2a0');
      g.addColorStop(1, accent);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(60,45,10,.85)';
      ctx.font = '600 17px Poppins, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Scratch here', canvas.width / 2, canvas.height / 2 + 6);
    };
    paint();
    let down = false;
    let moves = 0;
    const reveal = () => {
      setRevealed(true);
      confetti({ particleCount: 80, spread: 75, origin: { y: 0.7 }, colors: [accent, accent2, '#ffffff'] });
    };
    const check = () => {
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let clear = 0;
      let total = 0;
      for (let i = 3; i < img.length; i += 40) { total++; if (img[i] < 40) clear++; }
      if (total && clear / total > 0.45) reveal();
    };
    const scratchAt = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(e.clientX - r.left, e.clientY - r.top, 28, 0, Math.PI * 2);
      ctx.fill();
      if (++moves % 12 === 0) check();
    };
    const onDown = (e: PointerEvent) => { down = true; scratchAt(e); };
    const onMove = (e: PointerEvent) => { if (down) scratchAt(e); };
    const onUp = () => { down = false; };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [revealed, accent, accent2]);

  return (
    <div>
      <p className="invite-scratch-label">{label}</p>
      <div className="invite-scratch-box" ref={boxRef}>
        <div className="invite-scratch-under">{children}</div>
        {!revealed && <canvas className="invite-scratch-top" ref={canvasRef} aria-label={label} />}
      </div>
      {!revealed && (
        <button type="button" className="invite-tap-reveal" onClick={() => {
          setRevealed(true);
          confetti({ particleCount: 80, spread: 75, origin: { y: 0.7 }, colors: [accent, accent2, '#ffffff'] });
        }}>
          Tap to reveal
        </button>
      )}
    </div>
  );
}

function Countdown({ dateISO }: { dateISO: string }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const diff = new Date(dateISO).getTime() - now;
  if (!dateISO || Number.isNaN(diff)) return null;
  if (diff <= 0) return <p className="invite-message">Thank you for being part of our special day.</p>;
  const parts: [number, string][] = [
    [Math.floor(diff / 864e5), 'Days'],
    [Math.floor(diff / 36e5) % 24, 'Hours'],
    [Math.floor(diff / 6e4) % 60, 'Minutes'],
    [Math.floor(diff / 1e3) % 60, 'Seconds'],
  ];
  return (
    <div className="invite-countdown" aria-label="Countdown to the event">
      {parts.map(([value, label]) => (
        <div key={label}><span>{value}</span><small>{label}</small></div>
      ))}
    </div>
  );
}

export function InvitationRender({ data, inviteId, preview = false, onRsvp }: {
  data: InvitationData;
  inviteId?: string;
  preview?: boolean;
  onRsvp?: (entry: Omit<RsvpEntry, 'at'>) => Promise<boolean>;
}) {
  const theme = themeById(data.theme);
  const accent = data.customColor || theme.accent;
  const font = FONTS.find(f => f.id === data.font) || FONTS[0];
  const [opened, setOpened] = useState(preview);
  const [musicOn, setMusicOn] = useState(false);
  const playerRef = useRef<InviteMusicPlayer | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [rsvpDone, setRsvpDone] = useState(false);
  const [rsvpError, setRsvpError] = useState('');
  const [showMap, setShowMap] = useState(false);

  const vars = {
    '--invite-bg': theme.bg,
    '--invite-surface': theme.surface,
    '--invite-ink': theme.ink,
    '--invite-muted': theme.muted,
    '--invite-accent': accent,
    '--invite-accent2': theme.accent2,
    '--invite-font': font.family,
  } as React.CSSProperties;

  // Scroll reveal (IntersectionObserver; no scroll locking, reduced-motion safe via CSS).
  useEffect(() => {
    if (!opened || !rootRef.current) return;
    const els = rootRef.current.querySelectorAll('.invite-reveal');
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) entry.target.classList.add('invite-reveal-in');
      });
    }, { threshold: 0.15 });
    els.forEach(el => io.observe(el));
    return () => io.disconnect();
  }, [opened, data]);

  useEffect(() => () => playerRef.current?.stop(), []);

  const openInvitation = () => {
    setOpened(true);
    if (data.musicId !== 'none') {
      let pref = 'on';
      try { pref = localStorage.getItem('inviteMusic') || 'on'; } catch { /* storage off */ }
      if (pref !== 'off') {
        playerRef.current = playerRef.current || new InviteMusicPlayer();
        playerRef.current.play(data.musicId);
        setMusicOn(true);
      }
    }
    confetti({ particleCount: 90, spread: 80, origin: { y: 0.4 }, colors: [accent, theme.accent2, '#ffffff'] });
  };

  const toggleMusic = () => {
    playerRef.current = playerRef.current || new InviteMusicPlayer();
    if (musicOn) {
      playerRef.current.stop();
      setMusicOn(false);
      try { localStorage.setItem('inviteMusic', 'off'); } catch { /* ignore */ }
    } else if (data.musicId !== 'none') {
      playerRef.current.play(data.musicId);
      setMusicOn(true);
      try { localStorage.setItem('inviteMusic', 'on'); } catch { /* ignore */ }
    }
  };

  const date = data.dateISO ? formatInviteDate(data.dateISO) : null;
  const cal = useMemo(() => (data.dateISO ? calendarLinks(data, inviteId || 'invitation') : null), [data, inviteId]);
  const map = mapsLink(data);
  const frameClass = 'invite-frame invite-frame-' + (data.decoration || 'arch');

  const submitRsvp = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!onRsvp) return;
    const form = new FormData(e.currentTarget);
    const ok = await onRsvp({
      name: String(form.get('name') || '').slice(0, 60),
      attending: form.get('attending') === 'yes',
      guests: Math.min(20, Math.max(1, parseInt(String(form.get('guests') || '1'), 10) || 1)),
      message: String(form.get('message') || '').slice(0, 300),
    });
    if (ok) setRsvpDone(true);
    else setRsvpError('RSVP could not be sent. Please try again.');
  };

  return (
    <div className={'invite-root' + (preview ? ' invite-root-preview' : '')} style={vars} ref={rootRef}>
      {opened && data.musicId !== 'none' && (
        <button
          type="button"
          className={'invite-music-btn' + (musicOn ? '' : ' invite-music-btn-off')}
          aria-label={musicOn ? 'Turn music off' : 'Turn music on'}
          onClick={toggleMusic}
        >
          ♪
        </button>
      )}

      {!preview && (
        <section className={'invite-cover' + (opened ? ' invite-cover-opened' : '')} aria-hidden={opened}>
          <div className={frameClass}>
            <p className="invite-cover-small">{data.eventTitle}</p>
            <h1 className="invite-cover-names">{data.names || 'Your Names'}</h1>
            {data.subtitle && <p className="invite-cover-sub">{data.subtitle}</p>}
            <button type="button" className="invite-btn" onClick={openInvitation}>
              Open Invitation
            </button>
            <p className="invite-cover-hint">
              {data.musicId !== 'none' ? 'Tap to open with music' : 'Tap to open'}
            </p>
          </div>
        </section>
      )}

      {opened && (
        <>
          <div className="invite-petals" aria-hidden="true">
            {Array.from({ length: 16 }).map((_, i) => (
              <span key={i} style={{
                left: ((i * 61) % 100) + 'vw',
                animationDuration: (7 + (i % 7)) + 's',
                animationDelay: (-i * 1.3) + 's',
                opacity: 0.35 + (i % 5) * 0.1,
              }} />
            ))}
          </div>
          <main className="invite-body">
            <section className="invite-section invite-reveal">
              <p className="invite-cover-small">{data.eventTitle}</p>
              <div className="invite-names">{data.names || 'Your Names'}</div>
              {data.subtitle && <p className="invite-message">{data.subtitle}</p>}
              <div className="invite-divider" aria-hidden="true">✦ ✦ ✦</div>
              {data.message && <p className="invite-message">{data.message}</p>}
            </section>

            {date && (
              <section className="invite-section invite-reveal">
                <ScratchBox
                  label={data.scratch ? 'Scratch to reveal the date' : 'Save the date'}
                  accent={accent} accent2={theme.accent2} scratchEnabled={data.scratch}
                >
                  <div className="invite-big-date">{date.day}, {date.date}</div>
                  <div>{date.time} onwards</div>
                </ScratchBox>
                <Countdown dateISO={data.dateISO} />
              </section>
            )}

            {(data.venueName || data.venueAddress) && (
              <section className="invite-section invite-reveal">
                <ScratchBox
                  label={data.scratch ? 'Scratch to reveal the venue' : 'Venue'}
                  accent={accent} accent2={theme.accent2} scratchEnabled={data.scratch}
                >
                  <div className="invite-big-date">{data.venueName}</div>
                  {data.venueAddress && <div>{data.venueAddress}</div>}
                </ScratchBox>
                <div className="invite-actions">
                  {cal && <a className="invite-btn" href={cal.google} target="_blank" rel="noreferrer">Add to Google Calendar</a>}
                  {cal && (
                    <a
                      className="invite-btn invite-btn-ghost"
                      href={URL.createObjectURL(new Blob([cal.ics], { type: 'text/calendar' }))}
                      download="invitation.ics"
                    >
                      Download .ics
                    </a>
                  )}
                  {map && <a className="invite-btn invite-btn-ghost" href={map} target="_blank" rel="noreferrer">Open in Google Maps</a>}
                  {map && !showMap && (
                    <button type="button" className="invite-btn invite-btn-ghost" onClick={() => setShowMap(true)}>
                      Show map
                    </button>
                  )}
                </div>
                {showMap && (data.venueName || data.venueAddress) && (
                  <iframe
                    className="invite-map"
                    title="Venue map"
                    loading="lazy"
                    src={'https://maps.google.com/maps?q=' + encodeURIComponent([data.venueName, data.venueAddress].filter(Boolean).join(', ')) + '&output=embed'}
                  />
                )}
              </section>
            )}

            {data.program.length > 0 && (
              <section className="invite-section invite-reveal">
                <h2 style={{ fontSize: 34, color: accent }}>Program</h2>
                <div className="invite-program">
                  {data.program.map((item, i) => (
                    <div className="invite-program-row" key={i}>
                      <span className="invite-program-time">{item.time}</span>
                      <span>{item.label}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {data.dressCode && (
              <section className="invite-section invite-reveal">
                <h2 style={{ fontSize: 34, color: accent }}>Dress Code</h2>
                <p className="invite-message">{data.dressCode}</p>
              </section>
            )}

            {data.photos.length > 0 && (
              <section className="invite-section invite-reveal">
                <h2 style={{ fontSize: 34, color: accent }}>Gallery</h2>
                <div className="invite-gallery">
                  {data.photos.map((src, i) => (
                    <img key={i} src={src} alt={'Invitation photo ' + (i + 1)} loading="lazy" />
                  ))}
                </div>
              </section>
            )}

            {data.rsvp && (
              <section className="invite-section invite-reveal">
                <h2 style={{ fontSize: 36, color: accent }}>Will you join us?</h2>
                {rsvpDone ? (
                  <p className="invite-message">Shukriya! Your reply has reached the host.</p>
                ) : (
                  <form className="invite-rsvp" onSubmit={submitRsvp}>
                    <input name="name" type="text" required maxLength={60} placeholder="Your name" aria-label="Your name" />
                    <label><input type="radio" name="attending" value="yes" defaultChecked /> Joyfully accepts</label>
                    <label><input type="radio" name="attending" value="no" /> Regretfully declines</label>
                    <label>
                      Guests (including you)
                      <input name="guests" type="number" min={1} max={20} defaultValue={1} style={{ width: 90 }} />
                    </label>
                    <textarea name="message" maxLength={300} placeholder="Message for the host (optional)" aria-label="Message for the host" />
                    {rsvpError && <p role="alert">{rsvpError}</p>}
                    <button className="invite-btn" type="submit" disabled={!onRsvp}>
                      {onRsvp ? 'Send RSVP' : 'RSVP opens after publishing'}
                    </button>
                  </form>
                )}
              </section>
            )}

            <section className="invite-section invite-reveal">
              <div className="invite-divider" aria-hidden="true">✦ ✦ ✦</div>
              <p className="invite-closing">We look forward to celebrating with you.</p>
              <div className="invite-names" style={{ fontSize: 36 }}>{data.names}</div>
              <p className="invite-credit">
                Made free at <a href="/invitation-maker/">ToolsCresta</a>
              </p>
            </section>
          </main>
        </>
      )}
    </div>
  );
}
