---
title: Workers
description: Move slow work off the main process so that windows keep responding.
---

The main process handles every window. If it spends a second reading files, no window can be moved, resized or closed for that second. Anything that takes longer than a few milliseconds belongs in a worker.

## Add a worker

Describe what goes in, what is reported on the way and what comes out:

```ts title="electron/core/workers.ts"
export interface Workers {
  'hash-files': {
    input: { paths: string[] };
    progress: { done: number };
    output: Record<string, string>;
  };
}
```

Write it as a file with the same name:

```ts title="electron/workers/hash-files.ts"
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { parentPort, workerData } from 'node:worker_threads';
import type { WorkerMessage, Workers } from '../core/workers.ts';

type Spec = Workers['hash-files'];

const post = (message: WorkerMessage<'hash-files'>) => parentPort!.postMessage(message);

async function run({ paths }: Spec['input']): Promise<void> {
  const hashes: Spec['output'] = {};
  for (const [index, file] of paths.entries()) {
    hashes[file] = createHash('sha256').update(await readFile(file)).digest('hex');
    post({ type: 'progress', value: { done: index + 1 } });
  }
  post({ type: 'done', value: hashes });
}

void run(workerData);
```

Add it to the entry points, so that it is built:

```ts title="scripts/build-electron.ts"
entryPoints: {
  main: 'electron/main.ts',
  preload: 'electron/preload.ts',
  'workers/hash-files': 'electron/workers/hash-files.ts',
},
```

The build output is CommonJS, which has no top-level `await`. That is why the work is in a function.

## Run it

```ts
const hashes = await runWorker('hash-files', { paths }, ({ done }) =>
  sendTo(window, 'files.onHashProgress', { done }),
);
```

An error in the worker rejects the promise. A worker that ends without an answer does too, so a caller never waits forever.
