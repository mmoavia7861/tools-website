import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { handleContact } from '../worker/contact.mjs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('unknown paths return a real 404 (Workers 404-page handling)', () => {
  for (const toml of ['wrangler.production.toml', 'wrangler.toml']) {
    const text = read(toml);
    assert.match(text, /not_found_handling = "404-page"/, toml);
    assert.doesNotMatch(text, /single-page-application/, toml);
  }
  // Alias routes the SPA router accepts get real entrypoints so they
  // do not 404 under 404-page handling.
  const prepare = read('scripts/prepare-pages-seo.mjs');
  assert.match(prepare, /'visiting-card', '\/visiting-card-generator\/'/);
  assert.match(prepare, /'video-compressor', '\/compress-video\/'/);
  assert.match(prepare, /writeFileSync\(join\(root, '404\.html'\), notFoundHtml\)/);
});

test('extra security headers without weakening CSP', () => {
  const headers = read('public/_headers');
  for (const directive of [
    'camera=()', 'microphone=()', 'geolocation=()', 'payment=()',
    'usb=()', 'serial=()', 'bluetooth=()', 'midi=()',
    'magnetometer=()', 'gyroscope=()', 'accelerometer=()',
    'interest-cohort=()', 'clipboard-read=()',
  ]) assert.ok(headers.includes(directive), directive);
  assert.match(headers, /Cross-Origin-Opener-Policy: same-origin/);
  assert.match(headers, /Cross-Origin-Resource-Policy: same-origin/);
  // CSP from PR #37 stays intact: no script unsafe-inline/unsafe-eval.
  const csp = headers.split('\n').find((l) => l.includes('Content-Security-Policy:'));
  assert.ok(csp.includes("default-src 'self'"));
  assert.ok(csp.includes("object-src 'none'"));
  assert.doesNotMatch(csp, /script-src[^;]*'unsafe-inline'/);
  assert.doesNotMatch(csp, /'unsafe-eval'/);
});

test('sharing warnings and size limit are shown', () => {
  const qr = read('src/views/QRGeneratorView.tsx');
  assert.match(qr, /Anyone who scans this QR code can see the Wi-Fi password/);
  assert.match(qr, /Anyone who scans this QR code can see these contact details/);
  const bg = read('src/views/BackgroundRemoverView.tsx');
  assert.match(bg, /up to 15 MB and 4096px/);
  // The displayed limit matches the enforced validator default.
  assert.match(read('src/utils/image.ts'), /maxBytes = 15 \* 1024 \* 1024/);
  const ai = read('src/views/AICardGeneratorView.tsx');
  assert.match(ai, /Do not enter personal or private details/);
});

test('contact form cannot write Firestore directly; rules deny public create', () => {
  const view = read('src/views/ContactView.tsx');
  assert.doesNotMatch(view, /setDoc|contact_messages/);
  assert.match(view, /fetch\('\/api\/contact'/);
  assert.match(view, /turnstile/);
  const rules = read('firestore.rules');
  const block = rules.split('match /contact_messages/{messageId}')[1];
  assert.match(block, /allow create: if false;/);
});

test('contact Turnstile site key is wired like AI Card (build-time fallback)', () => {
  // Regression: production Worker has no TURNSTILE_SITE_KEY env, so the
  // status endpoint returns turnstileSiteKey:"" and the contact widget
  // never rendered. AI Card and Document Converter work because they use
  // the build-time public key; contact must fall back to the same source.
  const contact = read('src/views/ContactView.tsx');
  assert.match(contact, /import\.meta\.env\.VITE_TURNSTILE_SITE_KEY/);
  assert.match(contact, /runtimeKey \|\| FALLBACK_TURNSTILE_SITE_KEY/);
  assert.match(contact, /catch\(\(\) => start\(FALLBACK_TURNSTILE_SITE_KEY\)\)/);
  // Same wiring as the known-working surfaces.
  assert.match(read('src/views/AICardGeneratorView.tsx'), /import\.meta\.env\.VITE_TURNSTILE_SITE_KEY/);
  assert.match(read('src/views/DocumentConverterView.tsx'), /FALLBACK_TURNSTILE_SITE_KEY/);
  // The secret must never reach the browser bundle sources.
  assert.doesNotMatch(contact, /TURNSTILE_SECRET/);
});

const contactRequest = (body) => new Request('https://toolscresta.com/api/contact', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: 'https://toolscresta.com' },
  body: JSON.stringify(body),
});
const validBody = {
  name: 'Test', email: 'test@example.com', category: 'General question',
  message: 'Hello', website: '', token: 'token-1234567890',
};
const okDeps = {
  limitRequests: () => true,
  verifyTurnstile: async () => ({ ok: true }),
};

test('contact honeypot silently succeeds and stores nothing', async () => {
  let fetched = false;
  const res = await handleContact(
    contactRequest({ ...validBody, website: 'http://spam.example' }),
    {},
    { ...okDeps, fetchImpl: async () => { fetched = true; throw new Error('no'); } },
  );
  assert.equal(res.status, 200);
  assert.equal(fetched, false);
});

test('contact rejects failed Turnstile and invalid input', async () => {
  const bad = await handleContact(contactRequest(validBody), {}, {
    limitRequests: () => true,
    verifyTurnstile: async () => ({ ok: false, status: 403, message: 'Verification failed.' }),
  });
  assert.equal(bad.status, 403);
  const invalid = await handleContact(
    contactRequest({ ...validBody, email: 'not-an-email' }), {}, okDeps);
  assert.equal(invalid.status, 400);
  const limited = await handleContact(contactRequest(validBody), {}, {
    ...okDeps, limitRequests: () => false,
  });
  assert.equal(limited.status, 429);
});

test('contact stores via Firestore REST after verification', async () => {
  // Real RSA key so the service-account JWT signing path runs for real.
  const pair = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true, ['sign', 'verify']);
  const der = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
  const pem = '-----BEGIN PRIVATE KEY-----\n' +
    Buffer.from(der).toString('base64').replace(/(.{64})/g, '$1\n') +
    '\n-----END PRIVATE KEY-----';
  const env = {
    FIREBASE_SERVICE_ACCOUNT_EMAIL:
      'contact@gen-lang-client-0295520231.iam.gserviceaccount.com',
    FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY: pem,
  };
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url: String(url), options });
    if (String(url).includes('oauth2.googleapis.com'))
      return Response.json({ access_token: 'test-access-token' });
    return Response.json({ name: 'projects/x/databases/y/documents/contact_messages/msg-1' });
  };
  const res = await handleContact(contactRequest(validBody), env,
    { ...okDeps, fetchImpl });
  assert.equal(res.status, 200);
  assert.equal(calls.length, 2);
  assert.match(calls[1].url, /firestore\.googleapis\.com\/v1\/projects\/gen-lang-client-0295520231\/databases\/ai-studio-ranknova-[^/]+\/documents\/contact_messages\?documentId=msg-/);
  const fields = JSON.parse(calls[1].options.body).fields;
  assert.equal(fields.status.stringValue, 'new');
  assert.equal(fields.message.stringValue, 'Hello');
  assert.equal(calls[1].options.headers.Authorization, 'Bearer test-access-token');
});

test('contact exact live payload: Firestore PERMISSION_DENIED is logged sanitized and returns 502', async () => {
  // Regression for 2026-12-23 live failure: Turnstile passed, OAuth token
  // was issued, but the Firestore REST create was rejected (service
  // account missing roles/datastore.user), showing "We could not save
  // your message." The failure must log the Google error code only.
  const pair = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true, ['sign', 'verify']);
  const der = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
  const pem = '-----BEGIN PRIVATE KEY-----\n' +
    Buffer.from(der).toString('base64').replace(/(.{64})/g, '$1\n') +
    '\n-----END PRIVATE KEY-----';
  const env = {
    FIREBASE_SERVICE_ACCOUNT_EMAIL:
      'contact@gen-lang-client-0295520231.iam.gserviceaccount.com',
    FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY: pem,
  };
  const fetchImpl = async (url) => {
    if (String(url).includes('oauth2.googleapis.com'))
      return Response.json({ access_token: '<redacted>' });
    return Response.json(
      { error: { code: 403, status: 'PERMISSION_DENIED', message: 'Missing or insufficient permissions.' } },
      { status: 403 });
  };
  const logged = [];
  const originalError = console.error;
  console.error = (...args) => logged.push(args.join(' '));
  let res;
  try {
    res = await handleContact(contactRequest({
      name: 'TEST Muse check',
      email: 'support@toolscresta.com',
      category: 'General question',
      message: 'TEST Muse check - security live check, please delete',
      website: '',
      token: 'token-1234567890',
    }), env, { ...okDeps, fetchImpl });
  } finally {
    console.error = originalError;
  }
  assert.equal(res.status, 502);
  const body = await res.json();
  assert.match(body.error, /We could not save your message/);
  assert.equal(logged.length, 1);
  assert.match(logged[0], /contact_firestore_write_failed/);
  assert.match(logged[0], /PERMISSION_DENIED/);
  // Log must name the exact service account needing the IAM grant and
  // Google's message, so granting a different account is diagnosable.
  assert.match(logged[0], /contact@gen-lang-client-0295520231\.iam\.gserviceaccount\.com/);
  assert.match(logged[0], /Missing or insufficient permissions/);
  assert.doesNotMatch(logged[0], /TEST Muse check|support@toolscresta|test-access-token/);
});
