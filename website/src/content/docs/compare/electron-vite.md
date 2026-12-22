---
title: ElectroNext and electron-vite
description: Next.js with everything around it, or Vite with any framework.
---

[electron-vite](https://electron-vite.org/) builds all three parts of an Electron app with Vite: the main process, the preload and the interface. Its templates cover vanilla JavaScript, Vue, React, Svelte and Solid. It is a very good tool, and if you do not need Next.js you should look at it first.

| | ElectroNext | electron-vite |
| --- | --- | --- |
| Interface | Next.js, with file-based routing, layouts and Server Components at build time | Any framework with a Vite plugin. You choose a router |
| Dev server | Turbopack | Vite |
| Main process | Restarts when it changes | Hot reload, configurable |
| Bytecode, to make code harder to read | Not included | Included |
| Messages between processes | Typed contract with validation | You design them |
| Renderer sandbox in the template | On, and tested | Off (`sandbox: false`) |
| Settings, secrets, updates, window handling | Included | You add them |
| Tests | Included | You add them |

## Choose electron-vite when

- you use Vue, Svelte or Solid, or React without Next.js
- you want your source to be harder to read in the shipped app
- you like to assemble your own stack from a solid base

## Choose ElectroNext when

- your team already writes Next.js, or shares components with a Next.js site
- you want file-based pages and layouts
- you want the parts around the interface to be there already

*Checked on 23 December 2026 against electron-vite 6.0.0 and its documentation.*
