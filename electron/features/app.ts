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

    // Send this to Sentry or a service of your own.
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
        // The click handler runs after the menu reports that it closed.
        menu.popup({ window, callback: () => setImmediate(() => resolve(chosen)) });
      }),
  });
}
