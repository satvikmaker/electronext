import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { byteRange, mimeType, resolveFile } from '../../electron/core/static-files.ts';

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

test('a range is cut to the size of the file, and anything else sends all of it', () => {
  assert.deepEqual(byteRange('bytes=0-9', 100), { start: 0, end: 9 });
  assert.deepEqual(byteRange('bytes=90-', 100), { start: 90, end: 99 });
  assert.deepEqual(byteRange('bytes=90-500', 100), { start: 90, end: 99 });
  assert.deepEqual(byteRange('bytes=-10', 100), { start: 90, end: 99 });
  assert.deepEqual(byteRange('bytes=-500', 100), { start: 0, end: 99 });
  for (const header of [null, '', 'bytes=-', 'bytes=100-', 'bytes=9-0', 'bytes=0-1,5-6', 'lines=0-1']) {
    assert.equal(byteRange(header, 100), null, String(header));
  }
  assert.equal(byteRange('bytes=0-', 0), null);
});
