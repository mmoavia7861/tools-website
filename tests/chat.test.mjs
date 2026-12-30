import test from 'node:test';
import assert from 'node:assert/strict';
import { handleChat, extractLinks, normalizeQuestion, CHAT_SYSTEM_PROMPT } from '../worker/chat.mjs';
import { CHAT_TOOLS } from '../worker/chat-tools.mjs';

const deps = (geminiText, opts = {}) => ({
  reply: (body, status = 200) => new Response(JSON.stringify(body), { status }),
  error: (message, status = 400) => new Response(JSON.stringify({ success: false, error: message }), { status }),
  verifyTurnstile: async () => opts.verifyFail ? { ok: false } : { ok: true },
  jsonInput: async (req) => req.body,
  limitRequests: () => true,
  clean: (v, n = 130) => typeof v === 'string' ? v.trim().slice(0, n) : '',
  fetchTimed: async () => ({
    ok: !opts.geminiFail,
    status: opts.geminiFail ? 429 : 200,
    json: async () => ({ candidates: [{ content: { parts: [{ text: geminiText }] } }] }),
  }),
  reserveDaily: async () => opts.limitHit ? { ok: false, remaining: 0 } : { ok: true, remaining: 19 },
  refundDaily: async () => ({ ok: true }),
});
const req = (question) => ({ body: { question, history: [], token: 'x'.repeat(20) }, headers: new Headers() });
const env = { GEMINI_API_KEY: 'test', TURNSTILE_SECRET: 'test' };

test('tools list comes from registry: 37 tools, all real paths', () => {
  assert.equal(CHAT_TOOLS.length, 37);
  assert.ok(CHAT_SYSTEM_PROMPT.includes('https://toolscresta.com/compress-pdf/'));
  assert.ok(CHAT_SYSTEM_PROMPT.includes('STRICT SCOPE'));
});

test('prompt: weaknesses/feedback/comparison answered honestly, no deflection', () => {
  assert.match(CHAT_SYSTEM_PROMPT, /weaknesses, shortcomings, feedback, complaints/);
  assert.match(CHAT_SYSTEM_PROMPT, /never deflect/);
  assert.match(CHAT_SYSTEM_PROMPT, /direct answer FIRST/);
  assert.match(CHAT_SYSTEM_PROMPT, /never claim ToolsCresta is perfect/);
  assert.match(CHAT_SYSTEM_PROMPT, /Never invent facts, prices, limits, or features about other websites/);
  assert.match(CHAT_SYSTEM_PROMPT, /Do not promise a fix or a timeline/);
  assert.match(CHAT_SYSTEM_PROMPT, /Answer the actual question first/);
  // Off-topic still declined, language match kept.
  assert.match(CHAT_SYSTEM_PROMPT, /weather, news, general knowledge/);
  assert.match(CHAT_SYSTEM_PROMPT, /Roman Urdu question, Roman Urdu answer/);
  // No secret material in the prompt.
  assert.doesNotMatch(CHAT_SYSTEM_PROMPT, /GEMINI_API_KEY|AIza/);
});

test('weakness question: honest answer first, tool link after', async () => {
  const res = await handleChat(req('What are the weaknesses of this website? weakness-test'), env,
    deps('Honestly, some tools have file-size limits and AI cards have a small daily free limit, so very large files can be slow in the browser. For everyday PDFs it works well: https://toolscresta.com/compress-pdf/'));
  const data = await res.json();
  assert.match(data.reply, /^Honestly/);
  assert.deepEqual(data.links, [{ title: 'Compress PDF', path: '/compress-pdf' }]);
});

test('Is it free? answer passes through with real link button', async () => {
  const res = await handleChat(req('Is it free? Do I need an account?'), env,
    deps('Yes, ToolsCresta tools are free, with no sign-up and no watermark. Open it here: https://toolscresta.com/compress-pdf/'));
  const data = await res.json();
  assert.match(data.reply, /free/);
  assert.deepEqual(data.links, [{ title: 'Compress PDF', path: '/compress-pdf' }]);
});

test('cache: same question second time is cached', async () => {
  const q = 'PDF merge kaise karun cache-test';
  await handleChat(req(q), env, deps('Merge PDF use karein: https://toolscresta.com/merge-pdf/'));
  const res = await handleChat(req(q), env, deps('should not be used'));
  const data = await res.json();
  assert.equal(data.cached, true);
  assert.match(data.reply, /Merge PDF/);
});

test('daily limit: friendly fallback with popular links, no error code', async () => {
  const res = await handleChat(req('qr code banana hai limit-test'), env, deps('x', { limitHit: true }));
  const data = await res.json();
  assert.equal(data.fallback, true);
  assert.ok(data.links.length >= 3);
});

test('gemini failure: graceful fallback, support email, no raw error', async () => {
  const res = await handleChat(req('video compress fail-test'), env, deps('x', { geminiFail: true }));
  const data = await res.json();
  assert.equal(data.fallback, true);
  assert.match(data.reply, /support@toolscresta\.com/);
  assert.doesNotMatch(data.reply, /429|gemini-http/);
});

test('verification failure: clear retry message', async () => {
  const res = await handleChat(req('hello verify-test'), env, deps('x', { verifyFail: true }));
  assert.equal(res.status, 403);
  const data = await res.json();
  assert.match(data.error, /dobara koshish/);
});

test('kill-switch: CHAT_ENABLED=0 disables chat', async () => {
  const res = await handleChat(req('hello'), { ...env, CHAT_ENABLED: '0' }, deps('x'));
  assert.equal(res.status, 503);
});

test('extractLinks only returns real tools', () => {
  assert.deepEqual(extractLinks('see https://toolscresta.com/fake-tool/ and https://evil.com/compress-pdf'), []);
  assert.equal(normalizeQuestion('  Is It FREE?? '), 'is it free');
});
