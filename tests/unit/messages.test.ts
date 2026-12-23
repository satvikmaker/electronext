import assert from 'node:assert/strict';
import { test } from 'node:test';
import { en, type MessageKey } from '../../shared/messages/en.ts';
import { translate } from '../../shared/messages/index.ts';
import { locales } from '../../shared/settings.ts';

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).toSorted();

test('every translation has the placeholders of the original', () => {
  for (const [key, text] of Object.entries(en)) {
    for (const locale of locales) {
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Object.entries forgets the names of the keys.
      assert.deepEqual(placeholders(translate(locale, key as MessageKey)), placeholders(text), `${key} in ${locale}`);
    }
  }
});

test('values are put in as they are', () => {
  assert.equal(translate('en', 'command.theme', { theme: '$& {theme}' }), 'Theme: $& {theme}');
  assert.equal(translate('es', 'menu.quit', { name: 'Notas' }), 'Salir de Notas');
});
