import { mkdtemp, realpath, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { expect, test as base, _electron, type ElectronApplication, type Page } from '@playwright/test';

interface Fixtures {
  /** A fresh user data folder. Nothing here touches the profile of an installed app. */
  profile: string;
  /** Start the app with this test's profile. It is closed when the test ends. */
  launch: (...args: string[]) => Promise<ElectronApplication>;
  app: ElectronApplication;
  page: Page;
}

const root = path.resolve(import.meta.dirname, '../..');

export const test = base.extend<Fixtures>({
  profile: async ({}, use) => {
    const directory = await realpath(await mkdtemp(path.join(os.tmpdir(), 'app-test-')));
    await use(directory);
    await rm(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  },

  launch: async ({ profile }, use) => {
    const apps: ElectronApplication[] = [];
    await use(async (...args) => {
      const app = await _electron.launch({
        cwd: root,
        args: ['.', `--user-data-dir=${profile}`, ...args],
        // By default Playwright pretends that the system is light, whatever the app says.
        colorScheme: null,
      });
      apps.push(app);
      return app;
    });
    // Closing an app that a test has already closed does nothing.
    await Promise.all(apps.map((app) => app.close()));
  },

  app: async ({ launch }, use) => {
    await use(await launch());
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
