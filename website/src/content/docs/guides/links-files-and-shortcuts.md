---
title: Links, files and shortcuts
description: Deep links, file associations, drag and drop, and shortcuts that work in any app.
---

## Deep links

`electronext://settings` opens the app on its settings, whether it was running or not. The scheme is `protocol` in `app.config.ts`.

What a link means is decided in `electron/core/parse-deep-link.ts`, which turns a URL into a command or into `null`:

```ts
case 'invite':
  return { type: 'open-invite', code: parts[1] ?? '' };
```

Any website can open such a link, so treat it like input from a stranger: parse it strictly, and never let it change something without asking.

Test one while the app is running:

```bash
open "electronext://settings"        # macOS
xdg-open "electronext://settings"    # Linux
start electronext://settings         # Windows
```

On macOS and Linux, links only reach a packaged app, because the system reads the scheme from what was installed.

## Files opened from the system

The example registers itself for Markdown files with `fileAssociations` in `electron-builder.ts`. A file that is opened with the app reaches `open()` in `electron/main.ts`. macOS sends an event and the others pass an argument; both end up in the same place.

## Drag and drop

The page receives a `File` without a path. The preload can find the path, because the user chose the file:

```tsx
function onDrop(event: DragEvent) {
  event.preventDefault();
  const paths = Array.from(event.dataTransfer.files, (file) => bridge().pathForFile(file));
  void api.notes.import({ paths });
}
```

`pathForFile` also tells the main process that this path was chosen. A call that takes paths from the page checks it:

```ts
import { assertChosen } from '../core/chosen-files.ts';

import: async ({ paths }) => {
  assertChosen(paths);   // throws FORBIDDEN for anything the user did not drop or pick
  …
}
```

Without that check, a script in the page could name any file on the disk and read it through your call.

## Shortcuts

| Where it works | How |
| --- | --- |
| In one page | `useShortcut('f', () => …)`: Cmd+F on macOS, Ctrl+F elsewhere |
| In the whole app | `accelerator` on a menu item |
| In any app | `globalShortcut.register`, as `electron/features/notes/index.ts` does for quick capture |

A global shortcut can already belong to another app. `register` returns `false` then, so check it and tell the user.
