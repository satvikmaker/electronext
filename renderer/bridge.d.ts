import type { Bridge } from '../electron/preload.ts';

declare global {
  interface Window {
    /** Defined by the preload. Missing when the page is opened in a normal browser. */
    bridge?: Bridge;
  }
}
