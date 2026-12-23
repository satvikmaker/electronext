import { app, session, shell, type Session } from 'electron';
import { isAppUrl } from './env.ts';
import log from './log.ts';

/** The permissions Electron knows. Its types have no name for them. */
type Permission = Parameters<NonNullable<Parameters<Session['setPermissionRequestHandler']>[0]>>[1];

/** Electron grants every permission unless told otherwise. Add what your app needs. */
const allowedPermissions = new Set<Permission>(['clipboard-read', 'clipboard-sanitized-write', 'notifications', 'fullscreen']);

/** Schemes that may leave the app and open in the user's browser or mail client. */
const externalSchemes = new Set(['https:', 'mailto:']);

export function openExternal(url: string): void {
  if (!URL.canParse(url) || !externalSchemes.has(new URL(url).protocol)) {
    log.warn(`Refused to open ${url}`);
    return;
  }
  shell.openExternal(url).catch((error: unknown) => log.error(`Could not open ${url}:`, error));
}

function restrictPermissions(target: Session): void {
  target.setPermissionRequestHandler((_contents, permission, callback, details) => {
    callback(allowedPermissions.has(permission) && isAppUrl(details.requestingUrl));
  });
  target.setPermissionCheckHandler(
    (_contents, permission, origin) => allowedPermissions.has(permission) && isAppUrl(origin),
  );
}

export function secureContents(): void {
  restrictPermissions(session.defaultSession);

  app.on('web-contents-created', (_event, contents) => {
    // The window stays on the app's own pages; links open in the browser.
    contents.on('will-navigate', (event) => {
      if (isAppUrl(event.url)) return;
      event.preventDefault();
      openExternal(event.url);
    });
    contents.setWindowOpenHandler(({ url }) => {
      openExternal(url);
      return { action: 'deny' };
    });
    contents.on('will-attach-webview', (event) => event.preventDefault());
  });
}
