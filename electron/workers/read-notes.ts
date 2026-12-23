import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { parentPort, workerData } from 'node:worker_threads';
import { maxBodyLength, maxTitleLength, noteExtensions } from '../../shared/notes.ts';
import type { WorkerMessage, Workers } from '../core/workers.ts';

type Spec = Workers['read-notes'];

const extensions = new Set(noteExtensions.map((extension) => `.${extension}`));
const skipped: Spec['output']['skipped'] = [];

function post(message: WorkerMessage<'read-notes'>): void {
  // Null only outside a worker, where this file never runs.
  parentPort!.postMessage(message);
}

/** Carry on without a file or folder that cannot be read, so that one of them does not stop the rest. */
function skip(file: string, problem: unknown): void {
  skipped.push({ file, reason: problem instanceof Error ? problem.message : String(problem) });
}

async function findFiles(target: string): Promise<string[]> {
  try {
    if ((await stat(target)).isDirectory()) return await findInFolder(target);
  } catch (error) {
    skip(target, error);
    return [];
  }
  return isNote(target) ? [target] : [];
}

/** Leaves out what is hidden, such as the trash of a note-taking app. */
async function findInFolder(folder: string): Promise<string[]> {
  const entries = (await readdir(folder, { withFileTypes: true })).filter(({ name }) => !name.startsWith('.'));
  const files = entries.filter((entry) => entry.isFile()).map(({ name }) => path.join(folder, name));
  const nested: string[][] = [];
  for (const entry of entries) {
    if (entry.isDirectory()) nested.push(await findFiles(path.join(folder, entry.name)));
  }
  return [...files.filter(isNote), ...nested.flat()];
}

function isNote(file: string): boolean {
  return extensions.has(path.extname(file).toLowerCase());
}

/** A leading `# Heading` becomes the title, unless it is too long. Otherwise the file name does. */
function parse(file: string, contents: string): Spec['output']['notes'][number] {
  const text = contents.replace(/^\uFEFF/, '');
  const heading = /^#[ \t]+(.+)(?:\r?\n)*/.exec(text);
  const title = heading?.[1]?.trim();
  if (!heading || !title || title.length > maxTitleLength) {
    // macOS can hand out file names with their accents taken apart.
    return { title: path.basename(file, path.extname(file)).normalize(), body: text };
  }
  return { title, body: text.slice(heading[0].length) };
}

async function run({ paths }: Spec['input']): Promise<Spec['output']> {
  // Someone can choose a folder and also a file inside it.
  const files = [...new Set((await Promise.all(paths.map(findFiles))).flat())];
  const notes: Spec['output']['notes'] = [];
  for (const [index, file] of files.entries()) {
    try {
      // Text never has more characters than bytes, so whatever passes here fits in a note.
      if ((await stat(file)).size > maxBodyLength) skip(file, 'too large');
      else notes.push(parse(file, await readFile(file, 'utf8')));
    } catch (error) {
      skip(file, error);
    }
    if (index % 25 === 0) post({ type: 'progress', value: { done: index, total: files.length } });
  }
  return { notes, skipped };
}

// A rejection here surfaces as the worker's `error` event.
void run(workerData).then((value) => post({ type: 'done', value }));
