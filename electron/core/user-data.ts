import path from 'node:path';
import { app } from 'electron';
import type { z } from 'zod';
import { JsonFile } from './json-file.ts';
import log from './log.ts';

/** Open a JSON file in the user data folder. A damaged one is logged and starts again from the fallback. */
export function openUserData<T>(name: string, schema: z.ZodType<T>, fallback: T): JsonFile<T> {
  return new JsonFile(path.join(app.getPath('userData'), name), schema, fallback, (error) =>
    log.error(`${name} was unreadable and has been reset:`, error),
  );
}
