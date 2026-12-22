---
title: Philosophy
description: The decisions behind ElectroNext, including what was left out.
---

## A page should be able to do very little

Desktop apps show content that their authors did not write: imported files, pasted text, responses from an API, packages from npm. One injected script is enough. What matters then is what the page can reach.

So the page gets named, validated calls and nothing else. It cannot ask for a file by path, read a stored secret, run SQL or open a `file://` link. These limits are [tested against the real app](/electronext/reference/security/), not only described.

## The compiler should notice, not you

If a change in one process breaks the other, you should find out while typing. The contract, the message catalogue, the settings, the list of windows and the workers are all typed so that leaving a part out is an error.

There are no code generators and no build step for types. It is plain TypeScript that you can read in one sitting.

## The template is an app that works

An example that only shows a counter hides the difficult questions. What happens to the last keystrokes when the window closes? What if the settings file is damaged? What if someone drops a folder with 4,000 files on the window?

The notes app answers those, and it is what the tests run against on macOS, Windows and Linux. The template you download is copied from that same source, so nobody has to remember to update it.

## Small enough to own

ElectroNext is not a framework. There is no package to depend on and no version of it to upgrade: the code is in your repository from the first day, and you can change all of it. `electron/core/` is around 700 lines.

That is also a cost. When ElectroNext improves, your app does not get the change by itself. The [release notes](/electronext/project/releases/) say what changed and why, so you can copy what you need.

## What was left out on purpose

- **A state library.** The main process owns the data, and `useQuery` with an event keeps every window in step. If you need Redux or Zustand, [adding one takes a few lines](/electronext/guides/state/).
- **An ORM.** The example has one table and six statements. SQL is shorter.
- **A component library.** There is a button, a switch and a palette. Bring your own.
- **Tray icons and splash screens.** They are easy to add when you need them and annoying to remove when you do not.
