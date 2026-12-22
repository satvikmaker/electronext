import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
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
