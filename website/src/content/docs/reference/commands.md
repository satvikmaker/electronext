---
title: Commands
description: The npm scripts of a project.
---

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts Next.js and Electron. The page updates as you type; changes to the main process restart Electron |
| `npm run build` | Builds the interface and the main process into `dist/` |
| `npm start` | Runs that build, without packaging |
| `npm run pack` | Builds and packages the app into `release/`, without an installer |
| `npm run dist` | Builds the installers for this system |
| `npm run lint` | Checks the code with oxlint, including rules that need types |
| `npm run typecheck` | Checks the types of all three parts |
| `npm test` | Runs the unit tests |
| `npm run test:e2e` | Drives the built app, and the packaged one if there is one |
| `npm run storybook` | Shows the components outside the app |

Before each commit, [husky](https://typicode.github.io/husky/) runs the linter on the files you changed.

`npm run dev` uses port 3000, or the next free one. Set `PORT` to start from another.

## Where development keeps its data

An app that is not packaged has a data folder of its own, with `-dev` after the name of the app. So you can run it next to the installed one, and a migration you are still writing never touches real data. Settings, the database and the log are in it:

| System | Folder |
| --- | --- |
| macOS | `~/Library/Application Support/<name>-dev` |
| Windows | `%APPDATA%\<name>-dev` |
| Linux | `~/.config/<name>-dev` |

Delete the folder to start again as a new user. To use another one, pass `--user-data-dir=<folder>` to `npm start --`.
