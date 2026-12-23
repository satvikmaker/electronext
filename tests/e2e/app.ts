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
    await use(await firstPage(app));
  },
});

export async function firstPage(app: ElectronApplication): Promise<Page> {
  const page = await app.firstWindow();
  await untilReady(page);
  return page;
}

/** The window opens before React has taken over the page, which marks the elements and then runs its effects. */
export async function untilReady(page: Page): Promise<void> {
  await page.waitForFunction(() => Object.keys(document.body).some((key) => key.startsWith('__react')));
  // Chromium can hold an idle callback back for as long as it likes, so there is a limit.
  await page.evaluate(() => new Promise((resolve) => requestIdleCallback(resolve, { timeout: 1_000 })));
}

export { expect };
