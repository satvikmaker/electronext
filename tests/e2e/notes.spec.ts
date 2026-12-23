import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { ElectronApplication, Page } from '@playwright/test';
import { appConfig } from '../../app.config';
import { expect, firstPage, test, untilReady } from './app';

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

/** Press the first button of the next message box, which Playwright cannot click either. */
function agreeToNextQuestion(app: ElectronApplication) {
  return app.evaluate(({ dialog }) => {
    dialog.showMessageBox = () => Promise.resolve({ response: 0, checkboxChecked: false });
  });
}

/** Press a key the way an input method does while it composes a word. */
function pressWhileComposing(page: Page, key: string) {
  return page.evaluate((name) => {
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: name, isComposing: true, bubbles: true, cancelable: true }));
  }, key);
}

async function openQuickCapture(app: ElectronApplication, page: Page) {
  const opened = app.waitForEvent('window');
  await page.evaluate(() => window.bridge?.invoke('notes.openQuickCapture', undefined));
  const quick = await opened;
  await untilReady(quick);
  return quick;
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

  await agreeToNextQuestion(app);
  await chooseFromNextMenu(app, 'Delete');
  await list(page).getByText('Older').click({ button: 'right' });
  await expect(list(page).getByRole('option')).toHaveCount(1);
});

test('the context menu is about the note that was clicked, not the selected one', async ({ app, page }) => {
  await write(page, 'Clicked', '');
  await write(page, 'Selected', '');
  await agreeToNextQuestion(app);
  await chooseFromNextMenu(app, 'Delete');
  // On macOS, Control and a click is a right click with the left button.
  await list(page).getByText('Clicked').click(process.platform === 'darwin' ? { modifiers: ['Control'] } : { button: 'right' });
  await expect(list(page).getByRole('option')).toHaveText([/Selected/]);

  await write(page, 'Other', '');
  await list(page).getByText('Selected').click();
  await list(page).press('ContextMenu');
  await expect(list(page).getByRole('option')).toHaveText([/Other/]);
});

test('the list works from the keyboard', async ({ app, page }) => {
  await write(page, 'Third', 'Body');
  // An empty note, which must not take the cursor from the list.
  await page.getByRole('button', { name: 'New note' }).click();
  await expect(page.getByLabel('Title')).toBeFocused();
  await write(page, 'First', '');

  await list(page).focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(list(page).getByRole('option', { selected: true })).toHaveText(/Third/);
  await expect(page.getByLabel('Title')).toHaveValue('Third');
  const selected = await list(page).getByRole('option', { selected: true }).getAttribute('id');
  await expect(list(page)).toHaveAttribute('aria-activedescendant', selected ?? '');

  // Enter opens the note, and does not also write a new line in it.
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Start writing')).toBeFocused();
  await expect(page.getByLabel('Start writing')).toHaveValue('Body');

  await list(page).focus();
  await agreeToNextQuestion(app);
  await page.keyboard.press('Delete');
  await expect(list(page).getByRole('option')).toHaveCount(2);
  await expect(list(page).getByRole('option', { selected: true })).toHaveCount(1);
});

test('buttons beside the list react to Enter themselves', async ({ page }) => {
  await write(page, 'One', 'Body');
  await page.getByRole('button', { name: 'New note' }).focus();
  await page.keyboard.press('Enter');
  await expect(list(page).getByRole('option')).toHaveCount(2);
  await expect(page.getByLabel('Title')).toBeFocused();
});

test('keys that belong to an input method do nothing else', async ({ app, page }) => {
  await write(page, 'One', 'Body');
  await page.getByPlaceholder('Search').focus();
  await pressWhileComposing(page, 'Enter');
  await expect(page.getByPlaceholder('Search')).toBeFocused();

  await page.keyboard.press('ControlOrMeta+k');
  await page.keyboard.type('open settings');
  await pressWhileComposing(page, 'Enter');
  await expect(page.getByRole('combobox')).toBeVisible();

  const quick = await openQuickCapture(app, page);
  await quick.getByRole('textbox').fill('にほん');
  await pressWhileComposing(quick, 'Escape');
  await expect(quick.getByRole('textbox')).toHaveValue('にほん');
});

test('text can be dragged into the editor, and files are for the importer', async ({ page }) => {
  await write(page, 'One', '');
  const isTaken = (type: 'text' | 'file') =>
    page.getByLabel('Start writing').evaluate((element, kind) => {
      const dataTransfer = new DataTransfer();
      if (kind === 'file') dataTransfer.items.add(new File(['x'], 'x.md'));
      else dataTransfer.setData('text/plain', 'x');
      return !element.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer }));
    }, type);
  expect(await isTaken('text')).toBe(false);
  expect(await isTaken('file')).toBe(true);
});

test('a note is exported to a file', async ({ app, page, profile }) => {
  await write(page, 'Out: now', 'Text');
  const file = path.join(profile, 'exported.md');
  await app.evaluate(({ dialog }, filePath) => {
    const save = (_window: unknown, options: { defaultPath?: string }) =>
      Promise.resolve({ canceled: options.defaultPath !== 'Out- now.md', filePath });
    Object.assign(dialog, { showSaveDialog: save });
  }, file);
  await chooseFromNextMenu(app, 'Export…');
  await list(page).getByText('Out: now').click({ button: 'right' });
  await expect.poll(() => readFile(file, 'utf8').catch(() => '')).toBe('# Out: now\n\nText');
});

test('a folder of Markdown is imported by a worker', async ({ app, page, profile }) => {
  const folder = path.join(profile, 'import');
  await mkdir(path.join(folder, 'nested'), { recursive: true });
  await writeFile(path.join(folder, 'one.md'), '# From the heading\n\nBody one');
  await writeFile(path.join(folder, 'nested', 'two.txt'), 'No heading');
  await writeFile(path.join(folder, 'long.md'), `# ${'Very long '.repeat(40)}\n\nBody`);
  await writeFile(path.join(folder, 'other.png'), 'not a note');
  await writeFile(path.join(folder, 'large.md'), 'x'.repeat(5_000_001));

  await app.evaluate(({ dialog }, chosen) => {
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [chosen] });
  }, folder);
  await page.getByRole('button', { name: 'Import' }).click();

  await expect(page.getByText('Notes imported: 3')).toBeVisible();
  await expect(page.getByText('Files left out: 1')).toBeVisible();
  await expect(list(page).getByText('From the heading')).toBeVisible();
  await expect(list(page).getByText('two', { exact: true })).toBeVisible();

  // A heading too long for a title stays in the body, and the note can still be edited.
  await list(page).getByText('long', { exact: true }).click();
  await page.getByLabel('Start writing').press('End');
  await page.keyboard.type('!');
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
});

test('quick capture saves to the main window', async ({ app, page }) => {
  const quick = await openQuickCapture(app, page);
  await quick.getByRole('textbox').fill('Call the bank\nBefore five');
  await quick.getByRole('button', { name: 'Save' }).click();
  await expect.poll(() => quick.isClosed()).toBe(true);
  await expect(list(page).getByText('Call the bank')).toBeVisible();
});

test('quick capture keeps what was not saved, and saves it once', async ({ app, page }) => {
  let quick = await openQuickCapture(app, page);
  await quick.getByRole('textbox').fill(`${'long '.repeat(100)}end`);
  await quick.keyboard.press('Escape').catch(() => {});
  await expect.poll(() => quick.isClosed()).toBe(true);

  quick = await openQuickCapture(app, page);
  await expect(quick.getByRole('textbox')).toHaveValue(/long end$/);
  // What happens when the keys are held down.
  await quick.getByRole('textbox').evaluate((element) => {
    for (let press = 0; press < 3; press++) {
      element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
    }
  });
  await expect(list(page).getByRole('option')).toHaveCount(1);
  await list(page).getByRole('option').click();
  // Too long for a title, so all of it is in the body.
  await expect(page.getByLabel('Start writing')).toHaveValue(/long end$/);

  quick = await openQuickCapture(app, page);
  await expect(quick.getByRole('textbox')).toHaveValue('');
});

test('a file given to a second start is found from the folder of that start', async ({ app, page, profile }) => {
  await writeFile(path.join(profile, 'relative.md'), '# From another folder\n\nText');
  await app.evaluate(({ app: electronApp }, folder) => {
    electronApp.emit('second-instance', {}, ['app', 'relative.md'], folder);
  }, profile);
  await expect(page.getByLabel('Start writing')).toHaveValue('Text');
});

test('commands that come while the page loads again are not lost', async ({ app, page }) => {
  await write(page, 'Linked', 'Found after a reload');
  await list(page).focus();
  await app.evaluate(({ app: electronApp, BrowserWindow }, link) => {
    BrowserWindow.getAllWindows()[0]?.webContents.once('did-navigate', () => {
      electronApp.emit('second-instance', {}, ['app', 'app://ignored', link], '/');
    });
    BrowserWindow.getAllWindows()[0]?.webContents.reload();
  }, `${appConfig.protocol}://notes/1`);
  await expect(page.getByLabel('Start writing')).toHaveValue('Found after a reload');
});

test('a deep link opens its note, also from another page', async ({ app, page }) => {
  await write(page, 'Linked', 'Found by its link');
  await page.getByRole('link', { name: 'Settings' }).click();
  await app.evaluate(({ app: electronApp }, link) => {
    electronApp.emit('second-instance', {}, ['app', link], '/');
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
  await write(page, 'Quarterly plan', 'Goals');
  await write(page, 'Something else', '');
  await page.keyboard.press('ControlOrMeta+k');
  await page.keyboard.type('quarterly');
  await expect(page.getByRole('option', { name: 'Quarterly plan' }).last()).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Title')).toHaveValue('Quarterly plan');
  await expect(page.getByLabel('Start writing')).toBeFocused();

  await page.keyboard.press('ControlOrMeta+k');
  await page.keyboard.type('open settings');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
});
