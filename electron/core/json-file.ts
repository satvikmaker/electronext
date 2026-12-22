import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { z } from 'zod';

/**
 * A small JSON file with a schema.
 *
 * Writes go to a temporary file that is renamed into place, so a crash cannot
 * leave half a file behind. A file that is unreadable anyway is kept next to the
 * original as `<name>.corrupt` and replaced by the defaults: a bad settings file
 * must not stop the app from starting, and must not be thrown away either.
 */
export class JsonFile<T> {
  #file: string;
  #value: T;

  constructor(file: string, schema: z.ZodType<T>, fallback: T, onCorrupt: (error: unknown) => void) {
    this.#file = file;
    this.#value = fallback;

    let contents: string;
    try {
      contents = readFileSync(file, 'utf8');
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return;
      throw error;
    }

    try {
      this.#value = schema.parse(JSON.parse(contents));
    } catch (error) {
      renameSync(file, `${file}.corrupt`);
      onCorrupt(error);
    }
  }

  get value(): Readonly<T> {
    return this.#value;
  }

  set(value: T): void {
    mkdirSync(path.dirname(this.#file), { recursive: true });
    const temporary = `${this.#file}.tmp`;
    writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 });
    renameSync(temporary, this.#file);
    this.#value = value;
  }
}
