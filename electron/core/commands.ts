import type { AppCommand } from '../../shared/contract.ts';
import { sendTo } from './ipc.ts';
import { getWindow, openWindow } from './windows.ts';

let pending: AppCommand | null = null;
let isReady = false;

/**
 * Carry out a command from a menu, deep link or file in the main window.
 * A command that arrives before the page is ready waits for `takeCommand`.
 */
export function runCommand(command: AppCommand): void {
  const existing = getWindow('main');
  if (!existing) isReady = false;
  const window = openWindow('main');
  if (isReady) sendTo(window, 'app.onCommand', command);
  else pending = command;
}

/** Called when the main window's page is listening. */
export function takeCommand(): AppCommand | null {
  isReady = true;
  const command = pending;
  pending = null;
  return command;
}
