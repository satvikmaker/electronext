---
title: Calls and events
description: Let the page use the main process, with types on both sides and validated input.
---

A **call** is a question from the page that the main process answers. An **event** is a message from the main process to its windows.

## Add a call

Say the page has a report, and people should be able to save it as a file.

### 1. Describe it

```ts title="shared/contract.ts"
export const contract = {
  // …
  files: {
    /** Ask where to save the text. False if the user cancelled. */
    saveText: call(z.object({ name: z.string().max(200), text: z.string() })).returns<boolean>(),
  },
} as const;
```

The input is a Zod schema because it is checked while the app runs. The output is only a type: it comes from your own code.

### 2. Implement it

```ts title="electron/features/files.ts"
import { writeFile } from 'node:fs/promises';
import { dialog } from 'electron';
import { implement } from '../core/ipc.ts';

export function startFiles(): void {
  implement('files', {
    saveText: async ({ name, text }, { window }) => {
      const { canceled, filePath } = await dialog.showSaveDialog(window, { defaultPath: name });
      if (canceled) return false;
      await writeFile(filePath, text);
      return true;
    },
  });
}
```

The second argument holds the window the call came from. Then call `startFiles()` in `electron/main.ts`, next to `startApp()`.

### 3. Use it

```tsx
import { api } from '@/lib/api';

const saved = await api.files.saveText({ name: 'report.csv', text });
```

Restarting is not needed: `npm run dev` rebuilds the main process and starts Electron again when you save.

:::tip[Let the main process ask]
The page passes a suggested name, not a path. If a call accepted a path, a script that got into the page could write anywhere. Open the dialog in the main process and use what the user picked.
:::

## Add an event

Describe it with a name that starts with `on`:

```ts title="shared/contract.ts"
downloads: {
  onProgress: event<{ percent: number }>(),
},
```

Send it to every window, or to one:

```ts
import { broadcast, sendTo } from '../core/ipc.ts';

broadcast('downloads.onProgress', { percent: 40 });
sendTo(window, 'downloads.onProgress', { percent: 40 });
```

Subscribing returns the function that unsubscribes, which is what an effect wants:

```tsx
useEffect(() => api.downloads.onProgress((progress) => setPercent(progress.percent)), []);
```

## Errors

Throw an `IpcError` when the page should be able to tell what went wrong:

```ts
throw new IpcError('NOT_FOUND', `There is no note ${id}`);
```

It arrives with its code intact:

```ts
try {
  await api.notes.get(id);
} catch (error) {
  if (error instanceof IpcError && error.code === 'NOT_FOUND') showMissing();
}
```

| Code | Meaning |
| --- | --- |
| `INVALID_INPUT` | The input does not match the schema. The message says where |
| `NOT_FOUND` | The call, or the thing it asked for, does not exist |
| `UNAVAILABLE` | The system cannot do this now, such as a keychain that is missing |
| `FORBIDDEN` | The caller is not one of the app's pages, or may not do this |
| `INTERNAL` | Any other error. It is also written to the log |

If nothing catches a failed call, the app shows a notice with the message and logs it. That makes `void api.settings.update(change)` safe to write: a failure is never silent.

## What the compiler catches

- a call in the contract that nothing implements
- a handler that returns the wrong type, or one for a call that does not exist
- an input with a missing, extra or `undefined` field
- a call named `on…`, or an event that is not

These are covered by [a test of the types themselves](https://github.com/satvikmaker/electronext/blob/master/tests/unit/ipc-types.test.ts).
