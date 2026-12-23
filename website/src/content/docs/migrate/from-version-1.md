---
title: From version 1
description: What changed in 2.0, how to move an app, and security fixes for apps that stay on version 1.
---

Version 2 is a new design and not an update of version 1. The main process, the messages and the example are all different.

## Fix these first if you shipped an app from version 1

Version 1 had security problems, which I found while building version 2. If you published an app that started from it, change these now, even if you never move to version 2.

**1. A page could read any file that the user can read.** The `app://` handler joined the path of the request to the app's folder and did not check the result, so an encoded `..%2f` led out of it. In `electron/helpers/resolve-path.ts`, after `let filePath = path.join(distDir, pathname);`, add:

```ts
if (!filePath.startsWith(distDir + path.sep) && filePath !== distDir) {
  return new Response('Bad request', { status: 400 });
}
```

**2. Every permission was granted.** Electron allows the camera, the microphone and the location unless the app says no. In `applySecurityRestrictions()`, in `electron/services/security.ts`, add:

```ts
session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
session.defaultSession.setPermissionCheckHandler(() => false);
```

**3. The page could run any SQL.** `db:query` and `db:run` take a statement from the page. Replace them with one handler for each thing your page needs, and delete the two channels.

**4. The renderer was not sandboxed.** `electron/helpers/create-window.ts` sets `sandbox: false`, because the preload reads a file. Version 2 shows how to do without: the main process sends the settings when the preload asks.

An attacker needs a script in your page to use any of these. That is more likely if your app shows content from elsewhere.

## Moving an app

Create a new project and bring your code over, one feature at a time:

```bash
npm create electronext@latest my-app
```

Keep the notes example if your app has a database or workers: it comes with the files for both. Otherwise add `-- --blank`.

| Version 1 | Version 2 |
| --- | --- |
| `electron/ipc/channels.ts`, `schema.ts`, `handlers.ts` | `shared/contract.ts` and files in `electron/features/` |
| `window.electron.…` | `api.<feature>.<call>()` from `@/lib/api` |
| `electron-store` | [Settings](/electronext/guides/settings-and-secrets/), or `openUserData` for your own file |
| `secureStore` | `api.secrets` to write, `getSecret` in the main process to read |
| `db:query`, `db:run` | A repository in the main process: [Database](/electronext/guides/database/) |
| Redux store in `renderer/lib` | Works as before, once you [add it](/electronext/guides/state/#add-redux-toolkit) |
| `renderer/lib/i18n` | `shared/messages` |
| `TitleBar.tsx` | The native buttons, on a [strip you draw](/electronext/guides/windows/#the-title-bar) |
| ESLint | oxlint, with rules that use types |

### Removed

These were in version 1 and are not in version 2, because few apps use them and each is short to add:

- **Redux Toolkit.** The main process now owns the data. [Here is how to add it](/electronext/guides/state/#add-redux-toolkit).
- **Tray icon.** [Here is how to add it](/electronext/guides/windows/#add-a-tray-icon).
- **Splash screen.** The window opens at once, so there is nothing left to bridge.
- **Clipboard and notification channels.** `navigator.clipboard.writeText()` and `new Notification()` work in the page. To read the clipboard without a paste, add `clipboard-read` to `allowedPermissions` in `electron/core/security.ts`.
- **Power events, the dock badge and progress, the offline notice.** Electron's `powerMonitor`, `app.setBadgeCount` and `BrowserWindow.setProgressBar` are one call each, and `navigator.onLine` works in the page.

### Keep your users' data

The user data folder is named after the app, so keep `name` and `id` in `app.config.ts` the same as `productName` and `appId` were. In development the folder [has another name](/electronext/reference/commands/#where-development-keeps-its-data), so copy the old data there to try this.

- **Database:** version 1 kept `data.db` and recorded its migrations in a table called `_migrations`. Version 2 counts them in SQLite's `user_version`, which is still 0 in that file, so it would run your first migration again. Before `openDatabase`, tell it where the old file stands:

  ```ts
  const old = new Database(file);
  const isFromVersion1 = old.prepare("SELECT 1 FROM sqlite_master WHERE name = '_migrations'").get();
  if (isFromVersion1 && old.pragma('user_version', { simple: true }) === 0) {
    const applied = Number(old.prepare('SELECT count(*) FROM _migrations').pluck().get());
    old.pragma(`user_version = ${applied}`);
  }
  old.close();
  ```

  Keep your old `.sql` files with their numbers, and continue after the last one.
- **Settings:** the file has the same name, `settings.json`. Settings that version 2 knows are kept.
- **Secrets:** they are in another file, `secure-credentials.json`, in the same encryption. Read them once with `safeStorage.decryptString` and store them again, or ask people to enter them again.
