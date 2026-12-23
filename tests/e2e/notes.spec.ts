import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { ElectronApplication, Page } from '@playwright/test';
import { appConfig } from '../../app.config';
import { expect, firstPage, test } from './app';

const list = (page: Page) => page.getByRole('listbox', { name: 'Notes' });

async function write(page: Page, title: string, body: string) {
  await page.getByRole('button', { name: 'New note' }).click();
  await page.getByLabel('Title').fill(title);
  await page.getByLabel('Start writing').fill(body);
  await expect(page.getByRole('status')).toHaveText('Saved');
}

/** Pick an item of the next native menu, which Playwright cannot click. */
function chooseFromNextMenu(app: ElectronApplication, label: string) {
  return app.evaluate(({ Menu }, wanted) => {
    Menu.prototype.popup = function (options) {
      this.items.find((item) => item.label === wanted)?.click();
      options?.callback?.();
    };
  }, label);
}

test('a note is saved and is still there after a restart', async ({ launch }) => {
  let app = await launch();
  await write(await firstPage(app), 'Persistent', 'Still here');
  await app.close();

  app = await launch();
  const page = await firstPage(app);
  await list(page).getByText('Persistent').click();
  await expect(page.getByLabel('Start writing')).toHaveValue('Still here');
});

test('the last keystrokes are saved when the window closes at once', async ({ launch }) => {
  let app = await launch();
  let page = await firstPage(app);
  await page.getByRole('button', { name: 'New note' }).click();
  await page.getByLabel('Title').fill('Closed in a hurry');
  await app.close();

  app = await launch();
  page = await firstPage(app);
  await expect(list(page).getByText('Closed in a hurry')).toBeVisible();
});

test('search narrows the list', async ({ page }) => {
  await write(page, 'Bread', 'Flour, water, salt');
  await write(page, 'Bicycle', 'Tyres and chain');
  await page.getByPlaceholder('Search').fill('wat');
  // With an array it waits until the list has exactly these. Without, two notes are an error at once.
  await expect(list(page).getByRole('option')).toHaveText([/Bread/]);
  await page.getByPlaceholder('Search').fill('nothing like this');
  await expect(page.getByText('No notes match')).toBeVisible();
});

test('the context menu pins and deletes', async ({ app, page }) => {
  await write(page, 'Older', '');
  await write(page, 'Newer', '');
  await chooseFromNextMenu(app, 'Pin');
  await list(page).getByText('Older').click({ button: 'right' });
  await expect(list(page).getByRole('option').first()).toContainText('Older');

  page.once('dialog', (dialog) => void dialog.accept());
  await chooseFromNextMenu(app, 'Delete');
  await list(page).getByText('Older').click({ button: 'right' });
  await expect(list(page).getByRole('option')).toHaveCount(1);
});

test('a folder of Markdown is imported by a worker', async ({ app, page, profile }) => {
  const folder = path.join(profile, 'import');
  await mkdir(path.join(folder, 'nested'), { recursive: true });
  await writeFile(path.join(folder, 'one.md'), '# From the heading\n\nBody one');
  await writeFile(path.join(folder, 'nested', 'two.txt'), 'No heading');
  await writeFile(path.join(folder, 'long.md'), `# ${'Very long '.repeat(40)}\n\nBody`);
  await writeFile(path.join(folder, 'skipped.png'), 'not a note');

  await app.evaluate(({ dialog }, chosen) => {
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [chosen] });
  }, folder);
  await page.getByRole('button', { name: 'Import' }).click();

  await expect(page.getByText('Notes imported: 3')).toBeVisible();
  await expect(list(page).getByText('From the heading')).toBeVisible();
  await expect(list(page).getByText('two', { exact: true })).toBeVisible();

  // A heading too long for a title stays in the body, and the note can still be edited.
  await list(page).getByText('long', { exact: true }).click();
  await page.getByLabel('Start writing').press('End');
  await page.keyboard.type('!');
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
});

test('quick capture saves to the main window', async ({ app, page }) => {
  const opened = app.waitForEvent('window');
  await page.evaluate(() => window.bridge?.invoke('notes.openQuickCapture', undefined));
  const quick = await opened;
  await quick.getByRole('textbox').fill('Call the bank\nBefore five');
  await quick.getByRole('button', { name: 'Save' }).click();
  await expect.poll(() => quick.isClosed()).toBe(true);
  await expect(list(page).getByText('Call the bank')).toBeVisible();
});

test('a deep link opens its note, also from another page', async ({ app, page }) => {
  await write(page, 'Linked', 'Found by its link');
  await page.getByRole('link', { name: 'Settings' }).click();
  await app.evaluate(({ app: electronApp }, link) => {
    electronApp.emit('second-instance', {}, ['app', link]);
  }, `${appConfig.protocol}://notes/1`);
  await expect(page.getByLabel('Start writing')).toHaveValue('Found by its link');
});

test('a link that starts the app is followed once the window is ready', async ({ launch }) => {
  let app = await launch();
  await write(await firstPage(app), 'Cold start', 'Opened from outside');
  await app.close();

  app = await launch(`${appConfig.protocol}://notes/1`);
  await expect((await firstPage(app)).getByLabel('Start writing')).toHaveValue('Opened from outside');
});

test('the palette finds notes and runs commands from the keyboard', async ({ page }) => {
  await write(page, 'Quarterly plan', '');
  await page.keyboard.press('ControlOrMeta+k');
  await page.keyboard.type('quarterly');
  await expect(page.getByRole('option', { name: 'Quarterly plan' }).last()).toBeVisible();
  await page.keyboard.press('Escape');

  await page.keyboard.press('ControlOrMeta+k');
  await page.keyboard.type('open settings');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
});
