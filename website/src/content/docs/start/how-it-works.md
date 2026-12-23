---
title: How it works
description: The two processes of an ElectroNext app, what connects them, and what happens when it starts.
---

An Electron app is two programs. The **main process** is Node.js: it opens windows and can touch files, the network and the system. Each window runs a **renderer**, which is a web page in Chromium.

```
renderer/   →  preload  →  electron/
Next.js        2 functions   Node.js
sandboxed      + settings    full access
```

## The renderer is a static Next.js site

`next build` exports the app in `renderer/` to plain HTML, CSS and JavaScript. There is no Next.js server in the finished app, and no port open on the user's machine. The files are served from inside the package under `app://local/`, by [`electron/core/protocol.ts`](https://github.com/satvikmaker/electronext/blob/main/electron/core/protocol.ts).

A custom scheme instead of `file://` gives the page a real origin. Absolute paths, `fetch`, storage and a strict Content Security Policy work as they do on the web.

Some Next.js features need a server and cannot work here: [the list, and what to use instead](/electronext/guides/next-features/).

## One contract connects them

Every message is described once, in `shared/contract.ts`:

```ts
notes: {
  get: call(id).returns<Note>(),
  onChanged: event(),
}
```

From that description come three things:

- **Types in the page.** `api.notes.get(12)` is a function that returns `Promise<Note>`.
- **Types in the main process.** A missing handler, or one that returns the wrong thing, does not compile.
- **Validation while the app runs.** The input is checked with [Zod](https://zod.dev/) before your handler sees it, because types are gone by then and a compromised page can send anything.

All calls share one channel. The checks for who is calling, whether the call exists and whether its input is valid are written once, and no feature can skip them.

## The preload never grows

The preload is the only code that can see both sides, so a careless line in it gives the page more than it should have. Here it exposes the platform, the saved settings, `invoke`, `subscribe` and `pathForFile`. Adding a feature does not touch it.

## What happens at startup

1. `electron/main.ts` runs. It takes the single-instance lock, so a second launch focuses the first one.
2. The settings are read and applied to `nativeTheme`. The window opens in its final colour, so it does not flash white in dark mode.
3. The page loads in its own process while the main process builds the menu and registers the calls. What the page does not need yet has to wait, because the main process also serves its files: the database opens with the first call that uses it, and the updater loads after the page.
4. The preload fetches the settings before the page runs, so the page starts with the right language and theme.
5. The exported pages are in the default language. In any other, the window stays hidden until the page has translated itself and calls `api.app.ready()`, so that nobody sees the text change. The answer to that call is the list of commands that were waiting, such as a link that started the app.

## The build

| Part | Tool | Result |
| --- | --- | --- |
| Interface | Next.js with Turbopack | `dist/renderer/`, static files |
| Main process, preload, workers | esbuild | `dist/electron/`, one file each |
| Package and installers | electron-builder | `release/` |

Because the main process is one bundled file, `node_modules` stays out of the package. The exception is `better-sqlite3`, which loads a native binary: its JavaScript and the one binary for the target platform are copied.
