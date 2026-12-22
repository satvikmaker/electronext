import { ipcMain } from 'electron';
import { IpcError } from '../../shared/ipc.ts';
import { isTrusted } from './ipc.ts';

/** Paths of files the user dropped on a page or picked in it. */
const chosen = new Set<string>();

/**
 * A page can send any path it likes, so a path on its own proves nothing. The
 * preload reports a path here only when it belongs to a real `File`, which a
 * script cannot make up.
 */
export function trackChosenFiles(): void {
  ipcMain.on('file-chosen', (event, file: unknown) => {
    if (isTrusted(event) && typeof file === 'string') chosen.add(file);
  });
}

/** Refuse paths the user did not choose. Each choice counts once. */
export function assertChosen(paths: string[]): void {
  if (!paths.every((file) => chosen.has(file))) {
    throw new IpcError('FORBIDDEN', 'Only files that the user chose can be opened');
  }
  for (const file of paths) chosen.delete(file);
}
