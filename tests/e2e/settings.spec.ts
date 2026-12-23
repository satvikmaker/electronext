import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { appConfig } from '../../app.config';
import { expect, firstPage, test } from './app';

test('the theme changes every window and the native parts of the app', async ({ app, page }) => {
  await page.getByRole('link', { name: 'Settings' }).click();
  for (const theme of ['Dark', 'Light'] as const) {
    await page.getByRole('radio', { name: theme }).click();
    await expect(page.getByRole('radio', { name: theme })).toBeChecked();
    expect(await app.evaluate(({ nativeTheme }) => nativeTheme.shouldUseDarkColors)).toBe(theme === 'Dark');
    expect(await page.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches)).toBe(theme === 'Dark');
  }
});

test('the saved language and theme are there from the first frame', async ({ launch, profile }) => {
  await writeFile(path.join(profile, 'settings.json'), JSON.stringify({ locale: 'es', theme: 'dark' }));
  const app = await launch();
  const page = await firstPage(app);
  await expect(page.getByRole('link', { name: 'Ajustes' })).toBeVisible();
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(17, 18, 20)');
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('es');
});

test('a damaged settings file is set aside and the app starts', async ({ launch, profile }) => {
  await writeFile(path.join(profile, 'settings.json'), '{ "locale": "es"');
  const app = await launch();
  await expect((await firstPage(app)).getByRole('link', { name: 'Settings' })).toBeVisible();
  expect(await readFile(path.join(profile, 'settings.json.corrupt'), 'utf8')).toBe('{ "locale": "es"');
});

test('one invalid setting does not reset the others', async ({ launch, profile }) => {
  await writeFile(path.join(profile, 'settings.json'), JSON.stringify({ locale: 'es', theme: 'purple' }));
  const app = await launch();
  await expect((await firstPage(app)).getByRole('link', { name: 'Ajustes' })).toBeVisible();
});

test('the theme can be chosen with the arrow keys', async ({ page }) => {
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('radio', { name: 'System' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Light' })).toBeChecked();
});

test('menus follow the language, also while the app runs', async ({ app, page }) => {
  const menu = () =>
    app.evaluate(({ Menu }) => {
      const items = Menu.getApplicationMenu()?.items ?? [];
      return [items, ...items.map(({ submenu }) => submenu?.items ?? [])].flat().map(({ label }) => label).filter(Boolean);
    });
  const english = await menu();
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('combobox', { name: 'Language' }).selectOption('es');
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible();
  const spanish = await menu();
  expect(spanish).toContain('Archivo');
  // Only the name of the app is the same in both.
  expect(spanish.filter((label) => english.includes(label))).toEqual(process.platform === 'darwin' ? [appConfig.name] : []);
});

test('a window that waits for its translation stays hidden, also when it was maximized', async ({ launch, profile }) => {
  await writeFile(path.join(profile, 'settings.json'), JSON.stringify({ locale: 'es' }));
  await writeFile(path.join(profile, 'windows.json'), JSON.stringify({ main: { x: 60, y: 60, width: 900, height: 600, maximized: true } }));
  const app = await launch();
  await firstPage(app);
  // The first window is there before a test can listen to it, so close it and open it again.
  const whenShown = await app.evaluate(async ({ app: electron, BrowserWindow }) => {
    const [main] = BrowserWindow.getAllWindows();
    // Without any window the app would quit.
    const other = new BrowserWindow({ show: false });
    await new Promise<void>((resolve) => {
      main?.once('closed', resolve);
      main?.close();
    });
    return new Promise<{ isLoaded: boolean; language: unknown }>((resolve) => {
      electron.once('browser-window-created', (_event, window) => {
        let isLoaded = false;
        window.webContents.once('dom-ready', () => (isLoaded = true));
        window.once('show', () => {
          const wasLoaded = isLoaded;
          void window.webContents.mainFrame.executeJavaScript('document.documentElement.lang').then((language: unknown) => {
            other.destroy();
            resolve({ isLoaded: wasLoaded, language });
          });
        });
      });
      electron.emit('second-instance', {}, [], '');
    });
  });
  expect(whenShown).toEqual({ isLoaded: true, language: 'es' });
});

test('shortcuts work with Caps Lock and on keyboards without Latin letters', async ({ page }) => {
  const press = (init: { key: string; code: string; altKey?: boolean }) =>
    page.evaluate((options) => {
      const command = window.bridge?.platform === 'darwin' ? { metaKey: true } : { ctrlKey: true };
      document.body.dispatchEvent(new KeyboardEvent('keydown', { ...command, ...options, bubbles: true }));
    }, init);
  const palette = page.getByRole('combobox');
  await press({ key: 'K', code: 'KeyK' });
  await expect(palette).toBeVisible();
  await press({ key: 'л', code: 'KeyK' });
  await expect(palette).toBeHidden();
  // AltGr+K types a letter on some keyboards.
  await press({ key: 'ĸ', code: 'KeyK', altKey: true });
  await press({ key: 't', code: 'KeyK' });
  await expect(palette).toBeHidden();
});

test('media can be played from any position', async ({ page }) => {
  const [status, length, range] = await page.evaluate(async () => {
    const script = document.querySelector<HTMLScriptElement>('script[src]')?.src ?? '';
    const response = await fetch(script, { headers: { range: 'bytes=5-14' } });
    return [response.status, (await response.arrayBuffer()).byteLength, response.headers.get('content-range')];
  });
  expect([status, length]).toEqual([206, 10]);
  expect(range).toMatch(/^bytes 5-14\//);
  expect(await page.evaluate(() => fetch('/index.html/nothing.js').then(({ status: code }) => code))).toBe(404);
});

test('a secret is stored encrypted, and can be removed', async ({ app, page, profile }) => {
  // Not the real keychain: that would ask the person at this computer for permission.
  await app.evaluate(({ safeStorage }) => {
    safeStorage.isAsyncEncryptionAvailable = () => Promise.resolve(true);
    safeStorage.encryptStringAsync = (text) => Promise.resolve(Buffer.from(`locked ${text}`));
  });
  const call = (name: string, input: unknown) =>
    page.evaluate((args) => window.bridge?.invoke(args.name, args.input), { name, input });
  const stored = async (): Promise<unknown> => JSON.parse(await readFile(path.join(profile, 'secrets.json'), 'utf8'));

  expect(await call('secrets.set', { key: 'api-token', value: 'abc' })).toMatchObject({ ok: true });
  expect(await call('secrets.has', 'api-token')).toEqual({ ok: true, data: true });
  await expect.poll(stored).toEqual({ 'api-token': Buffer.from('locked abc').toString('base64') });

  expect(await call('secrets.remove', 'api-token')).toMatchObject({ ok: true });
  expect(await call('secrets.has', 'api-token')).toEqual({ ok: true, data: false });
  await expect.poll(stored).toEqual({});
});
