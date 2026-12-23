<div align="center">

<img src="website/public/favicon.svg" alt="" width="72" height="72">

# ElectroNext

**Build desktop apps with Next.js and Electron.**

[![npm](https://img.shields.io/npm/v/create-electronext?color=111214&label=npm)](https://www.npmjs.com/package/create-electronext)
[![CI](https://img.shields.io/github/actions/workflow/status/satvikmaker/electronext/ci.yml?branch=main&label=CI)](https://github.com/satvikmaker/electronext/actions)
[![license](https://img.shields.io/npm/l/create-electronext?color=111214)](LICENSE)

[Documentation](https://satvikmaker.github.io/electronext/) · [Quick start](https://satvikmaker.github.io/electronext/start/quick-start/) · [Comparison](https://satvikmaker.github.io/electronext/compare/overview/) · [Releases](https://satvikmaker.github.io/electronext/project/releases/)

</div>

```bash
npm create electronext@latest
```

You get an app that already works, and all of its code. The page talks to the system through typed, checked calls. Windows, settings, a database, updates, installers and tests are done.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="website/public/notes-dark.png">
  <img src="website/public/notes-light.png" alt="The notes app that a new project contains">
</picture>

## One contract, two processes

Describe what the page can ask for:

```ts
// shared/contract.ts
files: {
  saveText: call(z.object({ name: z.string(), text: z.string() })).returns<boolean>(),
},
```

Implement it in the main process. Leave it out, or return the wrong type, and it does not compile:

```ts
// electron/features/files.ts
implement('files', {
  saveText: async ({ name, text }, { window }) => {
    const { canceled, filePath } = await dialog.showSaveDialog(window, { defaultPath: name });
    if (canceled) return false;
    await writeFile(filePath, text);
    return true;
  },
});
```

Call it from any component. The input is checked again while the app runs, before your handler sees it:

```ts
const saved = await api.files.saveText({ name: 'report.csv', text });
```

There is no channel to name, no preload to edit and no code to generate.

## What is included

- **A locked-down page.** Sandbox, a Content Security Policy with nonces, no permissions unless you list them, and [a test for each limit](https://satvikmaker.github.io/electronext/reference/security/).
- **Windows** that open where they were closed, without a white flash, and recover from a crash.
- **Settings** in every window at once, and **secrets** in the system's keychain that the page cannot read back.
- **Light and dark, English and Spanish,** in the page, the menus and the dialogs. Add your own language in one file.
- **SQLite** with migrations and full-text search. Nothing to compile.
- **Workers** with typed progress, **deep links**, file associations, menus and a command palette.
- **Updates and installers** for macOS (Apple silicon and Intel), Windows and Linux, from one git tag.
- **Tests** for the logic, for the real app and for the packaged app, on three systems.

Next.js 16 · React 19 · Electron 45 · TypeScript 7 · Tailwind CSS 4. Take only the parts you want: `--blank`, `--no-updater`, `--no-storybook`.

## When to use something else

ElectroNext is a starting point and not a library, so there is no version to upgrade to later. If you want a tool that is maintained for you, use [nextron](https://satvikmaker.github.io/electronext/compare/nextron/). If you do not need Next.js, use [electron-vite](https://satvikmaker.github.io/electronext/compare/electron-vite/). If the download has to be small, use [Tauri](https://satvikmaker.github.io/electronext/compare/tauri/).

[Start-up times, sizes and memory](https://satvikmaker.github.io/electronext/compare/benchmarks/) are measured next to nextron's template on GitHub's runners, with the raw numbers in this repository.

## Coming from version 1?

Version 2 is a new design. If you published an app that started from version 1, read [the four security fixes](https://satvikmaker.github.io/electronext/migrate/from-version-1/) it needs, even if you do not move.

## This repository

| Folder | Contents |
| --- | --- |
| `electron/`, `renderer/`, `shared/`, `tests/` | The app, which is also the template |
| [`packages/create-electronext`](packages/create-electronext) | The command that copies it |
| [`website`](website) | The documentation |
| [`bench`](bench) | The measuring script |

```bash
git clone https://github.com/satvikmaker/electronext.git
cd electronext
npm install
npm run dev
```

[Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [MIT licence](LICENSE)
