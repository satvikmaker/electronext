import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { parentPort, workerData } from 'node:worker_threads';
import { maxBodyLength, maxTitleLength, noteExtensions } from '../../shared/notes.ts';
import type { WorkerMessage, Workers } from '../core/workers.ts';

type Spec = Workers['read-notes'];

const extensions = new Set(noteExtensions.map((extension) => `.${extension}`));

function post(message: WorkerMessage<'read-notes'>): void {
  parentPort?.postMessage(message);
}

async function findFiles(target: string): Promise<string[]> {
  if ((await stat(target)).isDirectory()) {
    const entries = await readdir(target, { recursive: true, withFileTypes: true });
    return entries
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => path.join(entry.parentPath, entry.name))
      .filter(isNote);
  }
  return isNote(target) ? [target] : [];
}

function isNote(file: string): boolean {
  return extensions.has(path.extname(file).toLowerCase());
}

/** A leading `# Heading` becomes the title, unless it is too long. Otherwise the file name does. */
function parse(file: string, text: string): Spec['output'][number] {
  const heading = /^\uFEFF?#[ \t]+(.+)(?:\r?\n)*/.exec(text);
  const title = heading?.[1]?.trim();
  if (!heading || !title || title.length > maxTitleLength) {
    return { title: path.basename(file, path.extname(file)), body: text };
  }
  return { title, body: text.slice(heading[0].length) };
}

async function run({ paths }: Spec['input']): Promise<Spec['output']> {
  const files = (await Promise.all(paths.map(findFiles))).flat();
  const notes: Spec['output'] = [];
  for (const [index, file] of files.entries()) {
    // Text never has more characters than bytes, so whatever passes here fits in a note.
    if ((await stat(file)).size <= maxBodyLength) notes.push(parse(file, await readFile(file, 'utf8')));
    if (index % 25 === 0) post({ type: 'progress', value: { done: index, total: files.length } });
  }
  // Files over the limit were left out, so report the notes and not the files.
  post({ type: 'progress', value: { done: notes.length, total: notes.length } });
  return notes;
}

// A rejection here surfaces as the worker's `error` event.
void run(workerData).then((value) => post({ type: 'done', value }));
