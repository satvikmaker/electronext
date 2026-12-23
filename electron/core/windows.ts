import path from 'node:path';
import { app, BrowserWindow, dialog, nativeTheme, screen, type BrowserWindowConstructorOptions } from 'electron';
import { z } from 'zod';
import { defaultSettings } from '../../shared/settings.ts';
import { electronDir, rendererUrl } from './env.ts';
import { t } from './i18n.ts';
import type { JsonFile } from './json-file.ts';
import log from './log.ts';
import { getSettings } from './settings.ts';
import { openUserData } from './user-data.ts';

interface WindowSpec {
  /** Page of the renderer to load. */
  page: string;
  options: BrowserWindowConstructorOptions;
}

const specs = {
  main: {
    page: '/',
    options: { width: 1120, height: 740, minWidth: 680, minHeight: 440 },
  },
  // #region example
  quick: {
    page: '/quick/',
    options: {
      width: 520,
      height: 240,
      resizable: false,
      maximizable: false,
      fullscreenable: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      // Opens on top of the app someone is in, also in full screen, without switching to this one.
      ...(process.platform === 'darwin' && { type: 'panel' }),
    },
  },
  // #endregion
} satisfies Record<string, WindowSpec>;

type WindowName = keyof typeof specs;

const boundsSchema = z.record(
  z.string(),
  z.object({
    x: z.int(),
    y: z.int(),
    width: z.int().positive(),
    height: z.int().positive(),
    maximized: z.boolean(),
  }),
);

/** The height of `title-bar` in renderer/app/globals.css. */
const titleBarHeight = 44;
const windows = new Map<WindowName, BrowserWindow>();
/** Windows whose page is still in the wrong language, and whether to maximize them once it is not. */
const untranslated = new Map<BrowserWindow, { maximized: boolean }>();
let savedBounds: JsonFile<z.infer<typeof boundsSchema>>;

export function getWindow(name: WindowName): BrowserWindow | undefined {
  return windows.get(name);
}

export function initWindows(): void {
  savedBounds = openUserData('windows.json', boundsSchema, {});

  nativeTheme.on('updated', () => {
    for (const window of windows.values()) {
      window.setBackgroundColor(colors().background);
      if (process.platform !== 'darwin') window.setTitleBarOverlay(titleBarOverlay());
    }
  });
}

/** Focus the window if it is open, otherwise create it. */
export function openWindow(name: WindowName): BrowserWindow {
  const existing = windows.get(name);
  if (existing) {
    if (untranslated.has(existing)) return existing;
    if (existing.isMinimized()) existing.restore();
    existing.show();
    existing.focus();
    return existing;
  }

  const { page, options }: WindowSpec = specs[name];
  const saved = options.resizable === false ? undefined : visibleBounds(name);
  // The exported pages are in the default language, so they can be seen while they load. In any
  // other language the page has to translate itself first: `app.ready` then shows the window.
  const show = getSettings().locale === defaultSettings.locale;

  const window = new BrowserWindow({
    ...options,
    ...saved,
    show,
    backgroundColor: colors().background,
    ...(process.platform === 'darwin'
      ? { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 16, y: 15 } }
      : { titleBarStyle: 'hidden', titleBarOverlay: titleBarOverlay() }),
    webPreferences: {
      preload: path.join(electronDir, 'preload.cjs'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  windows.set(name, window);
  if (!show) untranslated.set(window, { maximized: saved?.maximized ?? false });
  // This also shows a hidden window.
  else if (saved?.maximized) window.maximize();

  window.on('close', () => {
    savedBounds.set({
      ...savedBounds.value,
      [name]: { ...window.getNormalBounds(), maximized: window.isMaximized() },
    });
  });
  window.on('closed', () => {
    windows.delete(name);
    untranslated.delete(window);
  });
  window.on('unresponsive', () => log.warn(`The page of the ${name} window does not respond`));

  recoverFromCrashes(window);
  // Without its preload the page takes itself for a website in a normal browser.
  window.webContents.on('preload-error', (_event, file, error) => log.error(`${file} failed:`, error));
  // If a hidden page never calls `app.ready`, show the window anyway, or the app
  // would seem not to start.
  window.webContents.once('did-finish-load', () => {
    setTimeout(() => {
      if (!untranslated.has(window)) return;
      log.warn(`The page of the ${name} window loaded but never became ready`);
      showTranslated(window);
    }, 3_000);
  });

  window.loadURL(new URL(page, rendererUrl).href).catch((error: unknown) => {
    log.error(`Could not load the ${name} window:`, error);
  });
  return window;
}

/** Show a window that was hidden until its page had translated itself. */
export function showTranslated(window: BrowserWindow): void {
  const waiting = untranslated.get(window);
  if (!waiting) return;
  untranslated.delete(window);
  if (waiting.maximized) window.maximize();
  window.show();
}

/** The saved bounds, unless the display they were on is gone. */
function visibleBounds(name: WindowName) {
  const saved = savedBounds.value[name];
  if (!saved) return undefined;
  const { workArea } = screen.getDisplayMatching(saved);
  const overlapX = Math.min(saved.x + saved.width, workArea.x + workArea.width) - Math.max(saved.x, workArea.x);
  const overlapY = Math.min(saved.y + saved.height, workArea.y + workArea.height) - Math.max(saved.y, workArea.y);
  return overlapX >= 100 && overlapY >= 100 ? saved : undefined;
}

/** Reload a crashed page, but not in a loop: the second time, tell the user. */
function recoverFromCrashes(window: BrowserWindow): void {
  let lastCrash = 0;
  window.webContents.on('render-process-gone', (_event, details) => {
    if (details.reason === 'clean-exit') return;
    log.error('Renderer crashed:', details);
    const crashedRecently = Date.now() - lastCrash < 60_000;
    lastCrash = Date.now();
    if (!crashedRecently) window.reload();
    else dialog.showErrorBox(t('error.crash', { name: app.name }), t('error.crashHint', { file: log.transports.file.getFile().path }));
  });
}

/** Match --page and --ink in renderer/app/globals.css, so that nothing flashes while the page loads. */
function colors() {
  return nativeTheme.shouldUseDarkColors
    ? { background: '#111214', symbol: '#e8e8e6' }
    : { background: '#ffffff', symbol: '#1b1c1f' };
}

function titleBarOverlay() {
  return { color: '#00000000', symbolColor: colors().symbol, height: titleBarHeight };
}
