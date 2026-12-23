---
title: From a Next.js site
description: Turn an existing Next.js site into a desktop app, or share code between the two.
---

## Will it work?

Add `output: 'export'` to the site's `next.config` and run `next build`. The build names every page that needs a server. If it passes, the interface will run in the desktop app. If it does not, the table in [Which Next.js features work](/electronext/guides/next-features/) says what to use instead.

## Move it

1. Create a project with `npm create electronext@latest my-app -- --blank`.
2. Copy your `app/`, components and styles into `renderer/`. Keep `AppFrame` around `children` in the root layout: it shows the window, applies the language and catches errors.
3. Merge your `globals.css` with the one that is there. Keep the `title-bar` class.
4. Install the packages your components need with `npm install -D`.
5. Run `npm run build && npm start`. The Content Security Policy only applies to a build, so this is where a blocked request or an inline style shows up. The console says which rule blocked it.

## What a desktop app needs that a site does not

- **A place to drag the window.** Put `className="title-bar"` on your header.
- **A look at small sizes.** People resize windows more than browsers. Set `minWidth` for the window where your layout stops working.
- **No scrolling of the whole page.** `body` does not scroll, so give the part that should scroll `overflow-y-auto`.
- **Text that is not selected by accident.** Interface text cannot be selected here. Add `selectable` to text that people want to copy.

## Share code with the site

If the site and the app live in one repository, move the shared components to a package and list it in `transpilePackages` in both `next.config` files. Install from the root of the workspace, so that the package is inside the folder that Next.js looks in. Anything that calls `api` should stay in the app: give shared components props, and load the data around them.
