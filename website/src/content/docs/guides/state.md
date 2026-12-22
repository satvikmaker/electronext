---
title: State
description: Keep several windows in step without a state library, and add one if you want it.
---

A desktop app has several windows, and each is a separate page with its own memory. State that lives in one page is invisible to the others. So the rule in ElectroNext is: **the main process owns the data, and pages show it.**

## Show data and keep it current

```tsx
const { data: notes, error } = useQuery(api.notes.list, { search }, api.notes.onChanged);
```

`useQuery` takes a call, its input, and optionally an event. It loads the data, loads it again when the input changes or the event arrives, and ignores answers that come back out of order. The last data stays on screen while new data loads, so lists do not flicker.

The other half is in the main process. After every change, it tells all windows:

```ts title="electron/features/notes/index.ts"
create: (note) => changed(notes.create(note)),

function changed<T>(result: T): T {
  broadcast('notes.onChanged', undefined);
  return result;
}
```

A note written in the quick capture window appears in the main window without either of them knowing about the other.

## State that belongs to one window

Use React state. For something several components share, such as which note is open, a module with `useSyncExternalStore` is enough: see [`selection.ts`](https://github.com/satvikmaker/electronext/blob/master/renderer/features/notes/selection.ts).

## Settings

`useSettings()` returns the current settings and updates in every window. Change them with `api.settings.update({ theme: 'dark' })`. See [Settings and secrets](/electronext/guides/settings-and-secrets/).

## Add Zustand

Any React state library works in the renderer, because it is a normal React app:

```bash
npm install -D zustand
```

```ts title="renderer/lib/store.ts"
import { create } from 'zustand';

export const useSidebar = create<{ open: boolean; toggle: () => void }>((set) => ({
  open: true,
  toggle: () => set(({ open }) => ({ open: !open })),
}));
```

It goes in `devDependencies` because Next.js bundles it. Only packages that must be shipped as they are belong in `dependencies`.

## Add Redux Toolkit

```bash
npm install -D @reduxjs/toolkit react-redux
```

```tsx title="renderer/lib/store.tsx"
'use client';

import { configureStore } from '@reduxjs/toolkit';
import type { ReactNode } from 'react';
import { Provider } from 'react-redux';
import { editorSlice } from './editor-slice';

const store = configureStore({ reducer: { editor: editorSlice.reducer } });

export function StoreProvider({ children }: { children: ReactNode }) {
  return <Provider store={store}>{children}</Provider>;
}
```

Then wrap `children` in `renderer/app/layout.tsx`. Each window gets its own store. To change a store from the main process, dispatch from an event:

```tsx
useEffect(() => api.notes.onChanged(() => store.dispatch(notesChanged())), []);
```
