import type { BrowserWindow } from 'electron';
import type { AppCommand } from '../../shared/contract.ts';
import { sendTo } from './ipc.ts';
import { openWindow } from './windows.ts';

let pending: AppCommand | null = null;
let listening: string | null = null;

/** Another window or, after a crash, another process means another page. */
function pageIn({ webContents }: BrowserWindow): string {
  return `${webContents.id}/${webContents.getOSProcessId()}`;
}

/**
 * Carry out a command from a menu, deep link or file in the main window.
 * A command that arrives before the page is ready waits for `takeCommand`.
 */
export function runCommand(command: AppCommand): void {
  const window = openWindow('main');
  if (pageIn(window) === listening) sendTo(window, 'app.onCommand', command);
  else pending = command;
}

/** Called when the page in the main window is listening. */
export function takeCommand(window: BrowserWindow): AppCommand | null {
  listening = pageIn(window);
  const command = pending;
  pending = null;
  return command;
}
