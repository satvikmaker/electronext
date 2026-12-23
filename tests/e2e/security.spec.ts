// #region example
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
// #endregion
import { expect, test } from './app';

test('the page has no Node.js, no Electron and a sandbox', async ({ app, page }) => {
  expect(await page.evaluate(() => [typeof require, typeof process, typeof module])).toEqual(['undefined', 'undefined', 'undefined']);
  // Electron reports this on macOS and Windows only.
  if (process.platform === 'linux') return;
  const renderers = await app.evaluate(({ app: electronApp }) => electronApp.getAppMetrics().filter(({ type }) => type === 'Tab'));
  expect(renderers.map(({ sandboxed }) => sandboxed)).toEqual([true]);
});

test('files outside the app cannot be read through app://', async ({ page }) => {
  const statuses = await page.evaluate(() =>
    Promise.all(
      ['..%2f..%2fpackage.json', `${'..%2f'.repeat(16)}etc%2fhosts`, '..%5c..%5cpackage.json'].map(
        async (path) => (await fetch(`app://local/${path}`)).status,
      ),
    ),
  );
  for (const status of statuses) expect([400, 404]).toContain(status);
});

test('scripts and styles that were not part of the page do not run', async ({ page }) => {
  const ran = await page.evaluate(() => {
    const script = document.createElement('script');
    script.textContent = 'window.injected = true';
    document.head.append(script);
    return 'injected' in window;
  });
  expect(ran).toBe(false);
  const policy = await page.evaluate(async () => (await fetch(location.href)).headers.get('content-security-policy'));
  expect(policy).not.toContain('unsafe');
});

test('no page violates the content security policy', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  page.on('pageerror', (error) => problems.push(error.message));
  for (const path of ['/', '/settings/', '/missing/']) {
    await page.goto(`app://local${path}`);
    await page.waitForTimeout(200);
  }
  // The missing page is the only thing allowed to complain.
  expect(problems.filter((problem) => !problem.includes('404'))).toEqual([]);
});

test('permissions are denied unless they are on the list', async ({ page }) => {
  const state = (name: PermissionName) =>
    page.evaluate(async (permission) => (await navigator.permissions.query({ name: permission })).state, name);
  expect(await state('camera')).toBe('denied');
  expect(await state('microphone')).toBe('denied');
  expect(await state('geolocation')).toBe('denied');
  expect(await state('notifications')).toBe('granted');
});

test('the window cannot leave the app, and links open outside', async ({ app, page }) => {
  await app.evaluate(({ shell }) => {
    const opened: string[] = [];
    Object.assign(globalThis, { opened });
    shell.openExternal = (url) => {
      opened.push(url);
      return Promise.resolve();
    };
  });
  await page.evaluate(() => {
    window.open('https://example.com/new-window');
    window.open('file:///etc/hosts');
    location.href = 'https://example.com/navigate';
  });
  await expect
    .poll(() => app.evaluate(() => Reflect.get(globalThis, 'opened')))
    .toEqual(['https://example.com/new-window', 'https://example.com/navigate']);
  expect(page.url()).toBe('app://local/');
  expect(app.windows()).toHaveLength(1);
});

test('IPC rejects unknown calls and invalid input', async ({ page }) => {
  const call = (path: string, input?: unknown) =>
    page.evaluate(([name, value]) => window.bridge?.invoke(name, value), [path, input] as const);
  expect(await call('settings.update', { theme: 'purple' })).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT' } });
  expect(await call('app.quit')).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
  expect(await call('secrets.get', 'api-token')).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
  // #region example
  expect(await call('notes.get', '1 OR 1=1')).toMatchObject({ ok: false, error: { code: 'INVALID_INPUT' } });
  // #endregion
});

test('a page that does not exist says so and leads back', async ({ page }) => {
  const response = await page.goto('app://local/missing/');
  expect(response?.status()).toBe(404);
  await page.getByRole('link', { name: 'Go to start' }).click();
  await expect(page).toHaveURL('app://local/');
});

test('names that every object has are not stored secrets', async ({ page }) => {
  const result = await page.evaluate(() => window.bridge?.invoke('secrets.has', 'constructor'));
  expect(result).toEqual({ ok: true, data: false });
});

// #region example
test('a page can only import files that the user chose', async ({ page, profile }) => {
  const file = join(profile, 'diary.md');
  await writeFile(file, '# Diary');
  const importFile = () => page.evaluate((name) => window.bridge?.invoke('notes.import', { paths: [name] }), file);
  expect(await importFile()).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });

  await page.evaluate(() => {
    const input = document.createElement('input');
    input.type = 'file';
    document.body.append(input);
  });
  const input = page.locator('input[type=file]');
  await input.setInputFiles(file);
  await input.evaluate((element: HTMLInputElement) => {
    const [chosen] = element.files ?? [];
    return chosen && window.bridge?.pathForFile(chosen);
  });
  expect(await importFile()).toEqual({ ok: true, data: 1 });
  expect(await importFile()).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });
});
// #endregion

test('IPC refuses frames that are not the app', async ({ app, page }) => {
  const result = await app.evaluate(async ({ BrowserWindow, app: electronApp }) => {
    const window = new BrowserWindow({
      show: false,
      webPreferences: { preload: `${electronApp.getAppPath()}/dist/electron/preload.cjs`, sandbox: true },
    });
    await window.loadURL('data:text/html,<p>not the app</p>');
    return window.webContents.executeJavaScript(`bridge.invoke('app.info')`);
  });
  expect(result).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });
  expect(page.url()).toBe('app://local/');
});
