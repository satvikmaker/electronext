import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { chromium, expect, test, type Page } from '@playwright/test';
import { appConfig } from '../../app.config';
import { untilReady } from './app';

/**
 * What only goes wrong once the app is packaged: files missing from the
 * archive, the native SQLite binary, and the fuses. The fuses switch off the
 * inspector that Playwright normally uses, so these tests connect to the page
 * through Chromium's debugging port.
 */

const release = path.resolve('release');
/** Empty until the app is packaged. The tests are skipped then. */
const executable = findExecutable() ?? '';
test.skip(!executable, 'Run `npm run pack` first');

function findExecutable(): string | undefined {
  // An installer for another kind of processor leaves its own folder beside this one.
  const arch = process.arch === 'x64' ? '' : `-${process.arch}`;
  const paths: Partial<Record<NodeJS.Platform, string>> = {
    darwin: `mac${arch}/${appConfig.name}.app/Contents/MacOS/${appConfig.name}`,
    win32: `win${arch}-unpacked/${appConfig.name}.exe`,
    linux: `linux${arch}-unpacked/${appConfig.slug}`,
  };
  const file = path.join(release, paths[process.platform] ?? '');
  return existsSync(file) ? file : undefined;
}

async function withPackagedApp(use: (page: Page) => Promise<void>) {
  const profile = await mkdtemp(path.join(os.tmpdir(), 'app-packaged-'));
  const app = spawn(executable, [`--user-data-dir=${profile}`, '--remote-debugging-port=0', ...(process.env.CI && process.platform === 'linux' ? ['--no-sandbox'] : [])]);
  try {
    const endpoint = await new Promise<string>((resolve, reject) => {
      let output = '';
      app.stderr.on('data', (chunk: Buffer) => {
        output += chunk.toString();
        const match = /DevTools listening on (ws:\/\/\S+)/.exec(output);
        if (match?.[1]) resolve(match[1]);
      });
      app.once('exit', (code) => reject(new Error(`The app exited with code ${code}:\n${output}`)));
    });
    const browser = await chromium.connectOverCDP(endpoint);
    const [context] = browser.contexts();
    if (!context) throw new Error('Chromium has no default browser context');
    await use(context.pages()[0] ?? (await context.waitForEvent('page')));
    await browser.close();
  } finally {
    const exited = new Promise((resolve) => app.once('exit', resolve));
    app.kill();
    await exited;
    await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}

test('the packaged app starts, stores data and is sandboxed', async () => {
  await withPackagedApp(async (page) => {
    await expect(page).toHaveURL('app://local/');
    await untilReady(page);
    // #region example
    await page.getByRole('button', { name: 'New note' }).click();
    await page.getByLabel('Title').fill('Packaged');
    await expect(page.getByRole('option', { name: /Packaged/ })).toBeVisible();
    // #endregion
    expect(await page.evaluate(() => typeof process)).toBe('undefined');
    const info = await page.evaluate(() => window.bridge?.invoke('app.info', undefined));
    expect(info).toMatchObject({ ok: true, data: { name: appConfig.name } });
  });
});

test('the signature matches the app', () => {
  test.skip(process.platform !== 'darwin', 'Only macOS refuses to start an app over this');
  // GitHub's Macs start it anyway, so that the app opens there proves nothing.
  const { status, stderr } = spawnSync('codesign', ['--verify', '--deep', '--strict', path.resolve(executable, '../../..')], { encoding: 'utf8' });
  expect(status, stderr).toBe(0);
});

test('the executable cannot be used as Node.js', async () => {
  const output = await new Promise<string>((resolve) => {
    const child = spawn(executable, ['-e', 'console.log("ran as node")', `--user-data-dir=${path.join(os.tmpdir(), 'app-fuse-test')}`], {
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
    });
    let text = '';
    child.stdout.on('data', (chunk: Buffer) => (text += chunk.toString()));
    child.once('exit', () => resolve(text));
    setTimeout(() => child.kill(), 4_000);
  });
  expect(output).not.toContain('ran as node');
});
