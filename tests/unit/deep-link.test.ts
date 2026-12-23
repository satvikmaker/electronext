import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseDeepLink } from '../../electron/core/parse-deep-link.ts';

test('links open a page', () => {
  assert.deepEqual(parseDeepLink('electronext://'), { type: 'navigate', to: '/' });
  assert.deepEqual(parseDeepLink('electronext://settings'), { type: 'navigate', to: '/settings' });
  assert.deepEqual(parseDeepLink('electronext:///settings/'), { type: 'navigate', to: '/settings' });
});

// #region example
test('links open and create notes', () => {
  assert.deepEqual(parseDeepLink('electronext://notes/12'), { type: 'open-note', id: 12 });
  assert.deepEqual(parseDeepLink('electronext://new'), { type: 'new-note' });
});
// #endregion

test('anything else is ignored', () => {
  for (const url of ['electronext://notes/', 'electronext://notes/-1', 'electronext://notes/1.5', 'electronext://notes/x', 'electronext://unknown', 'not a url']) {
    assert.equal(parseDeepLink(url), null, url);
  }
});
