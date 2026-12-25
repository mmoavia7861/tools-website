import assert from 'node:assert/strict';
import test from 'node:test';
import { parseRecentTools, pushRecentTool, RECENT_TOOLS_MAX } from './recentTools';

test('recent tools parse only stored paths', () => {
  assert.deepEqual(parseRecentTools(null), []);
  assert.deepEqual(parseRecentTools('not json'), []);
  assert.deepEqual(parseRecentTools('["/merge-pdf", 3, "x", "/qr-code-generator"]'), [
    '/merge-pdf',
    '/qr-code-generator'
  ]);
});

test('recent tools move the latest first, dedupe and cap', () => {
  let list: string[] = [];
  for (const path of ['/a', '/b', '/c', '/a/', '/d', '/e', '/f', '/g']) {
    list = pushRecentTool(list, path);
  }
  assert.equal(list.length, RECENT_TOOLS_MAX);
  assert.equal(list[0], '/g');
  assert.equal(list.filter(item => item === '/a').length, 1);
  assert.deepEqual(pushRecentTool(list, '/'), list);
});
