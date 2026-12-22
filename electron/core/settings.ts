import path from 'node:path';
import { app, ipcMain, nativeTheme, session } from 'electron';
import { z } from 'zod';
import { settingsSchema } from '../../shared/contract.ts';
import { defaultSettings, type Settings } from '../../shared/settings.ts';
import { broadcast, implement } from './ipc.ts';
import { JsonFile } from './json-file.ts';
import log from './log.ts';

/** A setting that is missing or no longer valid gets its default; the others are kept. */
const { theme, locale, spellcheck, openAtLogin } = settingsSchema.shape;
const savedSettingsSchema = z.object({
  theme: theme.catch(defaultSettings.theme),
  locale: locale.catch(defaultSettings.locale),
  spellcheck: spellcheck.catch(defaultSettings.spellcheck),
  openAtLogin: openAtLogin.catch(defaultSettings.openAtLogin),
});

let file: JsonFile<Settings>;

export function getSettings(): Readonly<Settings> {
  return file.value;
}

/** Load the settings and apply them. Runs before the first window, so nothing flashes. */
export function initSettings(): void {
  file = new JsonFile(
    path.join(app.getPath('userData'), 'settings.json'),
    savedSettingsSchema,
    { ...defaultSettings },
    (error) => log.error('settings.json was unreadable and has been reset:', error),
  );
  apply(file.value);

  implement('settings', { update: updateSettings });

  // Synchronous on purpose: the preload needs the settings before the page runs,
  // so the first render is already in the right language.
  ipcMain.on('settings', (event) => {
    event.returnValue = file.value;
  });
}

function updateSettings(change: Partial<Settings>): Settings {
  const next = { ...file.value, ...change };
  file.set(next);
  apply(next);
  broadcast('settings.onChanged', next);
  return next;
}

function apply(settings: Settings): void {
  // Drives prefers-color-scheme in every window, plus menus and native dialogs.
  nativeTheme.themeSource = settings.theme;
  session.defaultSession.setSpellCheckerEnabled(settings.spellcheck);
  // Unpackaged, this would register the bare Electron binary.
  if (app.isPackaged && process.platform !== 'linux') {
    app.setLoginItemSettings({ openAtLogin: settings.openAtLogin });
  }
}
