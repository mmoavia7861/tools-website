/**
 * Animated Invitation Maker — NEW standalone tool at /invitation-maker/.
 * The existing AI Card Generator / wedding / birthday pages are untouched.
 */
import React, { useMemo, useRef, useState } from 'react';
import {
  DECORATIONS, EVENTS, FONTS, InvitationData, MUSIC_CATEGORIES, MUSIC_LIBRARY,
  THEMES, defaultInvitation, trackById,
} from '../invitation/data';
import { InvitationRender } from '../invitation/InvitationRender';
import { InviteMusicPlayer } from '../invitation/music';
import { TurnstileBox } from '../invitation/TurnstileBox';

const inputCls = 'w-full rounded-xl border border-slate-300 px-3 py-2.5 text-[15px] focus:outline-none focus:ring-2 focus:ring-amber-500';
const labelCls = 'block text-sm font-semibold text-slate-700 mb-1.5';

export function InvitationMakerView({ initialData, editId, hostToken }: {
  initialData?: InvitationData; editId?: string; hostToken?: string;
} = {}) {
  const [data, setData] = useState<InvitationData>(initialData || defaultInvitation);
  const [token, setToken] = useState('');
  // Turnstile tokens are single-use: remount the widget after every publish
  // attempt so a retry/edit gets a fresh verification instead of a spent one.
  const [verifyKey, setVerifyKey] = useState(0);
  const [publishing, setPublishing] = useState(false);
  const [publishFailed, setPublishFailed] = useState(false);
  const publishingRef = useRef(false);
  // One publish intent = one idempotency key + client host token, reused
  // across automatic and manual retries of the SAME form contents so a
  // dropped connection can never create a duplicate invitation. Editing
  // the form starts a new intent.
  const intentRef = useRef<{ snapshot: string; key: string; host: string } | null>(null);
  const [error, setError] = useState('');
  const [published, setPublished] = useState<{ url: string; hostUrl: string } | null>(null);
  const [musicCategory, setMusicCategory] = useState('all');
  const [musicQuery, setMusicQuery] = useState('');
  const [playingId, setPlayingId] = useState('');
  const playerRef = useRef<InviteMusicPlayer | null>(null);

  const set = <K extends keyof InvitationData>(key: K, value: InvitationData[K]) =>
    setData(prev => ({ ...prev, [key]: value }));

  const applyEvent = (eventId: InvitationData['eventType']) => {
    const ev = EVENTS.find(e => e.id === eventId);
    if (!ev) return;
    // Defaults only — every choice stays individually changeable.
    setData(prev => ({
      ...prev,
      eventType: eventId,
      eventTitle: ev.title,
      theme: ev.theme,
      decoration: ev.decoration,
      font: ev.font,
      message: ev.message,
    }));
    setMusicCategory(ev.musicCategory);
  };

  const tracks = useMemo(() => MUSIC_LIBRARY.filter(t =>
    (musicCategory === 'all' || t.category === musicCategory)
    && (t.title + ' ' + t.mood).toLowerCase().includes(musicQuery.toLowerCase())),
  [musicCategory, musicQuery]);

  const previewTrack = (id: string) => {
    playerRef.current = playerRef.current || new InviteMusicPlayer();
    if (playingId === id) {
      playerRef.current.stop();
      setPlayingId('');
    } else {
      playerRef.current.play(id);
      setPlayingId(id);
    }
  };

  const addPhotos = async (files: FileList | null) => {
    if (!files) return;
    const room = 6 - data.photos.length;
    const chosen = Array.from(files).slice(0, Math.max(0, room));
    const out: string[] = [];
    for (const file of chosen) {
      if (!file.type.startsWith('image/')) continue;
      const url = URL.createObjectURL(file);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = reject;
          el.src = url;
        });
        const scale = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.naturalWidth * scale);
        canvas.height = Math.round(img.naturalHeight * scale);
        canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
        out.push(canvas.toDataURL('image/jpeg', 0.78));
      } catch { /* skip unreadable photo */ } finally {
        URL.revokeObjectURL(url);
      }
    }
    if (out.length) set('photos', [...data.photos, ...out].slice(0, 6));
  };

  const publish = async () => {
    if (publishingRef.current) return;
    setError('');
    if (!data.names.trim()) { setError('Please add the names first.'); return; }
    if (!data.dateISO) { setError('Please choose the event date and time.'); return; }
    if (!token) { setError('Please complete the verification below first.'); return; }
    publishingRef.current = true;
    setPublishing(true);

    const randomToken = (length: number) => {
      const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
      return [...crypto.getRandomValues(new Uint8Array(length))]
        .map(b => alphabet[b % alphabet.length]).join('');
    };
    const snapshot = JSON.stringify(data);
    if (!editId && intentRef.current?.snapshot !== snapshot) {
      intentRef.current = { snapshot, key: randomToken(32), host: randomToken(32) };
    }
    const intent = intentRef.current;
    const payload = JSON.stringify({
      invitation: data,
      token,
      host: hostToken || '',
      ...(editId || !intent ? {} : { idempotencyKey: intent.key, clientHostToken: intent.host }),
    });
    const endpoint = editId ? '/api/invite/' + encodeURIComponent(editId) + '/update' : '/api/invite';

    // A flaky connection used to surface a raw "Failed to fetch" and lose
    // the attempt. Retry network/timeout/5xx failures automatically with
    // the same idempotency key (the server dedupes), and never show the
    // raw browser error — the form stays filled either way.
    let lastError = '';
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        if (attempt > 0) await new Promise(r => setTimeout(r, 1200 * attempt));
        try {
          const controller = new AbortController();
          const timer = window.setTimeout(() => controller.abort(), 25000);
          let res: Response;
          try {
            res = await fetch(endpoint, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: payload,
              signal: controller.signal,
            });
          } finally {
            window.clearTimeout(timer);
          }
          const body = await res.json().catch(() => null);
          if (res.ok && body?.success) {
            const url = window.location.origin + '/invite/' + (body.id || editId) + '/';
            setPublished({ url, hostUrl: url + '?host=' + (body.hostToken || hostToken || '') });
            setPublishFailed(false);
            intentRef.current = null;
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
          }
          lastError = body?.error || 'Publishing failed. Please try again.';
          // Client errors (validation, verification, daily limit) will not
          // fix themselves by retrying — stop and show the real message.
          if (res.status < 500) break;
        } catch {
          lastError = 'Connection problem while publishing. Your details are still here — please verify again and tap “Try publishing again”.';
        }
      }
      setPublishFailed(true);
      setError(lastError || 'Publishing failed. Please try again.');
    } finally {
      publishingRef.current = false;
      setPublishing(false);
      setToken('');
      setVerifyKey(k => k + 1);
    }
  };

  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); } catch { /* clipboard unavailable */ }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <header className="mb-6 text-center">
        <h1 className="text-3xl font-extrabold text-slate-900 sm:text-4xl">Animated Invitation Maker</h1>
        <p className="mx-auto mt-2 max-w-2xl text-slate-600">
          Create a free animated invitation link with music, scratch-to-reveal date and venue,
          countdown, map and RSVP — for mehndi, nikah, baraat, walima, birthday and more.
          No sign-up. The link stays live for 180 days and is not listed on search engines.
        </p>
        <a href="/ai-card-generator/" className="mx-auto mt-6 flex max-w-3xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-300 bg-blue-50 px-5 py-4 text-left shadow-sm hover:bg-blue-100">
          <span>
            <strong className="block text-base text-blue-900">✨ AI Card Maker</strong>
            <span className="text-sm text-blue-800">Prefer a downloadable AI card image or animated card file instead of an invitation link?</span>
          </span>
          <span className="rounded-full bg-blue-600 px-5 py-2.5 text-sm font-bold text-white">Open AI Card Maker →</span>
        </a>
      </header>

      {published && (
        <section className="mx-auto mb-8 max-w-3xl rounded-3xl border border-emerald-200 bg-emerald-50 p-6" aria-live="polite">
          <h2 className="text-xl font-bold text-emerald-900">Your invitation is published 🎉</h2>
          <p className="mt-3 text-sm font-semibold text-slate-700">Share this link with your guests:</p>
          <div className="mt-1 flex flex-wrap gap-2">
            <input className={inputCls + ' flex-1 min-w-[240px]'} readOnly value={published.url} aria-label="Guest invitation link" />
            <button type="button" className="rounded-full bg-emerald-600 px-5 py-2.5 font-bold text-white" onClick={() => copy(published.url)}>
              Copy Link
            </button>
            <a
              className="rounded-full bg-[#25D366] px-5 py-2.5 font-bold text-white"
              href={'https://wa.me/?text=' + encodeURIComponent('You are invited: ' + published.url)}
              target="_blank" rel="noreferrer"
            >
              Share on WhatsApp
            </a>
          </div>
          <p className="mt-5 text-sm font-semibold text-slate-700">
            Host link — only for you (RSVP list, edit, delete). Do not send this to guests:
          </p>
          <div className="mt-1 flex flex-wrap gap-2">
            <input className={inputCls + ' flex-1 min-w-[240px]'} readOnly value={published.hostUrl} aria-label="Host link" />
            <button type="button" className="rounded-full border border-slate-300 bg-white px-5 py-2.5 font-bold" onClick={() => copy(published.hostUrl)}>
              Copy Host Link
            </button>
          </div>
        </section>
      )}

      <div className="grid gap-8 lg:grid-cols-[460px_1fr] lg:items-start">
        <form className="grid gap-5" onSubmit={e => e.preventDefault()}>
          <div>
            <label className={labelCls} htmlFor="inv-event">Event type</label>
            <div className="flex flex-wrap gap-2" id="inv-event">
              {EVENTS.map(ev => (
                <button
                  key={ev.id} type="button" onClick={() => applyEvent(ev.id)}
                  className={'rounded-full border px-3.5 py-2 text-sm font-semibold ' +
                    (data.eventType === ev.id ? 'border-amber-600 bg-amber-600 text-white' : 'border-slate-300 bg-white text-slate-700')}
                >
                  {ev.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className={labelCls} htmlFor="inv-title">Event title</label>
            <input id="inv-title" className={inputCls} value={data.eventTitle} maxLength={80}
              onChange={e => set('eventTitle', e.target.value)} placeholder="The Wedding Of" />
          </div>
          <div>
            <label className={labelCls} htmlFor="inv-names">Names</label>
            <input id="inv-names" className={inputCls} value={data.names} maxLength={90}
              onChange={e => set('names', e.target.value)} placeholder="Names of the couple / host" />
          </div>
          <div>
            <label className={labelCls} htmlFor="inv-subtitle">Subtitle (optional)</label>
            <input id="inv-subtitle" className={inputCls} value={data.subtitle} maxLength={120}
              onChange={e => set('subtitle', e.target.value)} placeholder="Together with their families" />
          </div>
          <div>
            <label className={labelCls} htmlFor="inv-message">Invitation message</label>
            <textarea id="inv-message" className={inputCls} rows={3} value={data.message} maxLength={420}
              onChange={e => set('message', e.target.value)} />
          </div>
          <div>
            <label className={labelCls} htmlFor="inv-date">Date &amp; time</label>
            <input id="inv-date" type="datetime-local" className={inputCls} value={data.dateISO}
              onChange={e => set('dateISO', e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls} htmlFor="inv-venue">Venue name</label>
              <input id="inv-venue" className={inputCls} value={data.venueName} maxLength={120}
                onChange={e => set('venueName', e.target.value)} placeholder="Venue / hall name" />
            </div>
            <div>
              <label className={labelCls} htmlFor="inv-dress">Dress code (optional)</label>
              <input id="inv-dress" className={inputCls} value={data.dressCode} maxLength={80}
                onChange={e => set('dressCode', e.target.value)} placeholder="Formal / Traditional" />
            </div>
          </div>
          <div>
            <label className={labelCls} htmlFor="inv-address">Venue address</label>
            <input id="inv-address" className={inputCls} value={data.venueAddress} maxLength={200}
              onChange={e => set('venueAddress', e.target.value)} placeholder="Full address for guests and maps" />
          </div>
          <div>
            <label className={labelCls} htmlFor="inv-maps">Google Maps link (optional)</label>
            <input id="inv-maps" className={inputCls} value={data.mapsUrl} maxLength={400}
              onChange={e => set('mapsUrl', e.target.value)} placeholder="https://maps.app.goo.gl/…" />
          </div>

          <fieldset>
            <legend className={labelCls}>Theme</legend>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {THEMES.map(t => (
                <button
                  key={t.id} type="button" onClick={() => set('theme', t.id)}
                  aria-pressed={data.theme === t.id}
                  className={'rounded-2xl border-2 p-2 text-center text-[11px] font-semibold ' +
                    (data.theme === t.id ? 'border-amber-600' : 'border-slate-200')}
                  style={{ background: t.bg, color: t.ink }}
                >
                  <span className="mx-auto mb-1 block h-6 w-6 rounded-full" style={{ background: `linear-gradient(135deg, ${t.accent}, ${t.accent2})` }} />
                  {t.label}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className={labelCls} htmlFor="inv-color">Custom colour</label>
              <div className="flex items-center gap-2">
                <input id="inv-color" type="color" className="h-11 w-14 cursor-pointer rounded-lg border border-slate-300"
                  value={data.customColor || '#b8860b'} onChange={e => set('customColor', e.target.value)} />
                {data.customColor && (
                  <button type="button" className="text-sm font-semibold text-slate-500 underline" onClick={() => set('customColor', '')}>
                    Reset
                  </button>
                )}
              </div>
            </div>
            <div>
              <label className={labelCls} htmlFor="inv-font">Name font</label>
              <select id="inv-font" className={inputCls} value={data.font} onChange={e => set('font', e.target.value)}>
                {FONTS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="inv-decoration">Decoration</label>
              <select id="inv-decoration" className={inputCls} value={data.decoration} onChange={e => set('decoration', e.target.value)}>
                {DECORATIONS.map(d => <option key={d.id} value={d.id}>{d.label}</option>)}
              </select>
            </div>
          </div>

          <fieldset>
            <legend className={labelCls}>
              Music — {MUSIC_LIBRARY.length} free instrumental tracks (ToolsCresta Originals, no copyright)
            </legend>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {MUSIC_CATEGORIES.map(c => (
                <button key={c.id} type="button" onClick={() => setMusicCategory(c.id)}
                  className={'rounded-full border px-3 py-1.5 text-xs font-semibold ' +
                    (musicCategory === c.id ? 'border-amber-600 bg-amber-600 text-white' : 'border-slate-300 bg-white text-slate-600')}>
                  {c.label}
                </button>
              ))}
            </div>
            <input className={inputCls + ' mb-2'} placeholder="Search music…" aria-label="Search music"
              value={musicQuery} onChange={e => setMusicQuery(e.target.value)} />
            <div className="grid max-h-64 gap-1 overflow-y-auto rounded-2xl border border-slate-200 p-2">
              <label className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-slate-50">
                <span className="w-9" />
                <span className="flex-1 text-sm font-semibold">No music</span>
                <input type="radio" name="music" checked={data.musicId === 'none'} onChange={() => set('musicId', 'none')} />
              </label>
              {tracks.slice(0, 30).map(track => (
                <div key={track.id} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-slate-50">
                  <button type="button" aria-label={'Preview ' + track.title}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-100 text-amber-700"
                    onClick={() => previewTrack(track.id)}>
                    {playingId === track.id ? '❚❚' : '▶'}
                  </button>
                  <span className="flex-1">
                    <span className="block text-sm font-semibold text-slate-800">{track.title}</span>
                    <span className="block text-xs text-slate-500">{track.mood}</span>
                  </span>
                  <label className="flex items-center gap-1.5 text-sm">
                    <input type="radio" name="music" checked={data.musicId === track.id}
                      onChange={() => set('musicId', track.id)} />
                    Select
                  </label>
                </div>
              ))}
              {tracks.length === 0 && <p className="p-2 text-sm text-slate-500">No track matches this search.</p>}
            </div>
            {data.musicId !== 'none' && trackById(data.musicId) && (
              <p className="mt-1 text-xs text-slate-500">Selected: {trackById(data.musicId)?.title}</p>
            )}
          </fieldset>

          <fieldset>
            <legend className={labelCls}>Program schedule (optional)</legend>
            <div className="grid gap-2">
              {data.program.map((item, i) => (
                <div key={i} className="flex gap-2">
                  <input className={inputCls + ' max-w-[130px]'} placeholder="7:00 PM" value={item.time} maxLength={30}
                    aria-label="Program time"
                    onChange={e => set('program', data.program.map((p, j) => j === i ? { ...p, time: e.target.value } : p))} />
                  <input className={inputCls} placeholder="Baraat arrival" value={item.label} maxLength={80}
                    aria-label="Program item"
                    onChange={e => set('program', data.program.map((p, j) => j === i ? { ...p, label: e.target.value } : p))} />
                  <button type="button" aria-label="Remove program row" className="px-2 text-slate-400"
                    onClick={() => set('program', data.program.filter((_, j) => j !== i))}>✕</button>
                </div>
              ))}
              {data.program.length < 8 && (
                <button type="button" className="justify-self-start text-sm font-bold text-amber-700"
                  onClick={() => set('program', [...data.program, { time: '', label: '' }])}>
                  + Add program row
                </button>
              )}
            </div>
          </fieldset>

          <div>
            <label className={labelCls} htmlFor="inv-photos">Photos (optional, up to 6)</label>
            <input id="inv-photos" type="file" accept="image/*" multiple className={inputCls}
              onChange={e => { void addPhotos(e.target.files); e.target.value = ''; }} />
            {data.photos.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {data.photos.map((src, i) => (
                  <span key={i} className="relative">
                    <img src={src} alt="" className="h-16 w-16 rounded-xl object-cover" />
                    <button type="button" aria-label="Remove photo"
                      className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-[11px] text-white"
                      onClick={() => set('photos', data.photos.filter((_, j) => j !== i))}>✕</button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-2">
            <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-700">
              <input type="checkbox" checked={data.scratch} onChange={e => set('scratch', e.target.checked)} />
              Scratch-to-reveal date &amp; venue
            </label>
            <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-700">
              <input type="checkbox" checked={data.rsvp} onChange={e => set('rsvp', e.target.checked)} />
              RSVP form (replies stay private, only you see them)
            </label>
          </div>

          <TurnstileBox key={verifyKey} onToken={setToken} />
          {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}
          <button type="button" onClick={publish} disabled={publishing}
            className="rounded-full bg-amber-600 px-8 py-4 text-lg font-extrabold text-white shadow-lg disabled:opacity-60">
            {publishing ? 'Saving…' : publishFailed ? 'Try publishing again' : editId ? 'Save Changes' : 'Publish Invitation — Free'}
          </button>
          <p className="text-xs leading-relaxed text-slate-500">
            Free limit: 5 invitations per day. Your invitation is stored for 180 days, then it
            expires automatically. Only people with the link can open it; it is not indexed by
            search engines. Guest RSVP details are never shown publicly.
          </p>
        </form>

        <section aria-label="Live preview" className="lg:sticky lg:top-6">
          <h2 className="mb-3 text-lg font-extrabold text-slate-800">Live preview</h2>
          <div className="overflow-hidden rounded-[28px] border border-slate-200 shadow-xl">
            <InvitationRender data={data} preview />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            This is exactly what guests see after tapping “Open Invitation”.
          </p>
        </section>
      </div>
    </div>
  );
}
