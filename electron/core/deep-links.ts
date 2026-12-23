import path from 'node:path';
import { app } from 'electron';
import { appConfig } from '../../app.config.ts';
import { runCommand } from './commands.ts';
import { parseDeepLink } from './parse-deep-link.ts';
import log from './log.ts';

export function registerDeepLinks(): void {
  // In development the executable is Electron itself, so Windows also needs the folder to start it with.
  const [, entry] = process.argv;
  const registered =
    process.defaultApp && entry
      ? app.setAsDefaultProtocolClient(appConfig.protocol, process.execPath, [path.resolve(entry)])
      : app.setAsDefaultProtocolClient(appConfig.protocol);
  if (!registered) log.warn(`The system refused to open ${appConfig.protocol}: links with this app`);
}

export function openDeepLink(url: string): void {
  const command = parseDeepLink(url);
  if (command) runCommand(command);
  else log.warn(`Ignored an unknown link: ${url}`);
}
