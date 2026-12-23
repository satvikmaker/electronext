import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { electronDir } from './env.ts';
// #region example
import type { ImportProgress, NewNote } from '../../shared/contract.ts';
// #endregion

/** The workers in electron/workers, with what goes in, what comes out and what is reported on the way. */
export interface Workers {
  // #region example
  'read-notes': {
    input: { paths: string[] };
    progress: ImportProgress;
    output: { notes: NewNote[]; skipped: { file: string; reason: string }[] };
  };
  // #endregion
}

export type WorkerMessage<N extends keyof Workers> =
  | { type: 'progress'; value: Workers[N]['progress'] }
  | { type: 'done'; value: Workers[N]['output'] };

/** Run a worker to completion, keeping the main process free to handle windows. */
export function runWorker<N extends keyof Workers>(
  name: N,
  input: Workers[N]['input'],
  onProgress: (value: Workers[N]['progress']) => void,
): Promise<Workers[N]['output']> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(path.join(electronDir, 'workers', `${name}.cjs`), { workerData: input });
    worker.on('message', (message: WorkerMessage<N>) => {
      if (message.type === 'progress') onProgress(message.value);
      else resolve(message.value);
    });
    worker.on('error', reject);
    // Does nothing if the worker already finished.
    worker.on('exit', (code) => reject(new Error(`The ${name} worker stopped early with code ${code}`)));
  });
}
