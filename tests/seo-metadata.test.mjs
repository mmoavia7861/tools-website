import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('all public route titles <=60 and descriptions <=160 chars', () => {
  const prepare = read('scripts/prepare-pages-seo.mjs');
  const routesBlock = prepare.slice(prepare.indexOf('const routes = ['), prepare.indexOf('];', prepare.indexOf('const routes = [')));
  const entries = [...routesBlock.matchAll(/\['(\/[^']*)',\s*'([^']+)',\s*'([^']+)'/g)];
  assert.ok(entries.length >= 27, `expected 27 routes, got ${entries.length}`);
  for (const [, route, title, description] of entries) {
    assert.ok(title.length <= 60, `${route} title ${title.length} chars: ${title}`);
    assert.ok(description.length <= 160, `${route} description ${description.length} chars`);
  }
});

test('blog is linked from prerendered HTML and tools link to related guides', () => {
  const prepare = read('scripts/prepare-pages-seo.mjs');
  assert.match(prepare, /All free online tools guides/);
  assert.match(prepare, /relatedGuides/);
  assert.match(prepare, /'\/background-remover\/': \['\/blog\/how-to-remove-background-from-image-free\/'/);
});

test('favicon and manifest exist and are referenced', () => {
  for (const f of ['scripts/generate-favicon.mjs', 'public/manifest.webmanifest']) {
    assert.ok(existsSync(new URL('../' + f, import.meta.url)), f);
  }
  const html = read('index.source.html');
  assert.match(html, /rel="icon" href="\/favicon\.ico"/);
  assert.match(html, /rel="manifest" href="\/manifest\.webmanifest"/);
  const manifest = JSON.parse(read('public/manifest.webmanifest'));
  assert.equal(manifest.icons.length, 2);
});
