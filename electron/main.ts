import { app, dialog } from 'electron';
import { appConfig } from '../app.config.ts';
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
import { openNoteFile, startNotes } from './features/notes/index.ts';
// #endregion

app.setName(appConfig.name);
app.setAppUserModelId(appConfig.id);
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
    else openNoteFile(target).catch((error: unknown) => log.error(`Could not open ${target}:`, error));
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
      initSecrets();
      initWindows();
      createAppMenu();
      startApp();
      // #region example
      startNotes();
      // #endregion
      startIpc();
      openWindow('main');
      [...waiting, ...targetsIn(process.argv)].forEach(open);
      // #region updater
      return import('./features/updater.ts').then(({ startUpdater }) => startUpdater());
      // #endregion
    })
    .catch((error: unknown) => {
      log.error('The app could not start:', error);
      dialog.showErrorBox(`${appConfig.name} could not start`, error instanceof Error ? error.message : String(error));
      app.exit(1);
    });
}

/** The deep links and files among a list of command-line arguments. */
function targetsIn(argv: string[]): string[] {
  return argv.slice(1).filter((argument) => {
    // #region example
    if (/\.(md|markdown)$/i.test(argument)) return true;
    // #endregion
    return argument.startsWith(`${appConfig.protocol}:`);
  });
}
