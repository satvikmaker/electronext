import path from 'node:path';
import { app } from 'electron';

/** Set by `npm run dev`. A packaged app ignores it, so it always serves its own files. */
const devServer = app.isPackaged ? undefined : process.env.ELECTRON_RENDERER_URL;

export const isDev = devServer !== undefined;

/** Where the renderer is loaded from. Only pages under this URL may use IPC. */
export const rendererUrl = new URL(devServer ?? 'app://local/');

export const rendererDir = path.join(app.getAppPath(), 'dist', 'renderer');
export const electronDir = path.join(app.getAppPath(), 'dist', 'electron');
export const resourcesDir = path.join(app.getAppPath(), 'resources');

/**
 * True for the app's own pages. `URL.origin` cannot be compared here: Node
 * reports it as the string "null" for every custom scheme.
 */
export function isAppUrl(url: string): boolean {
  if (!URL.canParse(url)) return false;
  const { protocol, host } = new URL(url);
  return protocol === rendererUrl.protocol && host === rendererUrl.host;
}
