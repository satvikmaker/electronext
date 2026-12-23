import path from 'node:path';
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
import { followLoginItem, initSettings, onSettingsChanged } from './core/settings.ts';
import { initWindows, openWindow } from './core/windows.ts';
import { startApp } from './features/app.ts';
// #region example
import { t } from './core/i18n.ts';
import { noteExtensions } from '../shared/notes.ts';
import { openNoteFile, startNotes } from './features/notes/index.ts';
// #endregion
// #region updater
import { startUpdater } from './features/updater.ts';
// #endregion

app.setName(appConfig.name);
app.setAppUserModelId(appConfig.id);
useOwnProfile();
// Native crashes leave a minidump in the user data folder. To collect them,
// set `submitURL` and `uploadToServer: true`.
crashReporter.start({ uploadToServer: false });
registerScheme();
registerDeepLinks();

if (app.requestSingleInstanceLock()) start();
else app.quit();

/**
 * In development the app has data of its own, so that it can run next to the installed one and
 * never changes what is stored there. A test chooses the folder with --user-data-dir. macOS keeps
 * logs somewhere else, by the name of the app, so they have to be moved along.
 */
function useOwnProfile(): void {
  const isChosen = app.commandLine.hasSwitch('user-data-dir');
  if (app.isPackaged && !isChosen) return;
  if (!isChosen) app.setPath('userData', `${app.getPath('userData')}-dev`);
  app.setPath('logs', path.join(app.getPath('userData'), 'logs'));
}

function start(): void {
  /** Links and files that arrive before there is anything to open them with. */
  const waiting: string[] = [];

  function open(target: string): void {
    if (!app.isReady()) waiting.push(target);
    else if (target.startsWith(`${appConfig.protocol}:`)) openDeepLink(target);
    // #region example
    else openNoteFile(target).catch((error: unknown) => showError(t('error.open', { target: path.basename(target) }), error));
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
    linksIn(argv).forEach(open);
  });
  // #region example
  app.on('second-instance', (_event, argv, directory) => notesIn(argv, directory).forEach(open));
  // #endregion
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
      const window = openWindow('main');
      window.webContents.once('did-stop-loading', followLoginItem);
      initSecrets();
      createAppMenu();
      onSettingsChanged(createAppMenu);
      trackChosenFiles();
      startApp();
      // #region example
      startNotes();
      // #endregion
      // #region updater
      startUpdater();
      // #endregion
      startIpc();
      waiting.push(...linksIn(process.argv));
      // #region example
      waiting.push(...notesIn(process.argv, process.cwd()));
      // #endregion
      waiting.forEach(open);
    })
    .catch((error: unknown) => {
      showError(`${appConfig.name} could not start`, error);
      app.exit(1);
    });
}

/** Log a failure that no page can show, and tell the user in a dialog. */
function showError(title: string, error: unknown): void {
  log.error(`${title}:`, error);
  dialog.showErrorBox(title, error instanceof Error ? error.message : String(error));
}

/** The deep links among a list of command-line arguments. */
function linksIn(argv: string[]): string[] {
  return argv.filter((argument) => argument.startsWith(`${appConfig.protocol}:`));
}
// #region example

/** The files to open among a list of command-line arguments, which were typed in `directory`. */
function notesIn(argv: string[], directory: string): string[] {
  return argv
    .slice(1)
    .filter((argument) => !argument.startsWith('-') && noteExtensions.includes(path.extname(argument).slice(1).toLowerCase()))
    .map((file) => path.resolve(directory, file));
}
// #endregion
