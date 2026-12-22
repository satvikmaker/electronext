---
title: Theme, language and components
description: Change the colours, add a language, and build components in Storybook.
---

## Colours

Colours are variables at the top of `renderer/app/globals.css`, each with a light and a dark side:

```css
--page: light-dark(#ffffff, #111214);
--accent: #c8f135;
```

They are Tailwind colours too: `bg-page`, `text-quiet`, `border-line`. There are no `dark:` variants to keep in step.

The theme setting goes to Electron's `nativeTheme`, which decides which side the browser picks. Menus, dialogs and scrollbars follow it, so the native parts of the app match the page.

If you change `--page` or `--ink`, change them in `colors()` in `electron/core/windows.ts` as well. The window is painted in that colour before the page has loaded.

## Languages

Messages are in `renderer/lib/messages/`, one file per language:

```tsx
const t = useTranslate();
t('notes.words', { count: 87 });   // Words: 87
```

To add French:

1. Add `'fr'` to `locales` in `shared/settings.ts`.
2. Copy `en.ts` to `fr.ts` and translate it.
3. Add it to `messages` and `localeNames` in `renderer/lib/i18n.ts`.

The compiler reports a message that is missing in any language. The list in `shared/settings.ts` also decides which of Chromium's translations are packaged; the others are left out, which makes the app smaller.

The application menu and native dialogs are in English. Electron has no translations for its standard menu items, so a translated menu needs a label for each one in `electron/core/menu.ts`.

## Components

```bash
npm run storybook
```

A story next to a component is found by itself: `button.stories.tsx` for `button.tsx`. The toolbar switches between light and dark. Components that call `api` need the app around them, so keep those thin and put the parts worth looking at in components that take props.

## Command palette

Cmd+K or Ctrl+K opens a palette with the app's commands. Add yours to `useItems` in `renderer/components/command-palette.tsx`.
