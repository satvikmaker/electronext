import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { z } from 'zod';
import { JsonFile } from '../../electron/core/json-file.ts';

const directory = mkdtempSync(path.join(os.tmpdir(), 'json-file-'));
after(() => rmSync(directory, { recursive: true, force: true }));

const schema = z.object({ count: z.int() });
const open = (name: string) => {
  const errors: unknown[] = [];
  const file = path.join(directory, name);
  return { file, errors, store: new JsonFile(file, schema, { count: 0 }, (error) => errors.push(error)) };
};

test('a missing file is not an error', () => {
  const { store, errors } = open('missing.json');
  assert.deepEqual(store.value, { count: 0 });
  assert.equal(errors.length, 0);
});

test('a value survives a restart and leaves no temporary file', () => {
  open('nested/kept.json').store.set({ count: 3 });
  assert.deepEqual(open('nested/kept.json').store.value, { count: 3 });
  assert.deepEqual(readdirSync(path.join(directory, 'nested')), ['kept.json']);
});

test('a damaged file is set aside, not deleted, and the app carries on', () => {
  const file = path.join(directory, 'damaged.json');
  for (const contents of ['{ "count": 1', '{ "count": "many" }', '']) {
    writeFileSync(file, contents);
    const { store, errors } = open('damaged.json');
    assert.deepEqual(store.value, { count: 0 });
    assert.equal(errors.length, 1);
    assert.equal(readFileSync(`${file}.corrupt`, 'utf8'), contents);
    assert.equal(existsSync(file), false);
  }
});
