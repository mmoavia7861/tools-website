/**
 * Guest page for /invite/:id plus the private host view (?host=TOKEN).
 * Standalone: no navbar/footer over the invitation.
 */
import React, { useEffect, useState } from 'react';
import { InvitationData, RsvpEntry, rsvpCsv, sanitizeInvitation } from '../invitation/data';
import { InvitationRender } from '../invitation/InvitationRender';
import { TurnstileBox } from '../invitation/TurnstileBox';
import { InvitationMakerView } from './InvitationMakerView';

export function InviteGuestView({ id }: { id: string }) {
  const hostToken = new URLSearchParams(window.location.search).get('host') || '';
  const [data, setData] = useState<InvitationData | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'expired'>('loading');
  const [rsvps, setRsvps] = useState<RsvpEntry[] | null>(null);
  const [hostError, setHostError] = useState('');
  const [editToken, setEditToken] = useState('');
  const [verifyKey, setVerifyKey] = useState(0); // fresh widget after each single-use token
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    document.title = 'Invitation | ToolsCresta';
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    let cancelled = false;
    fetch('/api/invite/' + encodeURIComponent(id))
      .then(async res => {
        const body = await res.json().catch(() => null);
        if (cancelled) return;
        if (res.status === 410) { setState('expired'); return; }
        const clean = sanitizeInvitation(body?.invitation);
        if (!res.ok || !clean) { setState('missing'); return; }
        setData(clean);
        setState('ready');
        document.title = clean.eventTitle + ' — ' + clean.names + ' | ToolsCresta';
      })
      .catch(() => { if (!cancelled) setState('missing'); });
    return () => { cancelled = true; meta.remove(); };
  }, [id]);

  useEffect(() => {
    if (!hostToken || state !== 'ready') return;
    fetch('/api/invite/' + encodeURIComponent(id) + '/rsvps?host=' + encodeURIComponent(hostToken))
      .then(async res => {
        const body = await res.json().catch(() => null);
        if (!res.ok || !body?.success) throw new Error(body?.error || 'Host list unavailable.');
        setRsvps(Array.isArray(body.rsvps) ? body.rsvps : []);
      })
      .catch(e => setHostError(e instanceof Error ? e.message : 'Host list unavailable.'));
  }, [hostToken, id, state]);

  if (state === 'loading') {
    return (
      <div role="status" className="flex min-h-screen items-center justify-center bg-[#FBF6EC] text-[#4A3421]">
        Opening your invitation…
      </div>
    );
  }
  if (state !== 'ready' || !data) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-[#FBF6EC] px-6 text-center text-[#4A3421]">
        <h1 className="text-3xl font-bold">This invitation is no longer available</h1>
        <p className="mt-3 max-w-md text-[#7a6248]">
          {state === 'expired'
            ? 'This invitation link has expired.'
            : 'The link may be incomplete or the invitation may have been removed by the host.'}
        </p>
        <a href="/invitation-maker/" className="mt-6 rounded-full bg-amber-600 px-7 py-3.5 font-bold text-white">
          Make your own free invitation
        </a>
      </main>
    );
  }

  const totalGuests = (rsvps || []).filter(r => r.attending).reduce((sum, r) => sum + r.guests, 0);

  const hostAction = async (action: 'delete' | 'extend') => {
    if (!editToken) { setHostError('Complete the verification first.'); return; }
    const res = await fetch('/api/invite/' + encodeURIComponent(id) + '/' + action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ host: hostToken, token: editToken }),
    });
    const body = await res.json().catch(() => null);
    setEditToken('');
    setVerifyKey(k => k + 1);
    if (!res.ok || !body?.success) {
      setHostError(body?.error || 'Action failed. Please try again.');
      return;
    }
    setNotice(action === 'delete'
      ? 'Invitation deleted. The guest link no longer works.'
      : 'Invitation extended for another 180 days.');
  };

  return (
    <>
      <InvitationRender
        data={data}
        inviteId={id}
        onRsvp={async entry => {
          try {
            const res = await fetch('/api/invite/' + encodeURIComponent(id) + '/rsvp', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(entry),
            });
            const body = await res.json().catch(() => null);
            return res.ok && body?.success === true;
          } catch {
            return false;
          }
        }}
      />
      {hostToken && (
        <section className="mx-auto max-w-3xl px-4 py-10" aria-label="Host RSVP list">
          <h2 className="text-2xl font-extrabold text-slate-900">Host view — RSVP list (private)</h2>
          <p className="mt-1 text-sm text-slate-600">
            Only someone with your host link can see this. Guests never see each other&apos;s replies.
          </p>
          {hostError && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{hostError}</p>}
          {notice && <p className="mt-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">{notice}</p>}
          {rsvps && (
            <>
              <p className="mt-4 text-lg font-bold">Total guests attending: {totalGuests}</p>
              <div className="mt-3 overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-4 py-2.5">Name</th>
                      <th className="px-4 py-2.5">Attending</th>
                      <th className="px-4 py-2.5">Guests</th>
                      <th className="px-4 py-2.5">Message</th>
                      <th className="px-4 py-2.5">Received</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rsvps.map((r, i) => (
                      <tr key={i} className="border-t border-slate-100">
                        <td className="px-4 py-2.5 font-semibold">{r.name}</td>
                        <td className="px-4 py-2.5">{r.attending ? 'Yes' : 'No'}</td>
                        <td className="px-4 py-2.5">{r.guests}</td>
                        <td className="px-4 py-2.5">{r.message}</td>
                        <td className="px-4 py-2.5">{new Date(r.at).toLocaleString('en-GB')}</td>
                      </tr>
                    ))}
                    {rsvps.length === 0 && (
                      <tr><td className="px-4 py-4 text-slate-500" colSpan={5}>No RSVPs yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 flex flex-wrap gap-3">
                <a
                  className="rounded-full border border-slate-300 bg-white px-5 py-2.5 font-bold"
                  href={URL.createObjectURL(new Blob([rsvpCsv(rsvps)], { type: 'text/csv' }))}
                  download="rsvp-list.csv"
                >
                  Download CSV
                </a>
              </div>
            </>
          )}
          <div className="mt-8 grid gap-3 rounded-2xl border border-slate-200 p-5">
            <h3 className="font-extrabold">Manage invitation</h3>
            <TurnstileBox key={verifyKey} onToken={setEditToken} />
            <div className="flex flex-wrap gap-3">
              <button type="button" className="rounded-full bg-slate-900 px-5 py-2.5 font-bold text-white"
                onClick={() => setEditing(v => !v)}>
                {editing ? 'Close editor' : 'Edit invitation'}
              </button>
              <button type="button" className="rounded-full bg-amber-600 px-5 py-2.5 font-bold text-white"
                onClick={() => hostAction('extend')}>
                Extend 180 days
              </button>
              <button type="button" className="rounded-full bg-red-600 px-5 py-2.5 font-bold text-white"
                onClick={() => hostAction('delete')}>
                Delete invitation
              </button>
            </div>
          </div>
        </section>
      )}
      {hostToken && editing && (
        <InvitationMakerView initialData={data} editId={id} hostToken={hostToken} />
      )}
    </>
  );
}
