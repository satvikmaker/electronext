import { mkdtemp, realpath, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { expect, test as base, _electron, type ElectronApplication, type Page } from '@playwright/test';

interface Fixtures {
  /** A fresh user data folder. Nothing here touches the profile of an installed app. */
  profile: string;
  app: ElectronApplication;
  page: Page;
}

const root = path.resolve(import.meta.dirname, '../..');

export function launch(profile: string, args: string[] = []): Promise<ElectronApplication> {
  return _electron.launch({ cwd: root, args: ['.', `--user-data-dir=${profile}`, ...args] });
}

export const test = base.extend<Fixtures>({
  profile: async ({}, use) => {
    const directory = await realpath(await mkdtemp(path.join(os.tmpdir(), 'app-test-')));
    await use(directory);
    await rm(directory, { recursive: true, force: true, maxRetries: 5 });
  },

  app: async ({ profile }, use) => {
    const app = await launch(profile);
    await use(app);
    await app.close();
  },

  page: async ({ app }, use) => {
    const page = await app.firstWindow();
    // The window is shown once the page has rendered with the real settings.
    const isVisible = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.isVisible());
    await expect.poll(isVisible).toBe(true);
    await use(page);
  },
});

export { expect };
