---
title: ElectroNext and nextron
description: Two ways to put Next.js in Electron, compared feature by feature.
---

[nextron](https://github.com/saltyshiomix/nextron) made Next.js in Electron popular, and it is still actively maintained: version 10 supports Next.js 16, TypeScript 7 and current Electron. It is the closest tool to this one, so the comparison is worth doing carefully.

nextron is a **command** that builds your app, with small examples to start from. ElectroNext is a **starting point**: a complete app whose code you own.

| | ElectroNext 2.0 | nextron 10.4 |
| --- | --- | --- |
| Next.js, React, TypeScript | 16, 19, 7 | 16, 19, 7 |
| Router in the template | App Router | Pages Router |
| Build of the main process | esbuild | webpack, configurable |
| Messages | Typed contract, inputs validated while the app runs | `ipc.send(channel, value)` and `ipc.on(channel, callback)`, for any channel |
| Context isolation | On | On |
| Renderer sandbox | On, and tested | Electron's default, which is on |
| Permissions such as the camera | Denied unless listed | Electron's default, which grants them |
| Content Security Policy | Yes, with a nonce per page | Not in the template |
| Navigation and new windows | Restricted to the app | Electron's default |
| Fuses | Set | Not set |
| Remembers window positions | Yes, for every window | Yes, through a helper |
| Settings, secrets | Included | `electron-store` is a dependency, the rest is yours |
| Database, workers | Included in the example | Not included |
| Auto-updates | Included | You add `electron-updater` |
| Menus, deep links, file associations | Included | You add them |
| Tests | Unit, end-to-end and packaged | Not in the examples |
| Example set-ups | One app, in full or blank | Twelve: Ant Design, Chakra UI, MUI, Emotion, i18next, Tailwind CSS and more |
| Age and community | New | Since 2018, with over 4,400 stars |

*Read from nextron's TypeScript template at version 10.4.0, on 23 December 2026.*

## Choose nextron when

- you want a tool that is maintained for you, and a new version to be one `npm update` away
- your interface library has a ready example
- you use the Pages Router, or need your own webpack configuration for the main process
- you want something small that you can understand in ten minutes and build up yourself

## Choose ElectroNext when

- you would otherwise write the settings, updates, window handling and tests yourself
- you want the compiler to check what travels between the processes
- you show content that you did not write, and want the page to be limited from the first day

## Size and speed

Both ship Chromium, so the installers are about the same size. nextron's template starts about 50 ms sooner than a blank ElectroNext app on Linux. On macOS and Windows the two are too close to tell apart. The numbers and the way they were measured are on the [benchmarks](/electronext/compare/benchmarks/) page.

Moving an app over? See [From nextron](/electronext/migrate/from-nextron/).
