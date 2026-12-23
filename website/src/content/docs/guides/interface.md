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

Messages are in `shared/messages/`, one file per language. The page reads them with `useTranslate`:

```tsx
const t = useTranslate();
t('notes.words', { count: 87 });   // Words: 87
```

Menus, dialogs and other text of the main process come from the same files, through `t` from `electron/core/i18n.ts`. The application menu is built again when the language changes.

To add French:

1. Add `'fr'` to `locales` in `shared/settings.ts`.
2. Copy `en.ts` to `fr.ts` and translate it.
3. Add it to `messages` in `shared/messages/index.ts` and to `localeNames` in `renderer/lib/i18n.ts`.

The compiler reports a message that is missing in any language. The list in `shared/settings.ts` also decides which of Chromium's translations are packaged; the others are left out, which makes the app smaller.

On Windows and Linux, the spelling checker uses the dictionary of the system's language, and that of the app's language if it is another one. On macOS, the system decides.

## Components

```bash
npm run storybook
```

A story next to a component is found by itself: `button.stories.tsx` for `button.tsx`. The toolbar switches between light and dark. Components that call `api` need the app around them, so keep those thin and put the parts worth looking at in components that take props.

## Command palette

Cmd+K or Ctrl+K opens a palette with the app's commands. Add yours to `useItems` in `renderer/components/command-palette.tsx`.
