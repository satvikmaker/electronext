import { app, crashReporter, Menu } from 'electron';
import { implement } from '../core/ipc.ts';
import { getWindow } from '../core/windows.ts';
import { takeCommand } from '../core/commands.ts';
import log from '../core/log.ts';

export function startApp(): void {
  // Native crashes leave a minidump in the user data folder. To collect them,
  // set `submitURL` and `uploadToServer: true`.
  crashReporter.start({ uploadToServer: false });

  implement('app', {
    info: () => ({
      name: app.name,
      version: app.getVersion(),
      versions: {
        electron: process.versions.electron,
        chrome: process.versions.chrome,
        node: process.versions.node,
      },
    }),

    ready: (_input, { window }) => {
      window.show();
      return window === getWindow('main') ? takeCommand() : null;
    },

    // To see the errors your users get, also send them to a service such as Sentry.
    reportError: ({ message, stack }) => log.error('Renderer error:', stack ?? message),

    showMenu: (items, { window }) =>
      new Promise((resolve) => {
        let chosen: string | null = null;
        const menu = Menu.buildFromTemplate(
          items.map((item) =>
            item === 'separator'
              ? { type: 'separator' }
              : { label: item.label, enabled: item.enabled ?? true, click: () => (chosen = item.id) },
          ),
        );
        // Electron does not document whether the click handler or this callback runs first, so wait a turn.
        menu.popup({ window, callback: () => setImmediate(() => resolve(chosen)) });
      }),
  });
}
