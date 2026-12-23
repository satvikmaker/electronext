---
title: Project structure
description: What each file is for, and which ones you will edit.
---

```
app.config.ts            name, id, link scheme, repository
shared/
  contract.ts            every call and event
  settings.ts            settings, their defaults, languages
  messages/              every text of the interface, one file per language
  ipc.ts                 the types behind the contract
electron/
  main.ts                startup, links and files from the system
  preload.ts             the bridge between page and main process
  features/              your main-process code
  core/                  windows, security, menus, settings, secrets
  workers/               code that runs off the main thread
  migrations/            database schema, one .sql file per change
renderer/
  app/                   pages (Next.js App Router)
  features/              your interface code
  components/            shared components
  lib/                   api client, hooks
tests/
  unit/                  logic, without Electron
  e2e/                   the real app
resources/               icon, entitlements for macOS
scripts/                 dev server, build of the main process
electron-builder.ts      packaging and installers
```

## Where to put things

| You want to | Edit |
| --- | --- |
| Rename the app | `app.config.ts` |
| Add something the page can ask for | `shared/contract.ts`, then a file in `electron/features/` |
| Add a page | A folder in `renderer/app/` |
| Add a window | `electron/core/windows.ts` |
| Add a menu item | `electron/core/menu.ts` |
| Allow the page to reach a server | `connect-src` in `electron/core/protocol.ts` |
| Allow a permission, such as the camera | `allowedPermissions` in `electron/core/security.ts` |
| Ship another file with the app | `files` in `electron-builder.ts` |

## What may import what

- `shared/` imports nothing from the other folders. Both sides use it.
- `electron/core/` does not import from `electron/features/`.
- `renderer/` imports only types from `electron/`, never code.

The linter also rejects import cycles.

## Dependencies

Almost everything is in `devDependencies`, also packages that the app uses at runtime. Next.js and esbuild bundle them, so they do not need to be shipped as packages.

`dependencies` is for the exceptions that cannot be bundled, because they load a native binary. electron-builder looks there to decide what to include.
