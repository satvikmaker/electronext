import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { parentPort, workerData } from 'node:worker_threads';
import type { WorkerMessage, Workers } from '../core/workers.ts';

type Spec = Workers['read-notes'];

const extensions = new Set(['.md', '.markdown', '.txt']);
const maxFileSize = 5_000_000;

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

/** A leading `# Heading` becomes the title, otherwise the file name does. */
function parse(file: string, text: string): Spec['output'][number] {
  const heading = /^\uFEFF?#[ \t]+(.+)(?:\r?\n)*/.exec(text);
  return heading?.[1]
    ? { title: heading[1].trim(), body: text.slice(heading[0].length) }
    : { title: path.basename(file, path.extname(file)), body: text };
}

async function run({ paths }: Spec['input']): Promise<Spec['output']> {
  const files = (await Promise.all(paths.map(findFiles))).flat();
  const notes: Spec['output'] = [];
  for (const [index, file] of files.entries()) {
    if ((await stat(file)).size <= maxFileSize) notes.push(parse(file, await readFile(file, 'utf8')));
    if (index % 25 === 0) post({ type: 'progress', value: { done: index, total: files.length } });
  }
  post({ type: 'progress', value: { done: files.length, total: files.length } });
  return notes;
}

// A rejection here surfaces as the worker's `error` event.
void run(workerData as Spec['input']).then((value) => post({ type: 'done', value }));
