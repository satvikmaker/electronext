---
title: Quick start
description: Create a desktop app with Next.js and Electron, run it, change it and package it.
---

You need [Node.js](https://nodejs.org/) 22.22.1 or later. Node.js 24 is what Electron itself ships, so it is the best choice.

## Create the app

```bash
npm create electronext@latest my-app
```

The command asks for a name, a bundle id and the parts you want, then installs everything. Your answers fill in `app.config.ts`, so there is no search and replace afterwards.

To skip the questions, pass the answers. Options go after `--`:

```bash
npm create electronext@latest my-app -- --yes --blank
```

See [every option](/electronext/reference/create-electronext/).

## Run it

```bash
cd my-app
npm run dev
```

A window opens with a working notes app, or with one empty page if you chose `--blank`. Edits to the interface show up at once. When you change the main process or the preload, Electron restarts by itself.

## Make a change

Open `renderer/features/notes/notes-page.tsx`, or `renderer/app/page.tsx` in a blank app. This is a normal Next.js app with the App Router, React 19 and Tailwind CSS 4.

To reach something a web page cannot, such as a file or a native dialog, you add a *call*. It takes three small edits, and the compiler tells you if you forget one: see [Calls and events](/electronext/guides/calls-and-events/).

## Package it

```bash
npm run pack    # the app, in release/, for this system
npm run dist    # the installers for this system
```

To build for macOS, Windows and Linux at once, push a tag and let GitHub Actions do it: see [Releasing](/electronext/guides/releasing/).

## Remove the example

The notes app shows how the parts work together. If you started with it and are done learning, the quickest clean start is a new project with `--blank`: it has the same structure, windows, settings, menus and tests without the notes, the database and the worker.
