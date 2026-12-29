/**
 * Animated Invitation backend — NEW separate routes /api/invite/*.
 * Storage: one SQLite Durable Object per invitation (free plan, no
 * dashboard namespace needed). Guest data (RSVP) is only readable with
 * the host token; its hash is stored, never the token itself.
 * Invitations expire after 180 days (lazy delete on read).
 */

export const INVITE_TTL_MS = 180 * 24 * 60 * 60 * 1000;

const EVENTS = ['mehndi', 'nikah', 'baraat', 'walima', 'birthday', 'babyshower', 'eid', 'anniversary', 'general'];
const THEMES = ['royal-gold', 'emerald', 'blush', 'navy', 'maroon', 'pastel', 'black-luxury',
  'floral', 'mehndi-festive', 'mehndi-orange', 'white-gold', 'royal-red', 'baby-blue', 'burgundy', 'champagne'];
const FONTS = ['script', 'elegant', 'cinzel', 'modern', 'cute'];
const DECORATIONS = ['arch', 'floral', 'geometric', 'crescent', 'balloons', 'marigold', 'royal', 'none'];
const MUSIC_IDS = new Set([
  'none',
  'orig-mehndi-1', 'orig-mehndi-2', 'orig-mehndi-3',
  'orig-wedding-1', 'orig-wedding-2', 'orig-wedding-3',
  'orig-walima-1', 'orig-walima-2', 'orig-walima-3',
  'orig-birthday-1', 'orig-birthday-2', 'orig-birthday-3',
  'orig-eid-1', 'orig-eid-2', 'orig-eid-3',
  'orig-romantic-1', 'orig-romantic-2', 'orig-romantic-3',
  'orig-baby-1', 'orig-baby-2',
  'orig-general-1', 'orig-general-2', 'orig-general-3', 'orig-general-4',
]);

const clean = (v, max) =>
  typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max) : '';

export function sanitizeInvitation(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const names = clean(raw.names, 90);
  const dateISO = clean(raw.dateISO, 30);
  if (!names || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(dateISO)) return null;
  if (Number.isNaN(new Date(dateISO).getTime())) return null;
  const photos = Array.isArray(raw.photos)
    ? raw.photos.filter(p =>
        typeof p === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p) && p.length <= 180000).slice(0, 6)
    : [];
  const program = Array.isArray(raw.program)
    ? raw.program.slice(0, 8).map(item => ({
        time: clean(item?.time, 30),
        label: clean(item?.label, 80),
      })).filter(item => item.time || item.label)
    : [];
  const mapsUrl = clean(raw.mapsUrl, 400);
  return {
    eventType: EVENTS.includes(raw.eventType) ? raw.eventType : 'general',
    eventTitle: clean(raw.eventTitle, 80) || 'You Are Invited',
    names,
    subtitle: clean(raw.subtitle, 120),
    message: clean(raw.message, 420),
    dateISO,
    venueName: clean(raw.venueName, 120),
    venueAddress: clean(raw.venueAddress, 200),
    mapsUrl: /^https:\/\//.test(mapsUrl) ? mapsUrl : '',
    theme: THEMES.includes(raw.theme) ? raw.theme : 'royal-gold',
    customColor: /^#[0-9a-fA-F]{6}$/.test(clean(raw.customColor, 7)) ? clean(raw.customColor, 7) : '',
    font: FONTS.includes(raw.font) ? raw.font : 'elegant',
    decoration: DECORATIONS.includes(raw.decoration) ? raw.decoration : 'arch',
    musicId: MUSIC_IDS.has(raw.musicId) ? raw.musicId : 'none',
    scratch: raw.scratch !== false,
    rsvp: raw.rsvp !== false,
    dressCode: clean(raw.dressCode, 80),
    program,
    photos,
  };
}

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function randomId(length = 10) {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  return [...crypto.getRandomValues(new Uint8Array(length))]
    .map(b => alphabet[b % alphabet.length]).join('');
}

// Invitation id for an idempotent publish, derived from the client's secret
// idempotency key (full base36 width, same shape as a random id).
async function derivedId(idempotencyKey) {
  const hex = await sha256(idempotencyKey);
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let id = '';
  for (let i = 0; i < 10; i++) {
    id += alphabet[parseInt(hex.slice(i * 2, i * 2 + 2), 16) % alphabet.length];
  }
  return id;
}

/**
 * One object per invitation id; also reused for per-IP daily counters
 * (named rate:<hash>) so no extra binding is needed.
 */
export class InviteState {
  constructor(state) { this.state = state; }

  async fetch(request) {
    const url = new URL(request.url);
    const storage = this.state.storage;
    const body = request.method === 'POST' ? await request.json().catch(() => null) : null;

    if (url.pathname === '/create') {
      if (!body?.invitation || !body?.hostHash) return Response.json({ ok: false }, { status: 400 });
      // Idempotent create: a publish retry (same derived id + same host)
      // returns the existing invitation instead of overwriting/duplicating
      // it. A different host can never take over an existing id.
      const existing = await storage.get('invitation');
      const existingExpires = await storage.get('expires');
      if (existing && existingExpires && Date.now() > existingExpires) {
        await storage.deleteAll();
      } else if (existing) {
        const existingHash = await storage.get('hostHash');
        if (existingHash !== body.hostHash) {
          return Response.json({ ok: false, conflict: true }, { status: 409 });
        }
        return Response.json({ ok: true, deduped: true, expires: await storage.get('expires') });
      }
      const expires = Date.now() + INVITE_TTL_MS;
      await storage.put('invitation', body.invitation);
      await storage.put('hostHash', body.hostHash);
      await storage.put('expires', expires);
      return Response.json({ ok: true, expires });
    }

    if (url.pathname === '/peek') {
      // Internal only: lets the publish handler recognise a retry of an
      // already-created invitation before spending a Turnstile token or a
      // daily rate-limit slot on it.
      const invitation = await storage.get('invitation');
      if (!invitation) return Response.json({ ok: false }, { status: 404 });
      return Response.json({
        ok: true,
        hostHash: await storage.get('hostHash'),
        expires: await storage.get('expires'),
      });
    }

    if (url.pathname === '/rate') {
      // body: { day, limit } — daily counter for publish / RSVP abuse.
      const key = 'rate:' + String(body?.day || '');
      const used = (await storage.get(key)) || 0;
      const limit = Math.max(1, parseInt(body?.limit, 10) || 5);
      if (used >= limit) return Response.json({ ok: false, remaining: 0 });
      await storage.put(key, used + 1);
      return Response.json({ ok: true, remaining: limit - used - 1 });
    }

    const expires = await storage.get('expires');
    if (!expires) return Response.json({ ok: false }, { status: 404 });
    if (Date.now() > expires) {
      await storage.deleteAll();
      return Response.json({ ok: false, expired: true }, { status: 410 });
    }

    if (url.pathname === '/get') {
      const invitation = await storage.get('invitation');
      if (!invitation) return Response.json({ ok: false }, { status: 404 });
      return Response.json({ ok: true, invitation, expires });
    }

    if (url.pathname === '/rsvp') {
      const entry = body?.entry;
      if (!entry || typeof entry.name !== 'string' || !entry.name) {
        return Response.json({ ok: false }, { status: 400 });
      }
      const key = 'rsvp:' + Date.now() + ':' + randomId(6);
      await storage.put(key, entry);
      return Response.json({ ok: true });
    }

    // Host-only actions below: token hash must match.
    const hostHash = await storage.get('hostHash');
    const given = typeof body?.hostHash === 'string' ? body.hostHash : url.searchParams.get('hostHash') || '';
    if (!hostHash || given !== hostHash) return Response.json({ ok: false }, { status: 403 });

    if (url.pathname === '/rsvps') {
      const entries = await storage.list({ prefix: 'rsvp:' });
      const rsvps = [...entries.values()].sort((a, b) => a.at - b.at);
      return Response.json({
        ok: true,
        rsvps,
        totalGuests: rsvps.filter(r => r.attending).reduce((sum, r) => sum + r.guests, 0),
      });
    }
    if (url.pathname === '/update') {
      if (!body?.invitation) return Response.json({ ok: false }, { status: 400 });
      await storage.put('invitation', body.invitation);
      return Response.json({ ok: true, expires });
    }
    if (url.pathname === '/extend') {
      const next = Date.now() + INVITE_TTL_MS;
      await storage.put('expires', next);
      return Response.json({ ok: true, expires: next });
    }
    if (url.pathname === '/delete') {
      await storage.deleteAll();
      return Response.json({ ok: true });
    }
    return Response.json({ ok: false }, { status: 404 });
  }
}

const ID_RE = /^[a-z0-9]{10}$/;

function stubFor(env, name) {
  return env.INVITES.get(env.INVITES.idFromName(name));
}

async function rateCheck(env, request, kind, limit) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const name = 'rate:' + kind + ':' + (await sha256(ip)).slice(0, 32);
  const day = new Date().toISOString().slice(0, 10);
  const res = await stubFor(env, name).fetch('https://invite/rate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ day, limit }),
  });
  const data = await res.json().catch(() => null);
  return data?.ok === true;
}

/**
 * Route handler for /api/invite*. `helpers` carries the shared reply/error,
 * Turnstile verifier and JSON reader from worker/api.mjs so security
 * behaviour stays identical to the rest of the site.
 */
export async function handleInvite(request, env, path, helpers) {
  const { reply, error, verifyTurnstile, jsonInput } = helpers;
  if (!env.INVITES || typeof env.INVITES.idFromName !== 'function') {
    return error('Invitation maker is not available right now. Please try again later.', 503);
  }
  if (env.INVITES_ENABLED === '0' && request.method === 'POST' && path === '/api/invite') {
    return error('New invitations are paused right now. Existing links still work.', 503);
  }

  // GET /api/invite/:id — guest fetch.
  const getMatch = path.match(/^\/api\/invite\/([a-z0-9]{10})$/);
  if (request.method === 'GET' && getMatch) {
    const res = await stubFor(env, getMatch[1]).fetch('https://invite/get');
    const data = await res.json().catch(() => null);
    if (!data?.ok) {
      return error(data?.expired ? 'This invitation has expired.' : 'Invitation not found.',
        res.status === 410 ? 410 : 404);
    }
    return reply({ success: true, invitation: data.invitation, expires: data.expires });
  }

  // GET /api/invite/:id/rsvps?host=TOKEN — private host list.
  const listMatch = path.match(/^\/api\/invite\/([a-z0-9]{10})\/rsvps$/);
  if (request.method === 'GET' && listMatch) {
    const token = new URL(request.url).searchParams.get('host') || '';
    if (token.length < 20) return error('Host link is invalid.', 403);
    const hostHash = await sha256(token);
    const res = await stubFor(env, listMatch[1])
      .fetch('https://invite/rsvps?hostHash=' + encodeURIComponent(hostHash));
    const data = await res.json().catch(() => null);
    if (!data?.ok) return error('Host link is invalid.', res.status === 410 ? 410 : 403);
    return reply({ success: true, rsvps: data.rsvps, totalGuests: data.totalGuests });
  }

  if (request.method !== 'POST') return error('Unsupported method.', 405);

  // POST /api/invite — publish (Turnstile + 5/day per IP).
  if (path === '/api/invite') {
    const body = await jsonInput(request, 1200 * 1024);
    if (!body) return error('Invalid request.', 400);
    const invitation = sanitizeInvitation(body.invitation);
    if (!invitation) return error('Please add names and a valid event date.', 400);
    // Idempotent publish: the builder sends a random idempotency key plus
    // its own random host token for each publish intent, so a retry after
    // a dropped connection ("Failed to fetch") lands on the SAME invitation
    // instead of creating a duplicate or burning another daily slot. The
    // id is derived from the secret key, so it stays unguessable; only the
    // host token's hash is stored, exactly as before.
    const idemKey = typeof body.idempotencyKey === 'string' ? body.idempotencyKey : '';
    const clientHost = typeof body.clientHostToken === 'string' ? body.clientHostToken : '';
    if (idemKey || clientHost) {
      if (!/^[A-Za-z0-9_-]{24,64}$/.test(idemKey) || !/^[a-z0-9]{32}$/.test(clientHost)) {
        return error('Invalid request.', 400);
      }
      const derived = await derivedId(idemKey);
      const hostHash = await sha256(clientHost);
      const peekRes = await stubFor(env, derived).fetch('https://invite/peek');
      const peek = await peekRes.json().catch(() => null);
      if (peek?.ok && peek.expires && Date.now() <= peek.expires) {
        if (peek.hostHash !== hostHash) return error('Invalid request.', 409);
        // Already published by the first attempt — return it without
        // re-verifying Turnstile (its token is single-use and spent) and
        // without counting the daily limit again.
        return reply({ success: true, id: derived, hostToken: clientHost, expires: peek.expires, deduped: true });
      }
      const verified = await verifyTurnstile(request, env, body.token);
      if (!verified.ok) return error(verified.message, verified.status);
      if (!(await rateCheck(env, request, 'publish', 5))) {
        return error('You have made today\'s free invitations. Please come back tomorrow!', 429);
      }
      const res = await stubFor(env, derived).fetch('https://invite/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invitation, hostHash }),
      });
      const data = await res.json().catch(() => null);
      if (!data?.ok) return error('Invitation could not be published. Please try again.', 503);
      return reply({ success: true, id: derived, hostToken: clientHost, expires: data.expires, deduped: data.deduped === true });
    }
    const verified = await verifyTurnstile(request, env, body.token);
    if (!verified.ok) return error(verified.message, verified.status);
    if (!(await rateCheck(env, request, 'publish', 5))) {
      return error('You have made today\'s free invitations. Please come back tomorrow!', 429);
    }
    const id = randomId(10);
    const hostToken = randomId(16) + randomId(16);
    const res = await stubFor(env, id).fetch('https://invite/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ invitation, hostHash: await sha256(hostToken) }),
    });
    const data = await res.json().catch(() => null);
    if (!data?.ok) return error('Invitation could not be published. Please try again.', 503);
    return reply({ success: true, id, hostToken, expires: data.expires });
  }

  // POST /api/invite/:id/rsvp — guest reply (rate limited, no account).
  const rsvpMatch = path.match(/^\/api\/invite\/([a-z0-9]{10})\/rsvp$/);
  if (rsvpMatch) {
    const body = await jsonInput(request);
    const name = clean(body?.name, 60);
    if (!name) return error('Please add your name.', 400);
    if (!(await rateCheck(env, request, 'rsvp', 30))) {
      return error('Too many RSVPs from this connection. Please try later.', 429);
    }
    const entry = {
      name,
      attending: body?.attending === true,
      guests: Math.min(20, Math.max(1, parseInt(body?.guests, 10) || 1)),
      message: clean(body?.message, 300),
      at: Date.now(),
    };
    const res = await stubFor(env, rsvpMatch[1]).fetch('https://invite/rsvp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entry }),
    });
    const data = await res.json().catch(() => null);
    if (!data?.ok) return error('This invitation is no longer available.', res.status === 410 ? 410 : 404);
    return reply({ success: true });
  }

  // POST /api/invite/:id/(update|extend|delete) — host token + Turnstile.
  const hostMatch = path.match(/^\/api\/invite\/([a-z0-9]{10})\/(update|extend|delete)$/);
  if (hostMatch) {
    const body = await jsonInput(request, 1200 * 1024);
    if (!body || typeof body.host !== 'string' || body.host.length < 20) {
      return error('Host link is invalid.', 403);
    }
    const verified = await verifyTurnstile(request, env, body.token);
    if (!verified.ok) return error(verified.message, verified.status);
    const payload = { hostHash: await sha256(body.host) };
    if (hostMatch[2] === 'update') {
      const invitation = sanitizeInvitation(body.invitation);
      if (!invitation) return error('Please add names and a valid event date.', 400);
      payload.invitation = invitation;
    }
    const res = await stubFor(env, hostMatch[1]).fetch('https://invite/' + hostMatch[2], {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => null);
    if (!data?.ok) return error('Host link is invalid.', res.status === 410 ? 410 : 403);
    return reply({ success: true, expires: data.expires });
  }

  return error('API endpoint not found.', 404);
}

export { ID_RE };
