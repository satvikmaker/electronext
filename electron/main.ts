import { app, crashReporter, dialog } from 'electron';
import { appConfig } from '../app.config.ts';
import { trackChosenFiles } from './core/chosen-files.ts';
import { openDeepLink, registerDeepLinks } from './core/deep-links.ts';
import { startIpc } from './core/ipc.ts';
import log from './core/log.ts';
import { addContextMenu, createAppMenu } from './core/menu.ts';
import { registerScheme, serveRenderer } from './core/protocol.ts';
import { initSecrets } from './core/secrets.ts';
import { secureContents } from './core/security.ts';
import { initSettings } from './core/settings.ts';
import { initWindows, openWindow } from './core/windows.ts';
import { startApp } from './features/app.ts';
// #region example
import path from 'node:path';
import { noteExtensions } from '../shared/notes.ts';
import { openNoteFile, startNotes } from './features/notes/index.ts';
// #endregion

app.setName(appConfig.name);
app.setAppUserModelId(appConfig.id);
// Native crashes leave a minidump in the user data folder. To collect them,
// set `submitURL` and `uploadToServer: true`.
crashReporter.start({ uploadToServer: false });
registerScheme();
registerDeepLinks();

if (app.requestSingleInstanceLock()) start();
else app.quit();

function start(): void {
  /** Links and files that arrive before there is anything to open them with. */
  const waiting: string[] = [];

  function open(target: string): void {
    if (!app.isReady()) waiting.push(target);
    else if (target.startsWith(`${appConfig.protocol}:`)) openDeepLink(target);
    // #region example
    else openNoteFile(target).catch((error: unknown) => showError(`Could not open ${target}`, error));
    // #endregion
  }

  // macOS sends links and files as events, Windows and Linux as arguments.
  app.on('open-url', (event, url) => {
    event.preventDefault();
    open(url);
  });
  app.on('open-file', (event, file) => {
    event.preventDefault();
    open(file);
  });
  app.on('second-instance', (_event, argv) => {
    openWindow('main');
    targetsIn(argv).forEach(open);
  });
  app.on('activate', () => {
    if (app.isReady()) openWindow('main');
  });
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
  app.on('web-contents-created', (_event, contents) => addContextMenu(contents));

  app
    .whenReady()
    .then(() => {
      serveRenderer();
      secureContents();
      initSettings();
      initWindows();
      // The page starts in its own process, so it loads while the rest is set up.
      // Its first call is only answered after this function has finished.
      openWindow('main');
      initSecrets();
      createAppMenu();
      trackChosenFiles();
      startApp();
      // #region example
      startNotes();
      // #endregion
      startIpc();
      [...waiting, ...targetsIn(process.argv)].forEach(open);
    })
    .catch((error: unknown) => {
      showError(`${appConfig.name} could not start`, error);
      app.exit(1);
    });

  // #region updater
  // Loaded after the window has opened, and an app that cannot update still works.
  app
    .whenReady()
    .then(() => import('./features/updater.ts'))
    .then(({ startUpdater }) => startUpdater())
    .catch((error: unknown) => log.error('Updates are not available:', error));
  // #endregion
}

/** Log a failure that no page can show, and tell the user in a dialog. */
function showError(title: string, error: unknown): void {
  log.error(`${title}:`, error);
  dialog.showErrorBox(title, error instanceof Error ? error.message : String(error));
}

/** The deep links and files among a list of command-line arguments. */
function targetsIn(argv: string[]): string[] {
  return argv.slice(1).filter((argument) => {
    if (argument.startsWith('-')) return false;
    // #region example
    if (noteExtensions.includes(path.extname(argument).slice(1).toLowerCase())) return true;
    // #endregion
    return argument.startsWith(`${appConfig.protocol}:`);
  });
}
