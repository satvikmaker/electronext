import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, beforeEach, test } from 'node:test';
import { Worker } from 'node:worker_threads';
import { openDatabase } from '../../electron/core/database.ts';
import { toFile, toFileName } from '../../electron/features/notes/files.ts';
import { createNotesRepository } from '../../electron/features/notes/repository.ts';
import { maxListed, maxTitleLength, splitTitle } from '../../shared/notes.ts';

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

test('search finds words in scripts that have no spaces, and accents in two parts', () => {
  notes.create({ title: 'Banco', body: '今日は銀行に電話する' });
  notes.create({ title: 'Tokyo 旅行', body: 'ไปเที่ยวญี่ปุ่น' });
  notes.create({ title: 'हिंदी नोट' });
  notes.create({ title: 'résumé' });
  assert.deepEqual(titles('銀行'), ['Banco']);
  assert.deepEqual(titles('tokyo 旅'), ['Tokyo 旅行']);
  assert.deepEqual(titles('ญี่ปุ่น'), ['Tokyo 旅行']);
  assert.deepEqual(titles('ไปเที่ยว 銀行'), []);
  assert.deepEqual(titles('हिंदी'), ['हिंदी नोट']);
  assert.deepEqual(titles('résumé'.normalize('NFD')), ['résumé']);
  assert.match(notes.list('電話')[0]?.excerpt ?? '', /電話/);
});

test('the list has a limit, and search finds what is beyond it', () => {
  notes.createMany(Array.from({ length: maxListed + 5 }, (_, index) => ({ title: `Number ${index}` })));
  assert.equal(notes.list('').length, maxListed);
  assert.deepEqual(titles(`${maxListed + 4}`), [`Number ${maxListed + 4}`]);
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

test('data from a newer version of the app is left alone', () => {
  const file = path.join(directory, 'newer.db');
  const db = openDatabase(file, migrations);
  db.pragma('user_version = 99');
  db.close();
  assert.throws(() => openDatabase(file, migrations), /newer version/);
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

test('an import carries on without the files it cannot read, and names them', async () => {
  const folder = mkdtempSync(path.join(directory, 'import-'));
  const large = path.join(folder, 'large.md');
  const missing = path.join(directory, 'missing.md');
  writeFileSync(path.join(folder, 'small.md'), '# Small\n\nText');
  writeFileSync(large, 'x'.repeat(5_000_001));
  assert.deepEqual(await readNotes(folder, missing), {
    notes: [{ title: 'Small', body: 'Text' }],
    skipped: [
      { file: missing, reason: `ENOENT: no such file or directory, stat '${missing}'` },
      { file: large, reason: 'too large' },
    ],
  });
});

test('an import leaves out hidden folders, and reads each file once', async () => {
  const folder = mkdtempSync(path.join(directory, 'vault-'));
  mkdirSync(path.join(folder, '.trash'));
  mkdirSync(path.join(folder, 'nested'));
  writeFileSync(path.join(folder, '.trash', 'deleted.md'), 'Gone');
  // Some editors on Windows start a file with a byte order mark.
  writeFileSync(path.join(folder, 'nested', 'kept.md'), '\uFEFFNo heading');
  assert.deepEqual(await readNotes(folder, path.join(folder, 'nested')), {
    notes: [{ title: 'kept', body: 'No heading' }],
    skipped: [],
  });
});

test('a note that is exported and imported again keeps its text', async () => {
  const folder = mkdtempSync(path.join(directory, 'export-'));
  for (const note of [{ title: 'Titled', body: 'Text\n\n# More' }, { title: '', body: 'Only text' }]) {
    const file = path.join(folder, 'file.md');
    writeFileSync(file, toFile(note));
    assert.deepEqual(await readNotes(file), { notes: [{ ...note, title: note.title || 'file' }], skipped: [] });
  }
});

test('titles become file names that every system accepts', () => {
  assert.equal(toFileName('a/b: "c"?'), 'a-b- -c--');
  assert.equal(toFileName('two\nlines'), 'two-lines');
  assert.equal(toFileName('..'), '');
  assert.equal(toFileName('Version 2. '), 'Version 2');
  assert.equal(toFileName('x'.repeat(300)).length, 100);
});

test('the first line of a text is its title, unless it is too long for one', () => {
  assert.deepEqual(splitTitle('  Call the bank \n\nBefore five\n'), { title: 'Call the bank', body: 'Before five' });
  assert.deepEqual(splitTitle('One line'), { title: 'One line', body: '' });
  const long = 'word '.repeat(maxTitleLength);
  assert.deepEqual(splitTitle(`${long}\nEnd`), { title: '', body: `${long}\nEnd` });
});
