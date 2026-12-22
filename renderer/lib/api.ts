import type { AppContract } from '../../shared/contract.ts';
import { createClient } from '../../shared/ipc.ts';
import type { Bridge } from '../../electron/preload.ts';

export function bridge(): Bridge {
  if (!window.bridge) throw new Error('This page has to run inside Electron');
  return window.bridge;
}

/** Everything the main process offers: `await api.notes.get(1)`, `api.notes.onChanged(…)`. */
export const api = createClient<AppContract>({
  invoke: (path, input) => bridge().invoke(path, input),
  // A normal browser has no events. `BrowserNotice` explains that, and throwing here would hide it.
  subscribe: (name, listener) => window.bridge?.subscribe(name, listener) ?? (() => {}),
});
