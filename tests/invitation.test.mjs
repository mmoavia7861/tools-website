import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import worker, { InviteState } from '../worker/api.mjs';
import { sanitizeInvitation } from '../worker/invite.mjs';

const base = 'https://toolscresta.com';

// In-memory Durable Object namespace double.
function fakeInvites() {
  const objects = new Map();
  return {
    idFromName: name => name,
    get: name => {
      if (!objects.has(name)) {
        const store = new Map();
        objects.set(name, new InviteState({
          storage: {
            get: async k => store.get(k),
            put: async (k, v) => store.set(k, v),
            list: async ({ prefix }) => new Map([...store].filter(([k]) => k.startsWith(prefix))),
            deleteAll: async () => store.clear(),
          },
        }));
      }
      const obj = objects.get(name);
      return { fetch: (url, opts) => obj.fetch(new Request(url, opts)) };
    },
  };
}

const invitation = {
  eventType: 'baraat', eventTitle: 'The Wedding Of', names: 'Ayesha & Bilal',
  message: 'Join us', dateISO: '2027-02-14T19:00', venueName: 'Pearl Hall',
  venueAddress: 'Lahore', theme: 'maroon', font: 'elegant', decoration: 'royal',
  musicId: 'orig-wedding-1', scratch: true, rsvp: true, program: [], photos: [],
};

const post = (path, body) => new Request(base + path, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: base, 'CF-Connecting-IP': '203.0.113.7' },
  body: JSON.stringify(body),
});

// Turnstile siteverify is stubbed at fetch level for publish/host actions.
const realFetch = globalThis.fetch;
function stubTurnstile() {
  globalThis.fetch = async (url, opts) => {
    if (String(url).includes('challenges.cloudflare.com')) {
      return Response.json({ success: true, hostname: 'toolscresta.com' });
    }
    return realFetch(url, opts);
  };
}
function unstub() { globalThis.fetch = realFetch; }

test('worker sanitize mirrors client rules', () => {
  assert.equal(sanitizeInvitation({}), null);
  const clean = sanitizeInvitation({ ...invitation, musicId: 'pirated', mapsUrl: 'http://x' });
  assert.equal(clean.musicId, 'none');
  assert.equal(clean.mapsUrl, '');
});

test('publish -> guest fetch -> rsvp -> host list -> delete flow', async () => {
  stubTurnstile();
  try {
    const env = {
      ASSETS: { fetch: async () => new Response('<html><head><title>x</title></head><body></body></html>') },
      INVITES: fakeInvites(),
      TURNSTILE_SECRET: 'secret',
    };
    const pub = await worker.fetch(post('/api/invite', { invitation, token: 't'.repeat(30) }), env);
    assert.equal(pub.status, 200);
    const { id, hostToken } = await pub.json();
    assert.match(id, /^[a-z0-9]{10}$/);
    assert.ok(hostToken.length >= 20);

    const guest = await worker.fetch(new Request(base + '/api/invite/' + id), env);
    assert.equal(guest.status, 200);
    assert.equal((await guest.json()).invitation.names, 'Ayesha & Bilal');

    const rsvp = await worker.fetch(post('/api/invite/' + id + '/rsvp',
      { name: 'Ali', attending: true, guests: 3, message: 'Mubarak' }), env);
    assert.equal(rsvp.status, 200);

    // Wrong host token cannot read the private list.
    const denied = await worker.fetch(
      new Request(base + '/api/invite/' + id + '/rsvps?host=' + 'x'.repeat(32)), env);
    assert.equal(denied.status, 403);

    const list = await worker.fetch(
      new Request(base + '/api/invite/' + id + '/rsvps?host=' + hostToken), env);
    const listBody = await list.json();
    assert.equal(listBody.rsvps.length, 1);
    assert.equal(listBody.totalGuests, 3);

    // OG page carries names + noindex.
    const page = await worker.fetch(new Request(base + '/invite/' + id + '/'), env);
    const html = await page.text();
    assert.match(html, /Ayesha &amp; Bilal/);
    assert.match(html, /noindex/);
    assert.match(html, /og:title/);

    const del = await worker.fetch(post('/api/invite/' + id + '/delete',
      { host: hostToken, token: 't'.repeat(30) }), env);
    assert.equal(del.status, 200);
    const gone = await worker.fetch(new Request(base + '/api/invite/' + id), env);
    assert.equal(gone.status, 404);
  } finally {
    unstub();
  }
});

test('publish rate limit: 5 per day per IP, 6th refused', async () => {
  stubTurnstile();
  try {
    const env = {
      ASSETS: { fetch: async () => new Response('x') },
      INVITES: fakeInvites(),
      TURNSTILE_SECRET: 'secret',
    };
    for (let i = 0; i < 5; i++) {
      const res = await worker.fetch(post('/api/invite', { invitation, token: 't'.repeat(30) }), env);
      assert.equal(res.status, 200, 'publish ' + i);
    }
    const sixth = await worker.fetch(post('/api/invite', { invitation, token: 't'.repeat(30) }), env);
    assert.equal(sixth.status, 429);
  } finally {
    unstub();
  }
});

test('new tool is separate: old card pages only gained a banner link', async () => {
  const builder = await readFile(new URL('../src/views/InvitationMakerView.tsx', import.meta.url), 'utf8');
  const render = await readFile(new URL('../src/invitation/InvitationRender.tsx', import.meta.url), 'utf8');
  for (const word of ['Publish Invitation', 'Live preview', 'Music', 'Scratch', 'Theme']) {
    assert.ok(builder.includes(word) || render.includes(word), word);
  }
  for (const word of ['Open Invitation', 'Scratch to reveal the date', 'Scratch to reveal the venue',
    'Add to Google Calendar', 'Open in Google Maps', 'Will you join us?', 'invite-music-btn']) {
    assert.ok(render.includes(word), word);
  }
  const panel = await readFile(new URL('../src/components/AiCardMakerPanel.tsx', import.meta.url), 'utf8');
  assert.ok(!panel.includes('invitation/'), 'AI Card Maker panel untouched by invitation code');
});
