import { app, dialog, Menu } from 'electron';
import { takeCommands } from '../core/commands.ts';
import { t } from '../core/i18n.ts';
import { implement } from '../core/ipc.ts';
import log from '../core/log.ts';
import { getWindow, showTranslated } from '../core/windows.ts';

export function startApp(): void {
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
      showTranslated(window);
      return window === getWindow('main') ? takeCommands() : [];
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
              : { label: item.label, click: () => (chosen = item.id) },
          ),
        );
        // Electron does not document whether the click handler or this callback runs first, so wait a turn.
        menu.popup({ window, callback: () => setImmediate(() => resolve(chosen)) });
      }),

    confirm: async ({ message, action }, { window }) => {
      const { response } = await dialog.showMessageBox(window, {
        type: 'warning',
        message,
        buttons: [action, t('dialog.cancel')],
        defaultId: 0,
        cancelId: 1,
        noLink: true,
      });
      return response === 0;
    },
  });
}
