import test from 'node:test';
import assert from 'node:assert/strict';
import {
  handleAiText, handleMagicEraser, handleTranslatePdf, chunkForTranslation,
  MAGIC_ERASER_MODEL, MAGIC_ERASER_DAILY_LIMIT, AI_TEXT_DAILY_LIMIT,
  TRANSLATE_PDF_DAILY_LIMIT,
} from '../worker/phase4-ai.mjs';
import { QUOTA_FALLBACK_MESSAGE } from '../worker/pdf-ai.mjs';

const deps = (geminiText, opts = {}) => ({
  reply: (body, status = 200) => new Response(JSON.stringify(body), { status }),
  error: (message, status = 400) => new Response(JSON.stringify({ success: false, error: message }), { status }),
  verifyTurnstile: async () => opts.verifyFail ? { ok: false } : { ok: true },
  jsonInput: async (req) => req.body,
  limitRequests: () => !opts.rateLimited,
  clean: (v, n = 130) => typeof v === 'string' ? v.trim().slice(0, n) : '',
  fetchTimed: async (url, options) => {
    if (opts.capture) opts.capture(JSON.parse(options.body));
    if (opts.failAfter !== undefined && (opts.calls = (opts.calls || 0) + 1) > opts.failAfter) {
      return { ok: false, status: 429, json: async () => ({}) };
    }
    return {
      ok: !opts.geminiFail,
      status: opts.geminiFail ? 429 : 200,
      json: async () => ({ candidates: [{ content: { parts: [{ text: geminiText }] } }] }),
    };
  },
  reserveDaily: async (req, env, scope, limit) => {
    if (opts.captureScope) opts.captureScope(scope, limit);
    return opts.limitHit ? { ok: false, remaining: 0 } : { ok: true, remaining: 9 };
  },
  refundDaily: async () => { if (opts.onRefund) opts.onRefund(); return { ok: true }; },
  reserveGlobalDaily: async (env, scope, limit) => {
    if (opts.captureGlobal) opts.captureGlobal(scope, limit);
    return opts.globalLimitHit ? { ok: false, remaining: 0 } : { ok: true, remaining: 29 };
  },
  refundGlobalDaily: async () => ({ ok: true }),
});
const req = (body) => ({ body: { token: 'x'.repeat(20), ...body }, headers: new Headers() });
const env = { GEMINI_API_KEY: 'test-key-not-real' };
const TEXT = 'He go to school every day and dont likes homework at all.';

test('paraphrase: shared 10/day scope, style prompt, versions returned', async () => {
  let scope; let limit; let sent;
  const res = await handleAiText(req({ text: TEXT, style: 'formal' }), env,
    deps('Version 1: He attends school daily.\nVersion 2: He goes to school each day.', {
      capture: b => { sent = b; }, captureScope: (s, l) => { scope = s; limit = l; },
    }), 'paraphrase');
  const data = await res.json();
  assert.equal(data.success, true);
  assert.match(data.reply, /Version 1:/);
  assert.equal(scope, 'ai-text-tools');
  assert.equal(limit, AI_TEXT_DAILY_LIMIT);
  assert.match(sent.systemInstruction.parts[0].text, /formal, polite/);
  assert.match(sent.systemInstruction.parts[0].text, /Preserve the exact meaning/);
});

test('grammar: same shared scope as paraphrase, explanations requested', async () => {
  let scope; let sent;
  const res = await handleAiText(req({ text: TEXT }), env,
    deps('Corrected text:\nHe goes to school every day.\nMistakes explained:\n- he go -> he goes: verb takes s', {
      capture: b => { sent = b; }, captureScope: s => { scope = s; },
    }), 'grammar');
  assert.equal((await res.json()).success, true);
  assert.equal(scope, 'ai-text-tools');
  assert.match(sent.systemInstruction.parts[0].text, /Mistakes explained:/);
});

test('ai text: turnstile fail, oversize, limit and kill-switch are plain', async () => {
  const noVerify = await handleAiText(req({ text: TEXT }), env, deps('x', { verifyFail: true }), 'paraphrase');
  assert.equal(noVerify.status, 403);
  const big = await handleAiText(req({ text: 'word '.repeat(600) }), env, deps('x'), 'grammar');
  assert.equal(big.status, 413);
  assert.match((await big.json()).error, /2,000 characters/);
  const limited = await handleAiText(req({ text: TEXT }), env, deps('x', { limitHit: true }), 'paraphrase');
  assert.equal(limited.status, 429);
  assert.equal((await limited.json()).error, QUOTA_FALLBACK_MESSAGE);
  const off = await handleAiText(req({ text: TEXT }), { ...env, TOOL_PARAPHRASER_ENABLED: '0' }, deps('x'), 'paraphrase');
  assert.equal(off.status, 503);
  let refunded = false;
  const failed = await handleAiText(req({ text: TEXT }), env,
    deps('x', { geminiFail: true, onRefund: () => { refunded = true; } }), 'grammar');
  assert.equal(failed.status, 502);
  assert.equal(refunded, true);
});

test('translate: sections translated, 2/day scope, page markers kept in prompt', async () => {
  let scope; let limit; const prompts = [];
  const text = '[Page 1]\n' + 'The school opens at eight in the morning. '.repeat(120);
  const res = await handleTranslatePdf(req({ text, pages: 3, language: 'urdu' }), env,
    deps('ترجمہ شدہ متن', {
      capture: b => prompts.push(b), captureScope: (s, l) => { scope = s; limit = l; },
    }));
  const data = await res.json();
  assert.equal(data.success, true);
  assert.equal(data.partial, false);
  assert.ok(data.sectionsTotal >= 2);
  assert.equal(scope, 'translate-pdf');
  assert.equal(limit, TRANSLATE_PDF_DAILY_LIMIT);
  assert.match(prompts[0].systemInstruction.parts[0].text, /Urdu/);
  assert.match(prompts[0].systemInstruction.parts[0].text, /\[Page N\] markers/);
});

test('translate: quota failure mid-document still returns the partial result', async () => {
  const text = '[Page 1]\n' + 'A long document section with real words. '.repeat(200);
  const res = await handleTranslatePdf(req({ text, pages: 5, language: 'english' }), env,
    deps('Translated part.', { failAfter: 1 }));
  const data = await res.json();
  assert.equal(data.success, true);
  assert.equal(data.partial, true);
  assert.equal(data.sectionsDone, 1);
  assert.ok(data.sectionsTotal > 1);
  assert.match(data.note, /Download the finished part/);
});

test('translate: page/char/language limits refused before any AI call', async () => {
  let called = false;
  const capture = () => { called = true; };
  const manyPages = await handleTranslatePdf(
    req({ text: 'word '.repeat(100), pages: 11, language: 'urdu' }), env, deps('x', { capture }));
  assert.equal(manyPages.status, 413);
  const big = await handleTranslatePdf(
    req({ text: 'word '.repeat(5000), pages: 2, language: 'urdu' }), env, deps('x', { capture }));
  assert.equal(big.status, 413);
  const badLang = await handleTranslatePdf(
    req({ text: 'word '.repeat(100), pages: 2, language: 'klingon' }), env, deps('x', { capture }));
  assert.equal(badLang.status, 400);
  assert.equal(called, false);
});

test('chunkForTranslation keeps every section within the cap', () => {
  const chunks = chunkForTranslation('Sentence one is here. '.repeat(600), 4000);
  assert.ok(chunks.length > 1);
  for (const c of chunks) assert.ok(c.length <= 4000);
});

// Minimal valid JPEG/PNG headers padded past the minimum length.
const jpegB64 = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(300, 7),
]).toString('base64');
const pngB64 = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(300, 7),
]).toString('base64');
const eraserEnv = (run) => ({ AI: { run } });
const eraserBody = { image: 'data:image/jpeg;base64,' + jpegB64, mask: 'data:image/png;base64,' + pngB64, width: 1024, height: 768 };

test('magic eraser: klein-4b multipart with overlay+mask, 3/day + global cap', async () => {
  let model; let form; let scope; let limit; let globalScope; let globalLimit;
  const run = async (m, input) => {
    model = m;
    form = await new Response(input.multipart.body, { headers: { 'content-type': input.multipart.contentType } }).formData();
    return { image: Buffer.alloc(400, 9).toString('base64') };
  };
  const res = await handleMagicEraser(req(eraserBody), eraserEnv(run),
    deps('x', {
      captureScope: (s, l) => { scope = s; limit = l; },
      captureGlobal: (s, l) => { globalScope = s; globalLimit = l; },
    }));
  const data = await res.json();
  assert.equal(data.success, true);
  assert.equal(model, MAGIC_ERASER_MODEL);
  assert.equal(scope, 'magic-eraser');
  assert.equal(limit, MAGIC_ERASER_DAILY_LIMIT);
  assert.equal(globalScope, 'magic-eraser');
  assert.equal(globalLimit, 30);
  assert.ok(form.get('input_image_0'));
  assert.ok(form.get('input_image_1'));
  assert.match(form.get('prompt'), /painted solid red/);
  assert.equal(form.get('width'), '1024');
});

test('magic eraser: global cap protects card maker quota with plain fallback', async () => {
  let ran = false;
  const res = await handleMagicEraser(req(eraserBody),
    eraserEnv(async () => { ran = true; return { image: 'x' }; }),
    deps('x', { globalLimitHit: true }));
  assert.equal(res.status, 429);
  assert.equal((await res.json()).error, QUOTA_FALLBACK_MESSAGE);
  assert.equal(ran, false);
});

test('magic eraser: bad image, turnstile fail, kill-switch, quota error', async () => {
  const run = async () => ({ image: Buffer.alloc(400, 9).toString('base64') });
  const bad = await handleMagicEraser(req({ ...eraserBody, image: 'not-base64!!' }), eraserEnv(run), deps('x'));
  assert.equal(bad.status, 400);
  const noVerify = await handleMagicEraser(req(eraserBody), eraserEnv(run), deps('x', { verifyFail: true }));
  assert.equal(noVerify.status, 403);
  const off = await handleMagicEraser(req(eraserBody),
    { ...eraserEnv(run), TOOL_MAGIC_ERASER_ENABLED: '0' }, deps('x'));
  assert.equal(off.status, 503);
  const quota = await handleMagicEraser(req(eraserBody),
    eraserEnv(async () => { throw new Error('Neuron quota exceeded 429'); }), deps('x'));
  assert.equal(quota.status, 429);
  assert.equal((await quota.json()).error, QUOTA_FALLBACK_MESSAGE);
});
