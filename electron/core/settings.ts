import { app, ipcMain, nativeTheme, session } from 'electron';
import { z } from 'zod';
import { settingsSchema } from '../../shared/contract.ts';
import { defaultSettings, type Locale, type Settings } from '../../shared/settings.ts';
import { broadcast, implement } from './ipc.ts';
import type { JsonFile } from './json-file.ts';
import { openUserData } from './user-data.ts';

/** A setting that is missing or no longer valid gets its default; the others are kept. */
const { theme, locale, spellcheck, openAtLogin } = settingsSchema.shape;
const savedSettingsSchema = z.object({
  theme: theme.catch(defaultSettings.theme),
  locale: locale.catch(defaultSettings.locale),
  spellcheck: spellcheck.catch(defaultSettings.spellcheck),
  openAtLogin: openAtLogin.catch(defaultSettings.openAtLogin),
});

let file: JsonFile<Settings>;
const listeners = new Set<(settings: Settings) => void>();

/** The current settings, for features in the main process. */
export function getSettings(): Readonly<Settings> {
  return file.value;
}

/** Run something in the main process after a setting changed. A page has `useSettings`. */
export function onSettingsChanged(listener: (settings: Settings) => void): void {
  listeners.add(listener);
}

/** Load the settings and apply them. Runs before the first window, so nothing flashes. */
export function initSettings(): void {
  file = openUserData('settings.json', savedSettingsSchema, { ...defaultSettings });
  apply(file.value);

  implement('settings', { update: updateSettings });

  // Synchronous on purpose: the preload needs the settings before the page runs,
  // so the window never appears in the wrong language.
  ipcMain.on('settings', (event) => {
    event.returnValue = file.value;
  });
}

function updateSettings(change: Partial<Settings>): Settings {
  const next = { ...file.value, ...change };
  file.set(next);
  apply(next);
  if (change.openAtLogin !== undefined && hasLoginItem) app.setLoginItemSettings({ openAtLogin: change.openAtLogin });
  announce();
  return next;
}

function announce(): void {
  broadcast('settings.onChanged', file.value);
  for (const listener of listeners) listener(file.value);
}

/** Unpackaged, this would be about the bare Electron binary. Linux has nothing like it. */
const hasLoginItem = app.isPackaged && process.platform !== 'linux';

/**
 * People can also change this in the settings of their system, which then have the last word.
 * It takes a few milliseconds to ask, so it does not happen before the first page has loaded.
 */
export function followLoginItem(): void {
  if (!hasLoginItem) return;
  const item = app.getLoginItemSettings();
  const isOn = process.platform === 'win32' ? item.executableWillLaunchAtLogin : item.openAtLogin;
  if (isOn === file.value.openAtLogin) return;
  file.set({ ...file.value, openAtLogin: isOn });
  announce();
}

function apply(settings: Settings): void {
  // Drives prefers-color-scheme in every window, plus menus and native dialogs.
  nativeTheme.themeSource = settings.theme;
  session.defaultSession.setSpellCheckerEnabled(settings.spellcheck);
  // macOS finds out the language by itself.
  if (process.platform !== 'darwin') session.defaultSession.setSpellCheckerLanguages(dictionariesFor(settings.locale));
}

/** The dictionary of the system's language, and that of the app's language if it is another one. */
function dictionariesFor(appLanguage: Locale): string[] {
  const available = session.defaultSession.availableSpellCheckerLanguages;
  const wanted = app.getPreferredSystemLanguages().slice(0, 1);
  if (!wanted.some((language) => language.split('-')[0] === appLanguage)) wanted.push(appLanguage);
  const found = wanted.map((language) => (available.includes(language) ? language : language.split('-')[0] ?? ''));
  return [...new Set(found)].filter((language) => available.includes(language));
}
