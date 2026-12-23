import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setImmediate as nextTurn } from 'node:timers/promises';
import { app, dialog, globalShortcut, type BrowserWindow } from 'electron';
import type { ImportProgress, NewNote } from '../../../shared/contract.ts';
import { noteExtensions } from '../../../shared/notes.ts';
import { assertChosen } from '../../core/chosen-files.ts';
import { runCommand } from '../../core/commands.ts';
import { openDatabase } from '../../core/database.ts';
import { t } from '../../core/i18n.ts';
import { broadcast, implement, sendTo } from '../../core/ipc.ts';
import log from '../../core/log.ts';
import { getWindow, openWindow } from '../../core/windows.ts';
import { runWorker } from '../../core/workers.ts';
import { toFile, toFileName } from './files.ts';
import { createNotesRepository } from './repository.ts';

const quickCaptureShortcut = 'CommandOrControl+Shift+Space';

let repository: ReturnType<typeof createNotesRepository> | undefined;

/** The first use opens the database. Opening it at startup would keep the page waiting for its files. */
function notes(): ReturnType<typeof createNotesRepository> {
  if (!repository) {
    const db = openDatabase(
      path.join(app.getPath('userData'), 'notes.db'),
      path.join(app.getAppPath(), 'electron', 'migrations'),
    );
    app.on('will-quit', () => db.close());
    repository = createNotesRepository(db);
  }
  return repository;
}

export function startNotes(): void {
  implement('notes', {
    list: ({ search }) => notes().list(search),
    get: (id) => notes().get(id),
    create: (note) => changed(notes().create(note)),
    update: (change) => changed(notes().update(change)),
    remove: (id) => changed(notes().remove(id)),

    exportFile: async (id, { window }) => {
      const note = notes().get(id);
      const { canceled, filePath } = await dialog.showSaveDialog(window, {
        defaultPath: `${toFileName(note.title) || t('notes.untitled')}.md`,
        filters: [{ name: 'Markdown', extensions: ['md'] }],
      });
      if (canceled) return false;
      await writeFile(filePath, toFile(note));
      return true;
    },

    import: async ({ paths }, { window }) => {
      if (paths) assertChosen(paths);
      const chosen = paths ?? (await chooseNotes(window));
      if (chosen.length === 0) return 0;
      const report = (progress: ImportProgress | null) => sendTo(window, 'notes.onImportProgress', progress);
      try {
        const found = await runWorker('read-notes', { paths: chosen }, report);
        if (found.skipped.length > 0) log.warn('Not imported:', found.skipped);
        const count = found.notes.length;
        await store(found.notes);
        report({ done: count, total: count, skipped: found.skipped.length });
        return count;
      } catch (error) {
        report(null);
        throw error;
      }
    },

    openQuickCapture: () => void openWindow('quick'),
  });

  const registered = globalShortcut.register(quickCaptureShortcut, toggleQuickCapture);
  if (!registered) log.warn(`${quickCaptureShortcut} is taken by another app`);
}

/** Open a Markdown file from the OS as a new note. */
export async function openNoteFile(file: string): Promise<void> {
  const { notes: [note], skipped: [problem] } = await runWorker('read-notes', { paths: [file] }, () => {});
  if (problem) throw new Error(problem.reason === 'too large' ? t('notes.tooLarge') : problem.reason);
  if (!note) throw new Error(t('notes.notANote'));
  const { id } = changed(notes().create(note));
  runCommand({ type: 'open-note', id });
}

/** In small parts, because windows do not respond while the main process writes. */
async function store(found: NewNote[]): Promise<void> {
  const size = 100;
  try {
    for (let start = 0; start < found.length; start += size) {
      notes().createMany(found.slice(start, start + size));
      await nextTurn();
    }
  } finally {
    changed(undefined);
  }
}

/** Tell every window that the notes changed, and pass the result on. */
function changed<T>(result: T): T {
  broadcast('notes.onChanged', undefined);
  return result;
}

function toggleQuickCapture(): void {
  const window = getWindow('quick');
  if (window?.isFocused()) window.close();
  else openWindow('quick');
}

async function chooseNotes(window: BrowserWindow): Promise<string[]> {
  const { filePaths } = await dialog.showOpenDialog(window, {
    // Only macOS can offer files and folders in one dialog.
    properties: ['openFile', 'multiSelections', ...(process.platform === 'darwin' ? ['openDirectory' as const] : [])],
    filters: [{ name: t('notes.list'), extensions: noteExtensions }],
  });
  return filePaths;
}
