## 2.0.1

*December 2026*

Two fixes for Mac apps that are built without a certificate from Apple. A project made with 2.0.0 needs both, and they are short to copy.

- **The packaged app starts on Apple silicon.** macOS closed it at once, because setting the Electron fuses had broken its signature. Add `resetAdHocDarwinSignature: true` to `electronFuses` in `electron-builder.ts`.
- **The release workflow builds the Mac installers.** It stopped with “not a file” when the repository had no certificate. Take over [`release.yml`](https://github.com/satvikmaker/electronext/blob/main/.github/workflows/release.yml).

The tests now check the signature of the packaged app, and the test of the search no longer fails on a slow Mac.

## 2.0.0

*December 2026*

Version 2 is a new design. [How to move an app](https://satvikmaker.github.io/electronext/migrate/from-version-1/), including four security fixes for apps that stay on version 1.

### New

- **`npm create electronext`** makes a project with your name, id and repository filled in. Leave out the example, the updater or Storybook, and nothing of them remains.
- **One contract for all messages.** Calls and events are described in `shared/contract.ts`. A missing or wrong handler does not compile, and inputs are validated while the app runs.
- **A notes app as the example,** with SQLite, migrations, full-text search, a worker with progress, a second window, import, export and drag and drop.
- **Windows** open at once, remember where they were, and recover when a page crashes. The native window buttons sit on a title bar that the page draws.
- **Secrets** go to the system's keychain and cannot be read back by the page.
- **Settings** are in the page before its first frame, survive a crash while saving, and reset one at a time if one is invalid.
- **Commands** connect the menu, deep links, files opened from the system and the command palette. One that arrives before the window is open waits for it.
- **Tests** for the logic, for the real app and for the packaged app, on macOS, Windows and Linux.
- **Documentation,** with comparisons, migration guides and measurements.

### Security

- A page could read any file of the user through `app://`. Paths are now checked after they are resolved.
- The camera, the microphone and the location were granted without asking. Permissions are now denied unless they are listed.
- The renderer was not sandboxed. It is now.
- A page could run any SQL statement. It can now only use the calls in the contract.
- The Electron fuses are set, so a signed app cannot be used to run other code.

### Changed

- The example app opens sooner: in 915 instead of 1438 ms on macOS, 412 instead of 739 ms on Windows and 392 instead of 726 ms on Linux, as the median of 15 launches on GitHub's runners.
- Electron 45, Next.js 16, React 19, TypeScript 7, Tailwind CSS 4 and Storybook 11.
- The main process is bundled with esbuild. What the app itself adds to Electron went from 31 MB to 4 MB, and to 1 MB in a blank project.
- ESLint was replaced by oxlint, which also uses types.

### Removed

Each of these is short to add again, and the [migration guide](https://satvikmaker.github.io/electronext/migrate/from-version-1/#removed) shows how: Redux Toolkit, the tray icon, the splash screen, and the channels for the clipboard, notifications, power events and the dock.

## 1.0.0

*March to August 2026*

The first version: Electron with Next.js, Redux Toolkit, SQLite and auto-updates.
