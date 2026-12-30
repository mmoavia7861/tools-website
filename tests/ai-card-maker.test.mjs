import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import worker, { CardRateLimitState, CardShareState } from '../worker/api.mjs';

const base = 'https://toolscresta.com';
const assets = { fetch: async () => new Response('static', { status: 200 }) };
const post = (body) => new Request(base + '/api/card', {
  method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base },
  body: JSON.stringify(body),
});

test('AI Card Maker refuses paid Gemini provider', async () => {
  const res = await worker.fetch(post({ prompt: 'pink flowers', category: 'birthday', style: 'pastel-dreamy', ratio: 'portrait', token: 'x'.repeat(20) }),
    { ASSETS: assets, IMAGE_PROVIDER: 'gemini', AI: { run: async () => ({ image: 'a'.repeat(200) }) }, TURNSTILE_SECRET: 's' });
  assert.equal(res.status, 503);
  assert.match((await res.json()).error, /free FLUX/);
});

test('AI Card Maker validates prompt, category, style and blocked words before AI', async () => {
  const env = { ASSETS: assets, IMAGE_PROVIDER: 'flux', AI: { run: async () => { throw new Error('must not run'); } }, TURNSTILE_SECRET: 's' };
  for (const body of [
    { prompt: 'ab', category: 'birthday', style: 'pastel-dreamy' },
    { prompt: 'pink flowers', category: 'nope', style: 'pastel-dreamy' },
    { prompt: 'pink flowers', category: 'eid', style: 'nope' },
    { prompt: 'pink flowers', category: 'eid', style: 'minimal', ratio: 'wide' },
    { prompt: 'a bomb card', category: 'general', style: 'minimal' },
  ]) {
    const res = await worker.fetch(post({ ...body, token: 'x'.repeat(20) }), env);
    assert.equal(res.status, 400, JSON.stringify(body));
  }
});

test('daily rate limit state allows 3, blocks 4th, refund restores one', async () => {
  const store = new Map();
  const state = { storage: {
    get: async k => store.get(k),
    put: async (k, v) => store.set(k, v),
  } };
  const limiter = new CardRateLimitState(state);
  const call = async (action) => (await limiter.fetch(new Request('https://x/' + action, {
    method: 'POST', body: JSON.stringify({ day: '2026-12-29', limit: 3 }),
  }))).json();
  assert.deepEqual(await call('reserve'), { ok: true, remaining: 2 });
  assert.deepEqual(await call('reserve'), { ok: true, remaining: 1 });
  assert.deepEqual(await call('reserve'), { ok: true, remaining: 0 });
  assert.deepEqual(await call('reserve'), { ok: false, remaining: 0 });
  assert.deepEqual(await call('refund'), { ok: true, remaining: 1 });
  assert.deepEqual(await call('reserve'), { ok: true, remaining: 0 });
});

test('panel is integrated into AI tab with categories, animation and downloads', async () => {
  const panel = await readFile(new URL('../src/components/AiCardMakerPanel.tsx', import.meta.url), 'utf8');
  const view = await readFile(new URL('../src/views/AICardGeneratorView.tsx', import.meta.url), 'utf8');
  for (const word of ['new-year', 'Happy New Year 2027', 'Golden Fireworks', 'Islamic Geometric', 'birthday', 'wedding', 'anniversary', 'eid', 'general',
    'luxury-gold', 'pastel-dreamy', '3d-render', 'neon-party', 'floral-watercolor', 'photo-real', 'minimal', 'royal-wedding',
    'portrait', 'square', 'story', 'Animated card', 'Download PNG', 'Animated + Music (WebM)',
    '3 free cards per day', 'Surprise me', 'Share on WhatsApp', 'Copy share link', 'Regenerate',
    'Play card', 'Music', 'Text style']) {
    assert.ok(panel.includes(word), word);
  }
  assert.ok(view.includes('<AiCardMakerPanel'));
  assert.ok(view.includes('showTemplates'), 'templates behind their own tab on AI page');
  assert.ok(!panel.includes('Ayesha'), 'no sample names pre-filled');
});

test('share link state stores chunks, reads back, expires after 30 days', async () => {
  const store = new Map();
  const state = { storage: {
    get: async k => store.get(k),
    put: async (k, v) => store.set(k, v),
    deleteAll: async () => store.clear(),
  } };
  const share = new CardShareState(state);
  const image = 'data:image/jpeg;base64,' + 'a'.repeat(250000);
  const put = await (await share.fetch(new Request('https://x/put', {
    method: 'POST', body: JSON.stringify({ image, headline: 'Hi', category: 'birthday' }),
  }))).json();
  assert.equal(put.ok, true);
  const got = await (await share.fetch(new Request('https://x/get'))).json();
  assert.equal(got.ok, true);
  assert.equal(got.card.image, image);
  assert.equal(got.card.headline, 'Hi');
  const meta = store.get('meta');
  store.set('meta', { ...meta, expires: Date.now() - 1 });
  const expired = await share.fetch(new Request('https://x/get'));
  assert.equal(expired.status, 410);
  assert.equal(store.size, 0, 'expired share deleted');
});

test('share create validates image and returns id; get rejects bad id', async () => {
  const bad = await worker.fetch(new Request(base + '/api/card/share', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base },
    body: JSON.stringify({ image: 'not-an-image' }),
  }), { ASSETS: assets, CARD_SHARE: { idFromName: n => n, get: () => ({ fetch: async () => Response.json({ ok: true }) }) } });
  assert.equal(bad.status, 400);
  const missing = await worker.fetch(new Request(base + '/api/card/share/NOPE!'),
    { ASSETS: assets, CARD_SHARE: { idFromName: n => n, get: () => ({ fetch: async () => Response.json({ ok: false }, { status: 404 }) }) } });
  assert.equal(missing.status, 404);
});
