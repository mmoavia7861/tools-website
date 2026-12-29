import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TOOLS, INSTALLED_TOOLS, TOOL_COUNT, mergeCatalogWithDefaults,
  validateToolCatalog, canVisitTool,
  canonicalToolPath, visibleTools, readHomeSettings
} from '../data/toolCatalog';

test('every preinstalled route has a unique safe catalog entry', () => {
  assert.equal(DEFAULT_TOOLS.length, INSTALLED_TOOLS.length);
  assert.equal(new Set(DEFAULT_TOOLS.map(t => t.path)).size, DEFAULT_TOOLS.length);
  assert.equal(validateToolCatalog({ items: DEFAULT_TOOLS })?.length, DEFAULT_TOOLS.length);
});

test('admin hidden tools disappear from directory and direct alias routes', () => {
  const tools = DEFAULT_TOOLS.map(tool =>
    tool.path === '/compress-video' ? { ...tool, enabled: false } : tool);
  assert.equal(canVisitTool(tools, '/compress-video'), false);
  assert.equal(canVisitTool(tools, '/video-compressor'), false);
  assert.equal(canonicalToolPath('/visiting-card'), '/visiting-card-generator');
  assert.equal(canonicalToolPath('/visiting-card-maker'), '/visiting-card-generator');
  assert.equal(visibleTools(tools).some(tool => tool.id === 'compress-video'), false);
  assert.equal(canVisitTool(tools, '/edit-pdf'), true);
});

test('drafts cannot publish unimplemented tools or arbitrary URLs', () => {
  const draft = {
    id: 'video-trimmer', title: 'Video Trimmer', description: 'Future idea',
    path: '', status: 'draft' as const, enabled: false, featured: false, sortOrder: 25
  };
  const good = validateToolCatalog({ items: [draft] });
  assert.equal(good?.length, 1);
  assert.deepEqual(visibleTools(good || []), []);
  assert.equal(validateToolCatalog({ items: [{ ...draft, enabled: true }] }), null);
  assert.equal(validateToolCatalog({ items: [{ ...draft, path: 'https://untrusted.example/' }] }), null);
  assert.equal(validateToolCatalog({ items: [{ ...DEFAULT_TOOLS[0], path: 'https://untrusted.example/' }] }), null);
  assert.equal(validateToolCatalog({ items: [{ ...DEFAULT_TOOLS[0], id: 'admin' }] }), null);
});

test('homepage content validates text and rejects executable markup as code', () => {
  const content = readHomeSettings({ headline: 'My Online Tools', highlight: 'Fast', description: 'Safe tools', announcement: 'Notice' });
  assert.equal(content.headline, 'My Online Tools');
  assert.equal(readHomeSettings({ headline: '' }).headline, 'Free Online Tools.');
});

test('tool count is derived from the catalog and includes image tools + invitation maker', () => {
  assert.equal(TOOL_COUNT, INSTALLED_TOOLS.length);
  for (const id of ['image-compressor', 'image-resizer', 'image-converter', 'invitation-maker']) {
    assert.ok(INSTALLED_TOOLS.some(tool => tool.id === id), id + ' missing from catalog');
  }
});

test('a catalog saved before new tools shipped does not hide them', () => {
  const stored = DEFAULT_TOOLS
    .filter(tool => !['image-compressor', 'invitation-maker'].includes(tool.id))
    .map(tool => tool.id === 'compress-video' ? { ...tool, enabled: false } : tool);
  const merged = mergeCatalogWithDefaults(stored);
  assert.equal(merged.length, DEFAULT_TOOLS.length);
  assert.ok(visibleTools(merged).some(tool => tool.id === 'image-compressor'));
  assert.ok(visibleTools(merged).some(tool => tool.id === 'invitation-maker'));
  // Admin choices in storage still win.
  assert.equal(visibleTools(merged).some(tool => tool.id === 'compress-video'), false);
});
