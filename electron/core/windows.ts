import path from 'node:path';
import { app, BrowserWindow, nativeTheme, screen, type BrowserWindowConstructorOptions } from 'electron';
import { z } from 'zod';
import { electronDir, rendererUrl } from './env.ts';
import { JsonFile } from './json-file.ts';
import log from './log.ts';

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
    },
  },
  // #endregion
} satisfies Record<string, WindowSpec>;

export type WindowName = keyof typeof specs;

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

const titleBarHeight = 44;
const windows = new Map<WindowName, BrowserWindow>();
let savedBounds: JsonFile<z.infer<typeof boundsSchema>>;

export function getWindow(name: WindowName): BrowserWindow | undefined {
  return windows.get(name);
}

export function initWindows(): void {
  savedBounds = new JsonFile(
    path.join(app.getPath('userData'), 'windows.json'),
    boundsSchema,
    {},
    (error) => log.error('windows.json was unreadable and has been reset:', error),
  );

  nativeTheme.on('updated', () => {
    for (const window of windows.values()) {
      window.setBackgroundColor(colors().background);
      if (process.platform !== 'darwin') window.setTitleBarOverlay(titleBarOverlay());
    }
  });
}

/** Focus the window if it is open, otherwise create it. It appears once it has rendered. */
export function openWindow(name: WindowName): BrowserWindow {
  const existing = windows.get(name);
  if (existing) {
    if (existing.isMinimized()) existing.restore();
    existing.show();
    existing.focus();
    return existing;
  }

  const { page, options }: WindowSpec = specs[name];
  const saved = options.resizable === false ? undefined : visibleBounds(name);

  const window = new BrowserWindow({
    ...options,
    ...saved,
    show: false,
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
  if (saved?.maximized) window.maximize();

  window.on('close', () => {
    savedBounds.set({
      ...savedBounds.value,
      [name]: { ...window.getNormalBounds(), maximized: window.isMaximized() },
    });
  });
  window.on('closed', () => windows.delete(name));

  recoverFromCrashes(window);
  // `app.ready` shows the window. If the page never gets that far, show it
  // anyway: a visibly broken window beats an app that seems not to start.
  window.webContents.once('did-finish-load', () => {
    setTimeout(() => {
      if (!window.isDestroyed() && !window.isVisible()) window.show();
    }, 3_000);
  });

  window.loadURL(new URL(page, rendererUrl).href).catch((error: unknown) => {
    log.error(`Could not load the ${name} window:`, error);
  });
  return window;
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

/** Reload a crashed page, but not in a loop. */
function recoverFromCrashes(window: BrowserWindow): void {
  let lastCrash = 0;
  window.webContents.on('render-process-gone', (_event, details) => {
    if (details.reason === 'clean-exit') return;
    log.error('Renderer crashed:', details);
    const crashedRecently = Date.now() - lastCrash < 60_000;
    lastCrash = Date.now();
    if (!crashedRecently) window.reload();
  });
}

/** Match the page's own colours so that nothing flashes while it loads. */
function colors() {
  return nativeTheme.shouldUseDarkColors
    ? { background: '#111214', symbol: '#e8e8e6' }
    : { background: '#ffffff', symbol: '#1b1c1f' };
}

function titleBarOverlay() {
  return { color: '#00000000', symbolColor: colors().symbol, height: titleBarHeight };
}
