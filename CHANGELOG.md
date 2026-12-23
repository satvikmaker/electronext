## 2.1.0

*December 2026*

A review of the whole template and of the command that copies it. Nothing in the structure changed, so a project made with 2.0 can take over single files. The ones that matter most are listed first.

### Worth copying into a 2.0 project

- **The app starts on Apple silicon without a certificate.** macOS closed it at once, because setting the Electron fuses had broken its signature. Add `resetAdHocDarwinSignature: true` to `electronFuses` in `electron-builder.ts`.
- **`npm run dist` works on Linux.** It stopped with “Please specify project homepage”. Add `extraMetadata: { homepage: '…' }` in `electron-builder.ts`.
- **The release workflow** builds the Mac installers when there is no certificate, makes one draft instead of sometimes two, and stops when the tag and `package.json` name different versions. Take over [`release.yml`](https://github.com/satvikmaker/electronext/blob/main/.github/workflows/release.yml).
- **Development has a data folder of its own,** with `-dev` after the name of the app. Before, `npm run dev` opened the data of the installed app. Your development data from 2.0 is still in the folder without `-dev`.

### New

- **Installers for Intel Macs,** next to those for Apple silicon.
- **Menus and dialogs are translated,** and change with the language while the app runs. All texts are now in `shared/messages/`.
- **Prereleases.** A version such as `1.2.0-beta.1` only reaches people who already run a prerelease.
- **`api.app.confirm`** asks a question in a native dialog, with translated buttons.
- **Quick capture** keeps what was not saved, opens over full-screen apps on macOS without switching to the main window, and is in the command palette too, for when another app owns its shortcut.
- **Searching finds words inside Chinese, Japanese and Thai text,** which has no spaces to split it at.
- **`create-electronext`** makes projects that can also be built and packaged inside an npm workspace, and accepts options from pnpm.

### Fixed

- Commands are no longer lost. Two links that arrived before the window was ready became one, and a command could disappear while the page loaded again.
- The import continues when one file cannot be read, skips hidden folders and says how many files it left out. A large import no longer stops the windows from responding while it is stored.
- A window that waits for its translation no longer appears early when it was closed maximized.
- Shortcuts work with Caps Lock and on keyboards without Latin letters, and no longer react to AltGr. Enter while choosing a Japanese or Chinese word no longer triggers what is selected.
- Notes can be deleted with the keyboard, and the list tells screen readers which one is selected.
- Audio and video from the app's own files can be played from any position.
- An app that is older than its database refuses to open it instead of failing later.
- “Open at login” follows the system, so switching it off there stays off.
- `npm run dev` waits for the old app to close before it starts the new one, and goes on when the app crashes. It no longer registers the link scheme, which took links away from the installed app.
- Names with `$` and folders with spaces or a leading digit work in `create-electronext`, and an old Node.js or a file in the way gets a clear message.
- A project without the notes example, the updater or Storybook no longer mentions them.

### Security

- Reading the clipboard is no longer allowed without asking. Writing still is. If your page reads it, add `clipboard-read` to `allowedPermissions` in `electron/core/security.ts`.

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
