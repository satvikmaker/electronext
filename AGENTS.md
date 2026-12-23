# Working on this app

An Electron app whose interface is a static Next.js export. Two programs that share one contract:

- `electron/` is the main process, on Node.js. It can reach files, the network and the system.
- `renderer/` is the page, in a sandbox. It reaches the main process only through the calls in `shared/contract.ts`.

## Commands

| Command | Use |
| --- | --- |
| `npm run dev` | Run the app and reload it as files change |
| `npm run lint` · `npm run typecheck` · `npm test` | Run all three after every change |
| `npm run build` then `npm run test:e2e` | Run after a change to windows, calls, startup or settings |
| `npm run pack` | Package the app. The end-to-end tests then test that build too |

## Where things go

| To add | Edit |
| --- | --- |
| Something the page can ask for | `shared/contract.ts`, then `implement()` in `electron/features/<name>.ts`, then start it in `electron/main.ts` |
| A page | `renderer/app/<name>/page.tsx` |
| A window | `specs` in `electron/core/windows.ts` |
| A setting | `shared/settings.ts`, `settingsSchema` in `shared/contract.ts`, `savedSettingsSchema` in `electron/core/settings.ts` |
| A command for the menu, a link or the palette | `AppCommand` in `shared/contract.ts`, then `renderer/lib/commands.ts` |
| Text in the interface, a menu or a dialog | Every file in `shared/messages/`, read with `useTranslate()` in the page and `t()` from `electron/core/i18n.ts` in the main process |
| A colour | The variables in `renderer/app/globals.css` |

## Rules

- **Do not add to the preload.** `api.<feature>.<call>()` works without it.
- **Treat every input from the page as hostile.** Give it a narrow Zod schema. Never accept a file path, a shell command, SQL or a URL to open. Let the main process show the dialog, or check a path with `assertChosen`.
- **Do not return a secret to the page.** Read it with `getSecret` in the main process, and make the request there.
- **Do not weaken** `sandbox`, `contextIsolation`, the Content Security Policy or the permission list to make something work. Add the one origin or permission that is needed.
- **Read the documentation of the installed Next.js** in `node_modules/next/dist/docs/` before you use one of its features. It may have changed since you learned it.
- **There is no Next.js server.** Server Actions, route handlers, cookies, middleware and `dynamicParams` do not exist. Use a call.
- **The main process owns the data.** After a change, `broadcast` an event. In the page, `useQuery(call, input, event)` loads it again.
- **Do not block the main process.** Work that takes longer than a few milliseconds goes to a worker thread.
<!-- #region example -->
  The ones there are in `electron/workers/`, started with `runWorker`.
<!-- #endregion -->
- **`electron/core/` does not import from `electron/features/`,** and `renderer/` imports only types from `electron/`.
- **New packages go to `devDependencies`,** because they are bundled. Only a package with a native binary goes to `dependencies`, and then also to `external` in `scripts/build-electron.ts` and to `files` in `electron-builder.ts`.
- Relative imports end in `.ts` outside `renderer/`. Node.js runs these files directly.

## Tests

- `tests/unit/` runs on Node.js without Electron. Keep logic in files that do not import `electron`, so that it can be tested there.
- `tests/e2e/` drives the real app. Use the fixtures in `tests/e2e/app.ts`: each test gets an empty profile.
- `tests/e2e/security.spec.ts` must keep passing as it is. If a change needs one of those tests to be different, say so.
