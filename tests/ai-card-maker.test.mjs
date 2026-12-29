import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import worker, { CardRateLimitState } from '../worker/api.mjs';

const base = 'https://toolscresta.com';
const assets = { fetch: async () => new Response('static', { status: 200 }) };
const post = (body) => new Request(base + '/api/card', {
  method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base },
  body: JSON.stringify(body),
});

test('AI Card Maker refuses paid Gemini provider', async () => {
  const res = await worker.fetch(post({ prompt: 'pink flowers', category: 'birthday', style: 'watercolor', token: 'x'.repeat(20) }),
    { ASSETS: assets, IMAGE_PROVIDER: 'gemini', AI: { run: async () => ({ image: 'a'.repeat(200) }) }, TURNSTILE_SECRET: 's' });
  assert.equal(res.status, 503);
  assert.match((await res.json()).error, /free FLUX/);
});

test('AI Card Maker validates prompt, category, style and blocked words before AI', async () => {
  const env = { ASSETS: assets, IMAGE_PROVIDER: 'flux', AI: { run: async () => { throw new Error('must not run'); } }, TURNSTILE_SECRET: 's' };
  for (const body of [
    { prompt: 'ab', category: 'birthday', style: 'watercolor' },
    { prompt: 'pink flowers', category: 'nope', style: 'watercolor' },
    { prompt: 'pink flowers', category: 'eid', style: 'nope' },
    { prompt: 'a bomb card', category: 'general', style: 'flat' },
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
  for (const word of ['birthday', 'wedding', 'anniversary', 'eid', 'general', 'watercolor', 'Animated card', 'Download PNG', 'Download Animated (WebM)', '3 free AI cards per day']) {
    assert.ok(panel.includes(word), word);
  }
  assert.ok(view.includes('aiMode && <AiCardMakerPanel'));
  assert.ok(!panel.includes('Ayesha'), 'no sample names pre-filled');
});
