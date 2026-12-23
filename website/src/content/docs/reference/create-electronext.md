---
title: create-electronext
description: Every option of the command that creates a project.
---

```bash
npm create electronext@latest [folder] -- [options]
```

It works with the other package managers' `create` commands as well, with or without the `--`. The project itself uses npm, with the version pinned in `package.json`.

| Option | Effect | Default |
| --- | --- | --- |
| `--name <name>` | Name of the app, shown in menus and installers | Made from the folder |
| `--id <id>` | Bundle id, in reverse-domain form | `com.example.<name>` |
| `--repo <owner/name>` | GitHub repository for releases and updates | `your-name/<name>` |
| `--blank` | Leave out the notes example: SQLite, worker, second window | Included |
| `--no-updater` | Leave out auto-updates | Included |
| `--no-storybook` | Leave out Storybook | Included |
| `--no-install` | Do not install the dependencies | Installed |
| `--no-git` | Do not create a git repository | Created, with a first commit |
| `-y`, `--yes` | Accept the defaults and ask nothing | Asks |
| `-h`, `--help` | Show the options | |
| `-v`, `--version` | Show the version | |

Without a terminal, as in CI, it never asks.

## What leaving a part out does

The part is gone completely: its files, its packages, its scripts, and the lines that mention it in the files that stay. Nothing is commented out or switched off. Every combination is created, type-checked, linted and tested in CI, and the full and the smallest project are packaged and started on macOS, Windows and Linux.

## Inside a monorepo

The project can be a workspace, for example in `apps/desktop`. Create it with `--no-install --no-git` and run `npm install` at the root. The workflows in its `.github/` folder only run at the root of a repository, so move them there and add the path of the project.

## Examples

```bash
# Everything, no questions
npm create electronext@latest my-app -- --yes

# The smallest project
npm create electronext@latest my-app -- --yes --blank --no-updater --no-storybook

# With its final identity
npm create electronext@latest inkwell -- --name "Inkwell" --id com.inkwell.app --repo inkwell/desktop
```
