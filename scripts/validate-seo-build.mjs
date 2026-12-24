/**
 * Validate real, generated HTML before GitHub Pages/Cloudflare release.
 * This is a source/build test; it does not claim a live Lighthouse score.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = 'dist';
const read = path => readFileSync(join(root, path), 'utf8');
const xml = read('sitemap.xml');
const robots = read('robots.txt');
const urls = [...xml.matchAll(/<loc>(https:\/\/[^<]+)<\/loc>/g)].map(m => m[1]);
assert.ok(urls.length >= 20, 'Missing expected public tool and legal routes');
assert.equal(new Set(urls).size, urls.length, 'Duplicate sitemap URL');
assert.ok(urls.every(url => url.startsWith('https://toolscresta.com/')), 'Sitemap must use primary ToolsCresta domain only');
assert.ok(!urls.some(url => url.includes('/admin/') || url.includes('/invite/') || url.includes('/api/')), 'Sitemap exposed private/backend URL');
const lastmods = [...xml.matchAll(/<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>/g)];
assert.equal(lastmods.length, urls.length, 'Every sitemap URL must carry a lastmod date');
assert.match(robots, /Sitemap: https:\/\/toolscresta\.com\/sitemap\.xml/);

const titles = new Set();
for (const url of urls) {
  const route = new URL(url).pathname;
  const entry = route === '/' ? 'index.html' : route.slice(1) + 'index.html';
  assert.ok(existsSync(join(root, entry)), 'Missing indexable entrypoint ' + route);
  const html = read(entry);
  assert.match(html, /<meta name="description" content="[^"]+"/, route + ' lacks a description');
  assert.match(html, /<meta property="og:url" content="https:\/\/toolscresta\.com\//, route + ' lacks primary OG URL');
  assert.match(html, /<meta property="og:image" content="https:\/\/toolscresta\.com\/assets\/og-image\.jpg"/, route + ' lacks og:image');
  assert.match(html, /<meta name="twitter:image" content="https:\/\/toolscresta\.com\/assets\/og-image\.jpg"/, route + ' lacks twitter:image');
  assert.equal([...html.matchAll(/<meta name="twitter:card"/g)].length, 1, route + ' must have exactly one twitter:card');
  assert.match(html, /"@type":"(WebPage|AboutPage)"/, route + ' lacks WebPage structured data');
  // AEO entity graph on every public route.
  assert.match(html, /"@type":"Organization"/, route + ' lacks Organization entity');
  assert.match(html, /"@type":"Person"/, route + ' lacks founder Person entity');
  assert.match(html, /Moavia Hassan/, route + ' does not name the founder');
  assert.match(html, /"@type":"WebSite"/, route + ' lacks WebSite entity');
  assert.match(html, /support@toolscresta\.com/, route + ' lacks public support email');
  assert.match(html, /"@type":"ContactPoint"/, route + ' lacks Organization contactPoint');
  // Every JSON-LD block must parse — broken schema is worse than none.
  for (const block of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    JSON.parse(block[1]);
  }
  const toolRoutes = ['/qr-code-generator/', '/merge-pdf/', '/split-pdf/', '/rotate-pdf/', '/organize-pdf/', '/pdf-to-excel/', '/excel-to-pdf/', '/sign-pdf/', '/ocr-pdf/', '/pdf-to-powerpoint/', '/powerpoint-to-pdf/', '/extract-images-from-pdf/', '/watermark-pdf/', '/add-page-numbers/', '/crop-pdf/', '/html-to-pdf/', '/repair-pdf/', '/compare-pdf/', '/redact-pdf/', '/pdf-to-jpg/', '/protect-pdf/', '/unlock-pdf/', '/compress-pdf/', '/image-to-pdf/', '/edit-pdf/',
    '/background-remover/', '/visiting-card-generator/', '/ai-card-generator/', '/wedding-card-maker/',
    '/birthday-card-maker/', '/pdf-to-word/', '/word-to-pdf/', '/compress-video/'];
  if (route === '/' || toolRoutes.includes(route)) {
    assert.match(html, /<h2>Quick answer<\/h2>/, route + ' lacks visible Quick answer block');
    assert.match(html, /<caption>Key facts<\/caption>/, route + ' lacks visible facts table');
    assert.match(html, /"@type":"FAQPage"/, route + ' lacks FAQPage structured data');
  }
  if (toolRoutes.includes(route)) {
    assert.match(html, /"@type":"SoftwareApplication"/, route + ' lacks SoftwareApplication structured data');
    assert.match(html, /"@type":"HowTo"/, route + ' lacks HowTo structured data');
    assert.match(html, /"@type":"HowToStep"/, route + ' lacks HowTo steps');
  }
  const canonical = [...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)];
  assert.equal(canonical.length, 1, route + ' must have exactly one canonical');
  assert.equal(canonical[0][1], url, route + ' canonical differs from sitemap');
  const title = html.match(/<title>([^<]+)<\/title>/i)?.[1];
  assert.ok(title && title.length > 12 && !titles.has(title), 'Duplicate/missing title for ' + route);
  titles.add(title);
  assert.doesNotMatch(html, /<meta name="robots" content="noindex/i, 'Public sitemap entry incorrectly noindex: ' + route);
  if (route.startsWith('/blog/') && route !== '/blog/') {
    assert.match(html, /"@type":"Article"/, route + ' lacks Article structured data');
    assert.match(html, /<meta property="og:type" content="article" \/>/, route + ' og:type must be article');
  }
}

for (const path of ['admin/index.html', 'invite/index.html', '404.html']) {
  assert.match(read(path), /<meta name="robots" content="noindex/i, path + ' must not be indexed');
}
assert.ok(existsSync(join(root, 'assets', 'og-image.jpg')), 'dist/assets/og-image.jpg missing — run the full build so scripts/generate-og-image.mjs writes it');
assert.ok(existsSync(join(root, 'llms.txt')), 'dist/llms.txt missing');
// GEO: llms-full.txt must be a real text file (not the SPA fallback) carrying
// every tool's citable facts, and AI crawlers must be allowed by name.
assert.ok(existsSync(join(root, 'llms-full.txt')), 'dist/llms-full.txt missing');
const llms = read('llms.txt');
const llmsFull = read('llms-full.txt');
assert.match(llms, /llms-full\.txt/, 'llms.txt must link llms-full.txt');
assert.match(llms, /Last updated: \d{4}-\d{2}-\d{2}/, 'llms.txt lacks freshness date');
assert.match(llmsFull, /Last updated: \d{4}-\d{2}-\d{2}/, 'llms-full.txt lacks freshness date');
assert.match(llmsFull, /Moavia Hassan/, 'llms-full.txt does not name the founder');
assert.match(llms, /support@toolscresta\.com/, 'llms.txt lacks support email');
assert.match(llmsFull, /support@toolscresta\.com/, 'llms-full.txt lacks support email');
assert.doesNotMatch(llmsFull, /<html/i, 'llms-full.txt must be plain text, not SPA HTML');
for (const toolRoute of ['/edit-pdf/', '/merge-pdf/', '/split-pdf/', '/rotate-pdf/', '/organize-pdf/', '/pdf-to-excel/', '/excel-to-pdf/', '/sign-pdf/', '/ocr-pdf/', '/pdf-to-powerpoint/', '/powerpoint-to-pdf/', '/extract-images-from-pdf/', '/watermark-pdf/', '/add-page-numbers/', '/crop-pdf/', '/html-to-pdf/', '/repair-pdf/', '/compare-pdf/', '/redact-pdf/', '/pdf-to-jpg/', '/protect-pdf/', '/unlock-pdf/', '/pdf-to-word/', '/word-to-pdf/', '/compress-pdf/',
  '/image-to-pdf/', '/qr-code-generator/', '/background-remover/', '/compress-video/',
  '/visiting-card-generator/', '/ai-card-generator/', '/wedding-card-maker/', '/birthday-card-maker/']) {
  assert.ok(llmsFull.includes('https://toolscresta.com' + toolRoute),
    'llms-full.txt missing tool ' + toolRoute);
}
assert.match(llmsFull, /Comparison note:/, 'llms-full.txt lacks honest comparison notes');
for (const bot of ['GPTBot', 'OAI-SearchBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended']) {
  assert.match(robots, new RegExp('User-agent: ' + bot + '\\nAllow:'),
    'robots.txt must explicitly allow ' + bot);
}
const homepage = read('index.html');
const entryJs = [...homepage.matchAll(/<script[^>]+src="([^"]+)"/g)]
  .map(match => match[1])
  .find(url => url.includes('/assets/index-') && url.endsWith('.js'));
assert.ok(entryJs, 'Compiled main JS script missing from HTML');
const bundle = entryJs.slice(entryJs.indexOf('/assets/') + 1);
const bytes = statSync(join(root, bundle)).size;
// Guard against accidentally re-introducing the huge Firebase SDK to the entrypoint.
assert.ok(bytes <= 450_000, 'Initial main JavaScript exceeds 450KB; review eager imports');
console.log('SEO + performance budget PASS:', urls.length, 'canonical routes; main entry',
  Math.round(bytes / 1024) + ' KiB (uncompressed).');
