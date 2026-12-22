import { contextBridge, ipcRenderer, webUtils } from 'electron';
import type { RpcResult, Transport } from '../shared/ipc.ts';
import type { Settings } from '../shared/settings.ts';

/**
 * The only code that can see both the page and Electron. Every feature goes through
 * `invoke` and `subscribe`, so adding one does not mean editing this file.
 */

const listeners = new Map<string, Set<(payload: unknown) => void>>();

ipcRenderer.on('event', (_event, name: string, payload: unknown) => {
  for (const listener of listeners.get(name) ?? []) listener(payload);
});

const settings: Settings = ipcRenderer.sendSync('settings');

const bridge = {
  platform: process.platform,
  /** The settings when the page loaded. `settings.onChanged` reports later changes. */
  settings,

  invoke: (path: string, input: unknown): Promise<RpcResult> => ipcRenderer.invoke('rpc', path, input),

  subscribe(name: string, listener: (payload: unknown) => void): () => void {
    const existing = listeners.get(name) ?? new Set();
    listeners.set(name, existing.add(listener));
    return () => existing.delete(listener);
  },

  /** Where a dropped or picked file is on disk. Also tells the main process that the user chose it. */
  pathForFile(file: File): string {
    const path = webUtils.getPathForFile(file);
    if (path) ipcRenderer.send('file-chosen', path);
    return path;
  },
} satisfies Transport & Record<string, unknown>;

contextBridge.exposeInMainWorld('bridge', bridge);

export type Bridge = typeof bridge;
