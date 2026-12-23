---
title: Questions
description: Short answers to common questions about ElectroNext.
---

## Can I use it for a commercial app?

Yes. ElectroNext has the [MIT licence](https://github.com/satvikmaker/electronext/blob/main/LICENSE). The code in your project is yours, and you do not have to mention ElectroNext anywhere.

## Do I have to use the notes example?

No. `--blank` gives you the same structure with one empty page.

## How do I update a project to a newer ElectroNext?

There is nothing to update, because your project does not depend on it. Update Electron, Next.js and the other packages as in any project. If a [release](/electronext/project/releases/) contains something you want, copy it: files in `electron/core/` rarely depend on your code.

## Can I use pnpm, Yarn or Bun?

The template is only tested with npm. If you switch, change `packageManager` and the workflows in `.github/` as well, then run `npm run pack` and the end-to-end tests: they show whether the packaged app still finds `better-sqlite3`.

## Can I use a component library such as shadcn/ui or MUI?

Yes, it is a normal React app. A library that adds `<style>` elements while the app runs, such as Emotion, may be stopped by the Content Security Policy. If its styles are missing in a build, add `'unsafe-inline'` to `style-src` in `electron/core/protocol.ts`. The test `scripts and styles that were not part of the page do not run` then has to allow styles too, so change it on purpose.

## Why is the app over 100 MB?

It contains Chromium and Node.js, which is true for every Electron app. Your own code is a few megabytes. If that matters most to you, look at [Tauri](/electronext/compare/tauri/).

## Can AI coding tools work with it?

Yes. The project contains an `AGENTS.md` with the structure and the rules, which most tools read by themselves. The compiler, the linter and the tests also tell a tool when it got something wrong, which matters more.

## Can the page talk to my server?

Yes, once its address is in the Content Security Policy: see [Talking to a server](/electronext/guides/next-features/#talking-to-a-server).

## Does it work offline?

Yes. The app looks for updates in the background and carries on without them. On Windows and Linux, Chromium may download a dictionary for the spelling checker once. Without it, words are not checked.
