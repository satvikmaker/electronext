import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { _electron, type Page } from '@playwright/test';
import { openDatabase } from '../../electron/core/database.ts';

/**
 * Take the website's pictures of the example app, from the app itself.
 * Run `npm run build` in the repository first, then `npm run screenshots` here.
 */

const root = path.resolve(import.meta.dirname, '../..');
const output = path.resolve(import.meta.dirname, '../src/assets/app');
mkdirSync(output, { recursive: true });

const hour = 3_600_000;
const notes = [
  {
    title: 'Release checklist',
    pinned: 1,
    age: 0.4,
    body: [
      'Before the tag',
      '– Run the app once from the packaged build, not from the dev server',
      '– Read the changelog as someone who has never seen the app',
      '– Check that the update from the previous version installs',
      '',
      'After the tag',
      '– Wait for the three installers to appear in the draft release',
      '– Open each one on a clean machine',
      '– Publish the draft, and watch the log for the first hour',
      '',
      'If something is wrong, publish a new version. A release that people have already installed cannot be taken back.',
    ].join('\n'),
  },
  { title: 'Interview with Marta', age: 3, body: 'She keeps two windows open all day and has never found the menu bar. Search is the only way she moves around.' },
  { title: 'Why the import runs in a worker', age: 7, body: 'Reading 4,000 files on the main thread stopped every window from responding for as long as it took.' },
  { title: 'Names we did not pick', age: 26, body: 'Inkwell, Marginalia, Slate, Foolscap. All taken, or impossible to say on the phone.' },
  { title: 'Lunch places near the office', age: 49, body: 'The noodle bar on the corner is better on Tuesdays. Ask for the table by the window.' },
  { title: 'Books to return', age: 98, body: 'The Design of Everyday Things. A Pattern Language, which weighs as much as a small dog.' },
  { title: 'Ideas for the quick capture window', age: 171, body: 'Close on Escape. Never ask for a folder. Remember what was typed if it closes by accident.' },
];

for (const theme of ['light', 'dark'] as const) {
  const profile = mkdtempSync(path.join(os.tmpdir(), 'screenshots-'));
  writeFileSync(path.join(profile, 'settings.json'), JSON.stringify({ theme }));
  const db = openDatabase(path.join(profile, 'notes.db'), path.join(root, 'electron/migrations'));
  const insert = db.prepare('INSERT INTO notes (title, body, pinned, created_at, updated_at) VALUES (?, ?, ?, ?, ?)');
  for (const { title, body, pinned = 0, age } of notes) {
    const time = Date.now() - age * hour;
    insert.run(title, body, pinned, time, time);
  }
  db.close();

  const app = await _electron.launch({
    cwd: root,
    args: ['.', `--user-data-dir=${profile}`, '--force-device-scale-factor=2'],
    colorScheme: null,
  });
  const page = await app.firstWindow();
  // Most Macs hide the scroll bar until someone scrolls.
  await page.addStyleTag({ content: '::-webkit-scrollbar { display: none }' }).catch(() => undefined);
  await page.getByRole('option', { name: /Release checklist/ }).click();
  await page.getByLabel('Start writing').waitFor();
  await save(page, `notes-${theme}`);

  await page.keyboard.press('ControlOrMeta+k');
  await page.keyboard.type('re');
  await page.waitForTimeout(400);
  await save(page, `palette-${theme}`);
  await page.keyboard.press('Escape');

  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('heading', { name: 'Settings' }).waitFor();
  await save(page, `settings-${theme}`);

  await app.close();
  rmSync(profile, { recursive: true, force: true });
}

async function save(page: Page, name: string): Promise<void> {
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(output, `${name}.png`), caret: 'hide' });
  console.log(name);
}
