import type { AppCommand } from '../../shared/contract.ts';
import { sendTo } from './ipc.ts';
import { openWindow } from './windows.ts';

let waiting: AppCommand[] = [];

/**
 * Carry out a command from a menu, deep link or file in the main window. The page is told that
 * there is one and fetches it. A page that is still loading does so once it is ready.
 */
export function runCommand(command: AppCommand): void {
  waiting.push(command);
  sendTo(openWindow('main'), 'app.onCommand', undefined);
}

/** For the page in the main window. */
export function takeCommands(): AppCommand[] {
  const commands = waiting;
  waiting = [];
  return commands;
}
