---
title: Windows
description: Add a window, remember where it was, and make the title bar your own.
---

Windows are listed in `electron/core/windows.ts`. The rest of the app opens them by name.

## Add a window

```ts title="electron/core/windows.ts"
const specs = {
  main: { page: '/', options: { width: 1120, height: 740 } },
  player: { page: '/player/', options: { width: 360, height: 480, alwaysOnTop: true } },
};
```

Create the page at `renderer/app/player/page.tsx`, then open it from anywhere in the main process:

```ts
openWindow('player');
```

If it is already open, it comes to the front. To open it from the page, [add a call](/electronext/guides/calls-and-events/).

Every window gets the same treatment:

- It opens where it was closed. If that display is gone, it opens in the default place.
- It appears at once, in the page's background colour. If the page has to be translated first, the window waits for that, but never for more than three seconds after it has loaded.
- It follows the light and dark theme, including the strip where Windows and Linux draw the buttons.
- If its page crashes, it reloads once. If it crashes again within a minute, the user is told.

## The title bar

The native title bar is hidden and the native buttons stay. The page draws the strip they sit on:

```tsx
<header className="title-bar flex items-center">…</header>
```

`title-bar` makes the strip 44 pixels high and lets people drag the window by it. Buttons, links and inputs inside it still work.

The buttons are on the left on macOS, so leave room for them there: `platform === 'darwin' ? 'pl-20' : ''`. On Windows and Linux, they are drawn over the right end.

## Menus

The application menu is in `electron/core/menu.ts`. A menu item runs a *command*, which is a small object that the page knows how to carry out:

```ts
{ label: t('notes.new'), accelerator: 'CmdOrCtrl+N', click: () => runCommand({ type: 'new-note' }) }
```

Commands are listed as `AppCommand` in the contract and carried out in `renderer/lib/commands.ts`. The menu, deep links and the command palette all use them. If the window is closed or still loading, commands wait for it, in their order.

For a native context menu, call `api.app.showMenu` with the items. It resolves with the id of the one that was chosen:

```ts
const choice = await api.app.showMenu([{ id: 'pin', label: 'Pin' }, 'separator', { id: 'delete', label: 'Delete' }]);
```

To ask before something that cannot be undone, use `api.app.confirm`. It always has a second button, “Cancel”:

```ts
const isSure = await api.app.confirm({ message: 'Delete this note?', action: 'Delete' });
```

`window.confirm` works too, but its buttons are always in English.

## Add a tray icon

A tray is not included, because most apps do not need one. When yours does:

```ts title="electron/features/tray.ts"
import path from 'node:path';
import { app, Menu, nativeImage, Tray } from 'electron';
import { openWindow } from '../core/windows.ts';

let tray: Tray;

export function startTray(): void {
  // 16 points high. On macOS, a name ending in "Template" follows the menu bar's colour.
  tray = new Tray(nativeImage.createFromPath(path.join(app.getAppPath(), 'resources/trayTemplate.png')));
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open', click: () => openWindow('main') },
    { role: 'quit' },
  ]));
}
```

Keep the `tray` variable outside the function, or it is garbage collected and the icon disappears. Add `'resources/tray*.png'` to `files` in `electron-builder.ts`, because the resources folder is not packaged.
