---
title: ElectroNext and Electron Forge
description: A complete app, or the toolchain that the Electron project maintains.
---

[Electron Forge](https://www.electronforge.io/) is the packaging toolchain that the Electron documentation recommends. It creates a project, packages it, makes installers and publishes them. It has templates for webpack and Vite, and none for Next.js.

ElectroNext uses [electron-builder](https://www.electron.build/) for packaging, mainly because its updater can install updates on Windows, macOS and Linux from a plain GitHub release, without a server.

| | ElectroNext | Electron Forge |
| --- | --- | --- |
| Next.js | Set up and tested | You set it up |
| Maintained by | This project | The Electron maintainers |
| New Electron features in packaging | When electron-builder has them | Usually first |
| Installers | dmg, zip, NSIS, AppImage, deb | A maker for each format, including MSIX, Flatpak and Snap |
| Updates | GitHub releases, no server | `update-electron-app` with GitHub releases, or your own server |
| The app itself: messages, settings, windows, tests | Included | You write it |

## Choose Electron Forge when

- you want to stay as close as possible to what the Electron project supports
- you need an installer format that only Forge makes
- you are building something unusual and want few decisions made for you

## Choose ElectroNext when

- you want Next.js without working out how to serve it
- you want more than packaging: the parts between the interface and the system

*Checked on 23 December 2026 against Electron Forge 8.1.2 and its documentation.*
