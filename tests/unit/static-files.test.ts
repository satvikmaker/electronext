import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { mimeType, resolveFile } from '../../electron/core/static-files.ts';

const root = path.resolve('/app/dist/renderer');
const inRoot = (...parts: string[]) => path.join(root, ...parts);

test('pages resolve to their index.html, with or without a trailing slash', () => {
  assert.equal(resolveFile(root, 'app://local/'), inRoot('index.html'));
  assert.equal(resolveFile(root, 'app://local/settings/'), inRoot('settings', 'index.html'));
  assert.equal(resolveFile(root, 'app://local/settings'), inRoot('settings', 'index.html'));
  assert.equal(resolveFile(root, 'app://local/settings/?tab=1#top'), inRoot('settings', 'index.html'));
});

test('assets resolve to themselves', () => {
  assert.equal(resolveFile(root, 'app://local/_next/static/a%20b.js'), inRoot('_next', 'static', 'a b.js'));
});

test('nothing outside the renderer can be reached', () => {
  for (const url of [
    'app://local/..%2f..%2f..%2fetc%2fpasswd',
    'app://local/_next/..%2f..%2f..%2fpackage.json',
    'app://local/%2e%2e%2f%2e%2e%2fpackage.json',
    'app://local/..%2frenderer-secrets%2fkey.txt',
    'app://local/index.html%00.png',
    'app://local/%E0%A4%A',
  ]) {
    assert.equal(resolveFile(root, url), null, url);
  }
});

test('backslashes are separators on Windows only', () => {
  const file = resolveFile(root, 'app://local/..%5c..%5csecret.txt');
  assert.ok(file === null || file.startsWith(root + path.sep));
});

test('MIME types ignore case and default to binary', () => {
  assert.equal(mimeType('a/B.WOFF2'), 'font/woff2');
  assert.equal(mimeType('a/unknown.xyz'), 'application/octet-stream');
});
