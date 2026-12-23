import { app } from 'electron';
import type { AppUpdater } from 'electron-updater';
import type { UpdateState } from '../../shared/contract.ts';
import { broadcast, implement } from '../core/ipc.ts';
import log from '../core/log.ts';
import { getWindow } from '../core/windows.ts';

const checkInterval = 4 * 60 * 60 * 1000;

let state: UpdateState = { status: 'idle' };
/** Set once it has loaded, if this copy of the app can update itself. */
let updater: AppUpdater | undefined;

function setState(next: UpdateState): void {
  state = next;
  broadcast('updater.onState', state);
}

/**
 * Checks GitHub Releases, downloads in the background and installs on quit, or
 * as soon as the user agrees. Only a packaged app can update itself.
 */
export function startUpdater(): void {
  implement('updater', {
    state: () => state,
    check,
    install: () => {
      if (state.status === 'ready') updater?.quitAndInstall();
    },
  });

  if (!app.isPackaged) {
    state = { status: 'unsupported' };
    return;
  }
  // Loading electron-updater keeps the main process busy, and the page needs
  // that process to serve its files. So the page goes first.
  getWindow('main')?.webContents.once('did-stop-loading', () => {
    connect().catch((error: unknown) => {
      log.error('Updates are not available:', error);
      setState({ status: 'unsupported' });
    });
  });
}

async function connect(): Promise<void> {
  const { autoUpdater } = await import('electron-updater');
  if (!autoUpdater.isUpdaterActive()) {
    setState({ status: 'unsupported' });
    return;
  }

  let version = '';
  autoUpdater.logger = log;
  autoUpdater.on('checking-for-update', () => setState({ status: 'checking' }));
  autoUpdater.on('update-not-available', () => setState({ status: 'idle', checkedAt: Date.now() }));
  autoUpdater.on('update-available', (info) => {
    version = info.version;
    setState({ status: 'downloading', version, percent: 0 });
  });
  autoUpdater.on('download-progress', ({ percent }) => setState({ status: 'downloading', version, percent }));
  autoUpdater.on('update-downloaded', () => setState({ status: 'ready', version }));
  // Some of these messages go on with the response of the server and a stack trace. The log has all of it.
  autoUpdater.on('error', ({ message }) => setState({ status: 'error', message: message.split('\n')[0] ?? '' }));
  updater = autoUpdater;

  void check();
  setInterval(() => void check(), checkInterval);
}

async function check(): Promise<void> {
  if (!updater || state.status === 'checking' || state.status === 'downloading' || state.status === 'ready') return;
  // Both the check and the download it starts also report failures through the
  // `error` event above, which logs and shows them.
  const result = await updater.checkForUpdates().catch(() => null);
  result?.downloadPromise?.catch(() => null);
}
