import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { app, dialog, globalShortcut, type BrowserWindow } from 'electron';
import type { ImportProgress } from '../../../shared/contract.ts';
import { noteExtensions } from '../../../shared/notes.ts';
import { assertChosen } from '../../core/chosen-files.ts';
import { runCommand } from '../../core/commands.ts';
import { openDatabase } from '../../core/database.ts';
import { broadcast, implement, sendTo } from '../../core/ipc.ts';
import log from '../../core/log.ts';
import { getWindow, openWindow } from '../../core/windows.ts';
import { runWorker } from '../../core/workers.ts';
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
        defaultPath: `${note.title.replace(/[\\/:*?"<>|]/g, '-') || 'Untitled'}.md`,
        filters: [{ name: 'Markdown', extensions: ['md'] }],
      });
      if (canceled) return false;
      await writeFile(filePath, `# ${note.title}\n\n${note.body}`);
      return true;
    },

    import: async ({ paths }, { window }) => {
      if (paths) assertChosen(paths);
      const chosen = paths ?? (await chooseNotes(window));
      if (chosen.length === 0) return 0;
      const report = (progress: ImportProgress | null) => sendTo(window, 'notes.onImportProgress', progress);
      try {
        const found = await runWorker('read-notes', { paths: chosen }, report);
        if (found.tooLarge.length > 0) log.warn('Too large to import:', found.tooLarge);
        const count = changed(notes().createMany(found.notes));
        report({ done: count, total: count });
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
  const { notes: [note] } = await runWorker('read-notes', { paths: [path.resolve(file)] }, () => {});
  if (!note) throw new Error('It is too large, or it is not a note');
  const { id } = changed(notes().create(note));
  runCommand({ type: 'open-note', id });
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
    filters: [{ name: 'Notes', extensions: noteExtensions }],
  });
  return filePaths;
}
