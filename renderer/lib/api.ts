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
  subscribe: (name, listener) => {
    // A normal browser has no events. Calls fail there, and the page says why.
    if (!window.bridge) return () => {};
    return window.bridge.subscribe(name, (payload) => {
      try {
        listener(payload);
      } catch (error) {
        // Left alone, it would surface in the preload, out of reach of the page's
        // error handler, and the listeners after this one would not run.
        window.reportError(error);
      }
    });
  },
});
