import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, beforeEach, test } from 'node:test';
import { Worker } from 'node:worker_threads';
import { openDatabase } from '../../electron/core/database.ts';
import { createNotesRepository } from '../../electron/features/notes/repository.ts';

const migrations = path.resolve('electron/migrations');
const directory = mkdtempSync(path.join(os.tmpdir(), 'notes-'));
after(() => rmSync(directory, { recursive: true, force: true }));

let notes: ReturnType<typeof createNotesRepository>;
beforeEach(() => {
  notes = createNotesRepository(openDatabase(':memory:', migrations));
});
const titles = (search = '') => notes.list(search).map((note) => note.title);

test('a note can be created, changed and removed', () => {
  const { id } = notes.create({ title: 'One' });
  assert.equal(notes.update({ id, body: 'Text' }).title, 'One', 'fields left out are kept');
  assert.equal(notes.get(id).body, 'Text');
  notes.remove(id);
  assert.throws(() => notes.get(id), { code: 'NOT_FOUND' });
  assert.throws(() => notes.remove(id), { code: 'NOT_FOUND' });
});

test('pinned notes come first, and pinning is not an edit', () => {
  const first = notes.create({ title: 'First' });
  notes.create({ title: 'Second' });
  const pinned = notes.update({ id: first.id, pinned: true });
  assert.equal(pinned.updatedAt, first.updatedAt);
  assert.deepEqual(titles(), ['First', 'Second']);
});

test('search matches prefixes, any word order and accents', () => {
  notes.create({ title: 'Café in Zürich', body: 'Great coffee near the station' });
  notes.create({ title: 'Shopping', body: 'Milk and eggs' });
  assert.deepEqual(titles('caf'), ['Café in Zürich']);
  assert.deepEqual(titles('station zurich'), ['Café in Zürich']);
  assert.deepEqual(titles('tea'), []);
});

test('the index follows edits and removals', () => {
  const { id } = notes.create({ title: 'Draft', body: 'alpha' });
  notes.update({ id, body: 'beta' });
  assert.deepEqual([titles('alpha'), titles('beta')], [[], ['Draft']]);
  notes.remove(id);
  assert.deepEqual(titles('beta'), []);
});

test('search text is never treated as query syntax', () => {
  notes.create({ title: 'C++ "quoted" NOT-a-query' });
  for (const text of ['"', "'", '*', 'NOT', 'a AND', 'title:', '(', '-quoted', '"; DROP TABLE notes; --', '\\']) {
    assert.doesNotThrow(() => notes.list(text), text);
  }
  assert.equal(titles('quoted').length, 1);
});

test('migrations run once and survive a restart', () => {
  const file = path.join(directory, 'restart.db');
  const first = openDatabase(file, migrations);
  createNotesRepository(first).create({ title: 'Kept' });
  first.close();

  const second = openDatabase(file, migrations);
  assert.equal(createNotesRepository(second).list('')[0]?.title, 'Kept');
  second.close();
});

test('a migration that fails changes nothing', () => {
  const broken = mkdtempSync(path.join(directory, 'migrations-'));
  writeFileSync(path.join(broken, '001_ok.sql'), 'CREATE TABLE a (id INTEGER);');
  writeFileSync(path.join(broken, '002_bad.sql'), 'CREATE TABLE b (id INTEGER); SELECT nonsense;');
  const file = path.join(directory, 'broken.db');
  assert.throws(() => openDatabase(file, broken), /nonsense/);

  writeFileSync(path.join(broken, '002_bad.sql'), 'CREATE TABLE b (id INTEGER);');
  const db = openDatabase(file, broken);
  assert.equal(db.pragma('user_version', { simple: true }), 2);
  db.close();
});

test('a gap in the migration numbers is reported', () => {
  const gap = mkdtempSync(path.join(directory, 'gap-'));
  writeFileSync(path.join(gap, '002_late.sql'), 'SELECT 1;');
  assert.throws(() => openDatabase(':memory:', gap), /should be number 1/);
});

function readNotes(...paths: string[]): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(path.resolve('electron/workers/read-notes.ts'), { workerData: { paths } });
    worker.on('message', ({ type, value }: { type: string; value: unknown }) => type === 'done' && resolve(value));
    worker.on('error', reject);
  });
}

test('an import names the files it left out', async () => {
  const folder = mkdtempSync(path.join(directory, 'import-'));
  const large = path.join(folder, 'large.md');
  writeFileSync(path.join(folder, 'small.md'), '# Small\n\nText');
  writeFileSync(large, 'x'.repeat(5_000_001));
  assert.deepEqual(await readNotes(folder), { notes: [{ title: 'Small', body: 'Text' }], tooLarge: [large] });
});

test('an import that cannot read a file fails with the reason', async () => {
  await assert.rejects(readNotes(path.join(directory, 'missing.md')), { code: 'ENOENT' });
});
