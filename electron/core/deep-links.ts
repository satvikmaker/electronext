import { app } from 'electron';
import { appConfig } from '../../app.config.ts';
import { runCommand } from './commands.ts';
import { parseDeepLink } from './parse-deep-link.ts';
import log from './log.ts';

export function registerDeepLinks(): void {
  // In development this would take the links away from the installed app. To try one there,
  // pass it on the command line: npx electron . "<protocol>://settings"
  if (!app.isPackaged) return;
  if (!app.setAsDefaultProtocolClient(appConfig.protocol)) {
    log.warn(`The system refused to open ${appConfig.protocol}: links with this app`);
  }
}

export function openDeepLink(url: string): void {
  const command = parseDeepLink(url);
  if (command) runCommand(command);
  else log.warn(`Ignored an unknown link: ${url}`);
}
