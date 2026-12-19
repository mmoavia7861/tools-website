import React, { useMemo, useState } from 'react';
import { Check, Copy, Link2, MessageCircle, Sparkles } from 'lucide-react';
import { inviteUrl, themesFor, type InviteData, type InviteKind } from '../utils/invite';

/**
 * Animated Invitation Link builder, shown in the Wedding and Birthday tabs.
 * Everything the guest sees travels inside the link's hash fragment, so
 * there is no account, no database and nothing uploaded — and the copy
 * below says so plainly, including the photo-size limit.
 */
export const InviteLinkPanel: React.FC<{
  kind: InviteKind;
  names: string;
  venue: string;
  message: string;
  age: string;
  photoData: string;
}> = ({ kind, names, venue, message, age, photoData }) => {
  const [startsAt, setStartsAt] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [opening, setOpening] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [theme, setTheme] = useState(themesFor(kind)[0].id);
  const [includePhoto, setIncludePhoto] = useState(false);
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  const themes = useMemo(() => themesFor(kind), [kind]);

  const tinyThumbnail = async (): Promise<string> => {
    if (!photoData) return '';
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('photo'));
      img.src = photoData;
    });
    const canvas = document.createElement('canvas');
    const side = 144;
    canvas.width = side;
    canvas.height = side;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    const scale = Math.max(side / img.width, side / img.height);
    const w = img.width * scale;
    const h = img.height * scale;
    ctx.drawImage(img, (side - w) / 2, (side - h) / 2, w, h);
    return canvas.toDataURL('image/jpeg', 0.55);
  };

  const create = async () => {
    setError('');
    setCopied(false);
    if (!names.trim()) { setError(kind === 'wedding' ? 'Add the couple names in the Content tab first.' : 'Add the birthday name in the Content tab first.'); return; }
    if (!startsAt || Number.isNaN(new Date(startsAt).getTime())) { setError('Choose the event date and time for the countdown.'); return; }
    setBusy(true);
    try {
      let photo = '';
      if (includePhoto && photoData) {
        photo = await tinyThumbnail();
        if (photo.length > 42000) photo = '';
      }
      const data: InviteData = {
        kind,
        names: names.trim(),
        subtitle: subtitle.trim(),
        opening: opening.trim(),
        message: message.trim(),
        startsAt,
        venue: venue.trim(),
        whatsapp: whatsapp.replace(/[^\d]/g, ''),
        age: kind === 'birthday' ? age.replace(/[^\d]/g, '') : '',
        theme,
        photo
      };
      const base = import.meta.env.BASE_URL || '/';
      setLink(inviteUrl(window.location.origin, base, data));
      if (includePhoto && photoData && !photo) {
        setError('Your photo was too large to fit inside a link, so the invitation was created without it. The card download still has your full photo.');
      }
    } catch {
      setError('Could not create the link. Check the details and try again.');
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setError('Copy was blocked by the browser — long-press or right-click the link to copy it.');
    }
  };

  const inputClass = 'w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-normal text-slate-900 focus:ring-2 focus:ring-blue-300';
  const labelClass = 'flex flex-col gap-1.5 text-xs font-bold text-slate-700';

  return (
    <section className="rounded-2xl border border-amber-200 bg-gradient-to-b from-amber-50 to-white p-5 sm:p-6 shadow-sm space-y-4" aria-label="Animated invitation link">
      <div className="flex items-center gap-2">
        <Sparkles className="w-5 h-5 text-amber-600" />
        <h2 className="text-lg font-bold text-slate-900">Animated Invitation Link</h2>
        <span className="rounded-full bg-amber-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">Free</span>
      </div>
      <p className="text-sm leading-relaxed text-slate-600">
        Turn this card into an animated invitation page — tap-to-open cover, music, scratch-to-reveal date,
        countdown and venue map — and send one link on WhatsApp. The invitation travels <strong>inside the link
        itself</strong>: no account, nothing is uploaded or stored, and anyone with the link can open it.
      </p>

      <div>
        <p className="text-xs font-bold text-slate-700">
          Invitation theme — {themes.length} {kind} templates
        </p>
        <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4" role="group" aria-label="Invitation theme">
          {themes.map(t => (
            <button key={t.id} type="button" aria-pressed={theme === t.id} onClick={() => setTheme(t.id)}
              className={`rounded-xl border p-1.5 text-left text-[11px] font-semibold ${theme === t.id ? 'border-amber-600 ring-2 ring-amber-200' : 'border-slate-200 hover:border-amber-300'}`}>
              <span className="relative block h-16 overflow-hidden" style={{ backgroundColor: t.bg, borderRadius: t.frame === 'arch' ? '2rem 2rem 0.5rem 0.5rem' : '0.5rem' }}>
                <span aria-hidden className="absolute inset-1.5" style={{
                  border: `${t.frame === 'bold' ? 3 : 1}px solid ${t.accent}`,
                  borderRadius: t.frame === 'arch' ? '1.6rem 1.6rem 0.4rem 0.4rem' : t.frame === 'minimal' ? 0 : '0.4rem',
                  opacity: 0.75
                }} />
                <span aria-hidden className="absolute left-1/2 top-3 h-1 w-8 -translate-x-1/2 rounded" style={{ backgroundColor: t.accent }} />
                <span aria-hidden className="absolute left-1/2 top-6 h-1.5 w-12 -translate-x-1/2 rounded" style={{ backgroundColor: t.ink, opacity: 0.85 }} />
                <span aria-hidden className="absolute bottom-3 left-1/2 h-1 w-6 -translate-x-1/2 rounded" style={{ backgroundColor: t.soft }} />
              </span>
              <span className="mt-1 block leading-tight text-slate-700">{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className={labelClass}>Countdown date &amp; time
          <input type="datetime-local" value={startsAt} onChange={e => setStartsAt(e.target.value)} className={inputClass} />
        </label>
        <label className={labelClass}>Line under the names (optional)
          <input type="text" maxLength={120} value={subtitle} onChange={e => setSubtitle(e.target.value)}
            placeholder={kind === 'wedding' ? 'Together with their families' : 'Join us to celebrate'} className={inputClass} />
        </label>
        <label className={labelClass}>WhatsApp number for replies (optional)
          <input type="tel" maxLength={20} value={whatsapp} onChange={e => setWhatsapp(e.target.value)}
            placeholder="Your number with country code" className={inputClass} />
        </label>
        <div className="sm:col-span-2">
          <label className={labelClass}>Opening line (optional — a verse or blessing in your own words)
            <textarea rows={2} maxLength={220} value={opening} onChange={e => setOpening(e.target.value)}
              placeholder="Write it exactly as guests should read it" className={inputClass} />
          </label>
        </div>
      </div>

      <label className="flex items-start gap-2.5 text-sm text-slate-700">
        <input type="checkbox" checked={includePhoto} disabled={!photoData}
          onChange={e => setIncludePhoto(e.target.checked)} className="mt-0.5 h-4 w-4 accent-amber-600" />
        <span>
          Include my card photo in the link
          <span className="block text-xs text-slate-500">
            {photoData
              ? 'A tiny thumbnail travels inside the link, which makes the link thousands of characters long. Some apps may cut very long links — test before sending to everyone. Without the photo the link stays short.'
              : 'Add a photo in the Content tab first. Photos make the link very long, so this is off by default.'}
          </span>
        </span>
      </label>

      {!names.trim() && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          {kind === 'wedding'
            ? 'Write both names in the Couple names field above first — the invitation uses exactly the names you write, nothing is pre-filled.'
            : 'Write the birthday name in the Birthday person field above first — the invitation uses exactly the name you write, nothing is pre-filled.'}
        </p>
      )}

      <button type="button" onClick={() => void create()} disabled={busy}
        className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-5 py-3 text-sm font-bold text-white hover:bg-amber-700 disabled:opacity-50">
        <Link2 className="w-4 h-4" /> {busy ? 'Creating link…' : 'Create invitation link'}
      </button>

      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      {link && (
        <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-sm font-bold text-emerald-900">Your animated invitation is ready</p>
          <p className="break-all rounded-lg bg-white p-3 text-xs leading-relaxed text-slate-700">{link}</p>
          <p className="text-xs text-emerald-900">
            Link length: {link.length.toLocaleString()} characters. Open it once yourself to check names, date and venue before sending.
            The WhatsApp preview picture stays the standard ToolsCresta image — personal names cannot appear in the preview of a link-only invitation.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void copy()} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800">
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {copied ? 'Copied' : 'Copy link'}
            </button>
            <a href={'https://wa.me/?text=' + encodeURIComponent('You are invited! Open your animated invitation: ' + link)}
              target="_blank" rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-sm font-bold text-white hover:brightness-95">
              <MessageCircle className="w-4 h-4" /> Share on WhatsApp
            </a>
            <a href={link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700">
              Preview invitation
            </a>
          </div>
        </div>
      )}
    </section>
  );
};
