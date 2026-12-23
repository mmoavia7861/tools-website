import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Run by both CI workflows via `npm run test:api`.
const html = readFileSync(new URL('../index.source.html', import.meta.url), 'utf8');
// The GA consent bootstrap lives in a same-origin external script (not inline
// in the HTML) so the Content-Security-Policy in public/_headers needs no
// script 'unsafe-inline'. These tests assert that arrangement directly.
const consentJs = readFileSync(new URL('../public/analytics-consent.js', import.meta.url), 'utf8');
const headers = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8');
const securityTxt = readFileSync(new URL('../public/.well-known/security.txt', import.meta.url), 'utf8');
const banner = readFileSync(new URL('../src/components/CookieBanner.tsx', import.meta.url), 'utf8');
const footer = readFileSync(new URL('../src/components/Footer.tsx', import.meta.url), 'utf8');

test('ToolsCresta loads the current GA4 destination exactly once with gtag.js', () => {
  assert.equal((html.match(/gtag\/js\?id=G-MG3M619V4F/g) || []).length, 1);
  assert.equal((consentJs.match(/gtag\('config', 'G-MG3M619V4F'\)/g) || []).length, 1);
  assert.ok(!html.includes("gtag('config'"), 'GA config must not be inline in the HTML');
  for (const source of [html, consentJs]) {
    assert.ok(!source.includes('gtm.js?id=GTM-TLK8X39X'), 'Do not load old GTM container alongside GA4');
    assert.ok(!source.includes('G-QQ1H25LES8'), 'Do not reuse the old Google Analytics stream');
  }
});

test('Google Consent Mode v2 defaults precede the Google tag loader', () => {
  // The same-origin consent script must be loaded before the Google tag
  // loader, and the denied-by-default consent state must be set inside it.
  const consentScript = html.indexOf('analytics-consent.js');
  const loader = html.indexOf('gtag/js?id=G-MG3M619V4F');
  assert.ok(consentScript > -1 && loader > consentScript);
  assert.ok(consentJs.includes("gtag('consent', 'default'"));
  assert.ok(!html.includes("gtag('consent', 'default'"), 'Consent defaults must not be inline in the HTML');
  for (const category of ['analytics_storage', 'ad_storage', 'ad_user_data', 'ad_personalization']) {
    assert.ok(consentJs.includes("'" + category + "': 'denied'"));
  }
});

test('Analytics consent persists and is sent to Google consent update', () => {
  assert.ok(consentJs.includes("toolscresta_privacy_consent"));
  assert.ok(banner.includes("localStorage.setItem('toolscresta_privacy_consent'"));
  assert.ok(banner.includes("tag('consent', 'update'"));
  assert.ok(banner.includes("analytics_storage: allowed ? 'granted' : 'denied'"));
  assert.ok(footer.includes("localStorage.removeItem('toolscresta_privacy_consent')"));
  assert.ok(footer.includes("analytics_storage: 'denied'"));
});

test('CSP forbids inline scripts and security.txt is published', () => {
  const csp = headers.match(/Content-Security-Policy:\s*(.+)/)?.[1] || '';
  assert.ok(csp.includes("default-src 'self'"), 'CSP must default to same-origin only');
  assert.ok(csp.includes("object-src 'none'"), 'CSP must block plugins/objects');
  const scriptSrc = csp.match(/script-src ([^;]+)/)?.[1] || '';
  assert.ok(scriptSrc.includes("'self'"), 'CSP script-src must allow same-origin scripts');
  assert.ok(!scriptSrc.includes("'unsafe-inline'"), "CSP script-src must not allow 'unsafe-inline'");
  assert.ok(!scriptSrc.includes("'unsafe-eval'"), "CSP script-src must not allow 'unsafe-eval'");
  assert.ok(securityTxt.includes('Contact: mailto:support@toolscresta.com'));
  assert.ok(securityTxt.includes('Canonical: https://toolscresta.com/.well-known/security.txt'));
  assert.ok(headers.includes('/.well-known/security.txt'), 'security.txt must be served as plain text');
});
