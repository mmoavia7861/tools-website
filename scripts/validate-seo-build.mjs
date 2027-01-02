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
assert.match(robots, /Disallow: \S*\/api\//, 'robots.txt must disallow /api/');
assert.match(robots, /Disallow: \S*\/invite\//, 'robots.txt must disallow private /invite/ links');

const titles = new Set();
for (const url of urls) {
  const route = new URL(url).pathname;
  const entry = route === '/' ? 'index.html' : route.slice(1) + 'index.html';
  assert.ok(existsSync(join(root, entry)), 'Missing indexable entrypoint ' + route);
  const html = read(entry);
  assert.match(html, /<meta name="description" content="[^"]+"/, route + ' lacks a description');
  assert.match(html, /<meta property="og:url" content="https:\/\/toolscresta\.com\//, route + ' lacks primary OG URL');
  // Per-page OG image (WhatsApp/Facebook preview): exactly one og:image,
  // pointing at a real generated 1200x630 PNG for tool/home/blog pages.
  const ogImages = [...html.matchAll(/<meta property="og:image" content="([^"]+)"/g)].map(m => m[1]);
  assert.equal(ogImages.length, 1, route + ' must have exactly one og:image');
  assert.match(html, new RegExp('<meta name="twitter:image" content="' +
    ogImages[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"'), route + ' twitter:image must match og:image');
  assert.match(html, /<meta property="og:image:width" content="1200" \/>/, route + ' lacks og:image:width');
  assert.match(html, /<meta property="og:image:height" content="630" \/>/, route + ' lacks og:image:height');
  assert.match(html, /<meta property="og:image:alt" content="[^"]+" \/>/, route + ' lacks og:image:alt');
  const ogPath = new URL(ogImages[0]).pathname;
  assert.ok(existsSync(join(root, ogPath.slice(1))), route + ' og:image file missing in dist: ' + ogPath);
  if (ogPath.endsWith('.png')) {
    const png = readFileSync(join(root, ogPath.slice(1)));
    assert.equal(png.subarray(1, 4).toString(), 'PNG', route + ' og:image is not a PNG');
    assert.equal(png.readUInt32BE(16), 1200, route + ' og:image width must be 1200');
    assert.equal(png.readUInt32BE(20), 630, route + ' og:image height must be 630');
  }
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
  const toolRoutes = ['/qr-code-generator/', '/merge-pdf/', '/split-pdf/', '/rotate-pdf/', '/organize-pdf/', '/pdf-to-excel/', '/excel-to-pdf/', '/sign-pdf/', '/ocr-pdf/', '/pdf-to-powerpoint/', '/powerpoint-to-pdf/', '/extract-images-from-pdf/', '/watermark-pdf/', '/add-page-numbers/', '/crop-pdf/', '/html-to-pdf/', '/repair-pdf/', '/compare-pdf/', '/redact-pdf/', '/pdf-to-jpg/', '/protect-pdf/', '/unlock-pdf/', '/compress-pdf/',             '/image-to-pdf/', '/scan-to-pdf/', '/ai-summarizer/', '/chat-with-pdf/', '/edit-pdf/',
    '/background-remover/', '/image-compressor/', '/image-resizer/', '/image-converter/', '/heic-to-jpg/', '/pdf-to-text/', '/fill-pdf-form/',
    '/visiting-card-generator/', '/ai-card-generator/', '/wedding-card-maker/',
    '/birthday-card-maker/', '/invitation-maker/', '/pdf-to-word/', '/word-to-pdf/', '/compress-video/',
    '/calculators/', '/percentage-calculator/', '/gpa-calculator/', '/cgpa-calculator/', '/age-calculator/',
    '/bmi-calculator/', '/emi-calculator/', '/discount-calculator/', '/tip-calculator/',
    '/date-difference-calculator/', '/time-calculator/', '/unit-converter/', '/scientific-calculator/',
    '/fraction-calculator/', '/average-calculator/', '/interest-calculator/', '/password-generator/', '/word-counter/',
    '/video-to-mp3/', '/trim-video/', '/resize-video/', '/video-to-gif/', '/passport-photo-maker/',
    '/image-to-text/', '/pdf-to-markdown/', '/text-to-speech/',
    '/magic-eraser/', '/ai-upscaler/', '/ai-paraphraser/', '/grammar-checker/', '/audio-to-text/', '/translate-pdf/'];
  assert.equal(toolRoutes.length, 75, 'validator must cover all 75 tools');
  // No-JS prerender: real content, headings, FAQ and crawlable links in HTML.
  assert.match(html, /<h1>[^<]+<\/h1>/, route + ' lacks prerendered H1');
  assert.ok((html.match(/<a href="https:\/\/toolscresta\.com\//g) || []).length >= 3,
    route + ' lacks crawlable internal links in prerendered HTML');
  if (toolRoutes.includes(route)) {
    assert.equal(ogPath, '/assets/og/' + route.replace(/^\/|\/$/g, '') + '.png',
      route + ' must use its own per-tool OG image');
    assert.match(html, /<h2>How to use<\/h2>/, route + ' lacks prerendered steps');
    assert.match(html, /<h2>Frequently asked questions<\/h2>/, route + ' lacks visible FAQ');
    assert.match(html, /"@type":"BreadcrumbList"/, route + ' lacks BreadcrumbList schema');
  }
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
    assert.match(html, /<h2>Quick answer<\/h2>/, route + ' lacks blog Quick answer');
    assert.match(html, /<caption>Key facts<\/caption>/, route + ' lacks blog Key facts');
    assert.match(html, /<h2>Frequently asked questions<\/h2>/, route + ' lacks visible blog FAQ');
    assert.match(html, /"@type":"FAQPage"/, route + ' lacks blog FAQPage structured data');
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
    '/image-to-pdf/', '/scan-to-pdf/', '/ai-summarizer/', '/chat-with-pdf/', '/qr-code-generator/', '/background-remover/', '/compress-video/',
  '/calculators/', '/percentage-calculator/', '/gpa-calculator/', '/cgpa-calculator/', '/password-generator/', '/word-counter/',
  '/video-to-mp3/', '/trim-video/', '/resize-video/', '/video-to-gif/', '/passport-photo-maker/', '/image-to-text/', '/pdf-to-markdown/', '/text-to-speech/',
  '/magic-eraser/', '/ai-upscaler/', '/ai-paraphraser/', '/grammar-checker/', '/audio-to-text/', '/translate-pdf/',
  '/visiting-card-generator/', '/ai-card-generator/', '/wedding-card-maker/', '/birthday-card-maker/']) {
  assert.ok(llmsFull.includes('https://toolscresta.com' + toolRoute),
    'llms-full.txt missing tool ' + toolRoute);
}
assert.match(llmsFull, /Comparison note:/, 'llms-full.txt lacks honest comparison notes');
for (const bot of ['GPTBot', 'OAI-SearchBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended']) {
  assert.match(robots, new RegExp('User-agent: ' + bot + '\\nAllow:'),
    'robots.txt must explicitly allow ' + bot);
}
assert.ok(!urls.some(u => u.includes('/ai-pdf-summarizer/')), 'old combined AI URL must not be in sitemap');
const oldAi = read('ai-pdf-summarizer/index.html');
assert.match(oldAi, /rel="canonical" href="https:\/\/toolscresta\.com\/ai-summarizer\//, 'old AI URL canonical must point to /ai-summarizer/');
assert.match(oldAi, /http-equiv="refresh"[^>]*url=\.\.\/ai-summarizer\//, 'old AI URL must redirect to /ai-summarizer/');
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
