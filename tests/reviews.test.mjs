import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker, { ReviewState } from '../worker/api.mjs';
import { REVIEW_TOOL_IDS, sanitizeFeedback, sanitizeReview } from '../worker/reviews.mjs';

const base = 'https://toolscresta.com';

// In-memory Durable Object namespace double (same pattern as invitation tests).
function fakeReviews() {
  const objects = new Map();
  return {
    idFromName: name => name,
    get: name => {
      if (!objects.has(name)) {
        const store = new Map();
        objects.set(name, new ReviewState({
          storage: {
            get: async k => store.get(k),
            put: async (k, v) => store.set(k, v),
            delete: async k => store.delete(k),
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

const env = () => ({ REVIEWS: fakeReviews(), TURNSTILE_SECRET: 'test-secret' });
const post = (path, body, headers = {}) => new Request(base + path, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: base, 'CF-Connecting-IP': '203.0.113.9', ...headers },
  body: JSON.stringify(body),
});
const get = (path, headers = {}) => new Request(base + path, { headers });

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

test('review tool allowlist matches the catalog exactly', () => {
  const catalog = readFileSync(new URL('../src/data/toolCatalog.ts', import.meta.url), 'utf8');
  const ids = [...catalog.matchAll(/\{ id: '([a-z0-9-]+)'/g)].map(m => m[1]);
  assert.deepEqual([...REVIEW_TOOL_IDS].sort(), [...ids].sort());
});

test('sanitize rejects spam shapes and unknown tools', () => {
  assert.equal(sanitizeReview({ toolId: 'nope', name: 'Ali', rating: 5, text: 'Great tool' }), null);
  assert.equal(sanitizeReview({ toolId: 'image-compressor', name: 'Ali', rating: 9, text: 'Great tool' }), null);
  assert.equal(sanitizeReview({ toolId: 'image-compressor', name: 'Ali', rating: 5, text: 'visit www.spam.example' }), null);
  assert.equal(sanitizeReview({ toolId: 'image-compressor', name: 'A', rating: 5, text: 'Great tool' }), null);
  assert.deepEqual(
    sanitizeReview({ toolId: 'image-compressor', name: ' Ali ', rating: 5, text: '  Shrunk my photo fast. ' }),
    { toolId: 'image-compressor', name: 'Ali', text: 'Shrunk my photo fast.', rating: 5 },
  );
  assert.equal(sanitizeFeedback({ toolId: 'image-resizer', helpful: 'yes' }), null);
  assert.deepEqual(sanitizeFeedback({ toolId: 'image-resizer', helpful: true }),
    { toolId: 'image-resizer', helpful: true });
});

test('empty state is honest: no reviews, null average, zero counts', async () => {
  const res = await worker.fetch(get('/api/reviews?toolId=image-compressor'), env());
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.deepEqual(data.reviews, []);
  assert.equal(data.reviewCount, 0);
  assert.equal(data.averageRating, null);
  assert.deepEqual(data.feedback, { up: 0, down: 0 });
});

test('a submitted review stays hidden until approved, then shows publicly', async () => {
  stubTurnstile();
  try {
    const e = env();
    const submit = await worker.fetch(post('/api/reviews', {
      toolId: 'image-compressor', name: 'Test User', rating: 5,
      text: 'Compressed my form photo under 100 KB.', token: 't'.repeat(30),
    }), e);
    const submitted = await submit.json();
    assert.equal(submit.status, 200);
    assert.equal(submitted.status, 'pending');

    // Still hidden from the public endpoint.
    let data = await (await worker.fetch(get('/api/reviews?toolId=image-compressor'), e)).json();
    assert.deepEqual(data.reviews, []);
    assert.equal(data.reviewCount, 0);

    // Admin endpoints refuse without the owner session.
    const denied = await worker.fetch(get('/api/admin/reviews'), e);
    assert.equal(denied.status, 401);
    const deniedPost = await worker.fetch(
      post('/api/admin/reviews/moderate', { id: 'x'.repeat(12), action: 'approve' }), e);
    assert.equal(deniedPost.status, 401);

    // Approve through the Durable Object directly (the admin HTTP layer's
    // Firebase verification is covered by the admin OTP tests; here we
    // prove the moderation state machine and public visibility).
    const stub = e.REVIEWS.get(e.REVIEWS.idFromName('toolscresta-reviews'));
    const list = await (await stub.fetch('https://reviews/admin-list')).json();
    assert.equal(list.reviews.length, 1);
    assert.equal(list.reviews[0].status, 'pending');
    const approved = await (await stub.fetch('https://reviews/moderate', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: list.reviews[0].id, action: 'approve' }),
    })).json();
    assert.equal(approved.status, 'approved');

    data = await (await worker.fetch(get('/api/reviews?toolId=image-compressor'), e)).json();
    assert.equal(data.reviewCount, 1);
    assert.equal(data.averageRating, 5);
    assert.equal(data.reviews[0].name, 'Test User');
    // Public shape never carries moderation or connection metadata.
    assert.deepEqual(Object.keys(data.reviews[0]).sort(),
      ['createdAt', 'id', 'name', 'rating', 'text', 'toolId']);

    // Rejecting hides it again.
    await stub.fetch('https://reviews/moderate', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: list.reviews[0].id, action: 'reject' }),
    });
    data = await (await worker.fetch(get('/api/reviews?toolId=image-compressor'), e)).json();
    assert.deepEqual(data.reviews, []);
    assert.equal(data.averageRating, null);
  } finally {
    unstub();
  }
});

test('feedback counts real yes/no answers per tool', async () => {
  stubTurnstile();
  try {
    const e = env();
    for (const helpful of [true, true, false]) {
      const res = await worker.fetch(post('/api/feedback', {
        toolId: 'image-resizer', helpful, token: 't'.repeat(30),
      }), e);
      assert.equal(res.status, 200);
    }
    const data = await (await worker.fetch(get('/api/reviews?toolId=image-resizer'), e)).json();
    assert.deepEqual(data.feedback, { up: 2, down: 1 });
    // Other tools are unaffected.
    const other = await (await worker.fetch(get('/api/reviews?toolId=image-converter'), e)).json();
    assert.deepEqual(other.feedback, { up: 0, down: 0 });
  } finally {
    unstub();
  }
});

test('review submission is rate limited per connection', async () => {
  stubTurnstile();
  try {
    const e = env();
    let last;
    for (let i = 0; i < 4; i++) {
      last = await worker.fetch(post('/api/reviews', {
        toolId: 'merge-pdf', name: 'Test User', rating: 4,
        text: 'Worked well for my documents.', token: 't'.repeat(30),
      }), e);
    }
    assert.equal(last.status, 429);
  } finally {
    unstub();
  }
});
