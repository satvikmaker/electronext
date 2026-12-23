import { spawn } from 'node:child_process';
import { existsSync, lstatSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium, type Browser } from '@playwright/test';

/**
 * Measure packaged Electron apps from the outside, so that every app is
 * measured in the same way whatever it is made with:
 *
 *   node bench/measure.ts name=path/to/project [name=path/to/project …]
 *
 * Each project must have been packaged with electron-builder. See
 * .github/workflows/bench.yml for the exact steps.
 */

const launches = 15;

interface Result {
  /** The app on disk, and the installer that people download. */
  appBytes: number;
  installerBytes: number;
  /** Everything that is not Electron itself: the app.asar and what is next to it. */
  ownBytes: number;
  /** From starting the process to the first text or image on screen, in ms, per launch. */
  firstPaint: number[];
  /** The same for the very first launch, when there is no user data and nothing is cached. */
  firstLaunch: number[];
  /** Memory of all processes 3 s after the first paint. Linux only, where shared pages can be counted once. */
  memoryBytes: number[];
}

const apps: { name: string; executable: string; profile: string }[] = [];
const results: Record<string, Result> = {};
for (const argument of process.argv.slice(2)) {
  const [name = '', folder = ''] = argument.split('=');
  const { executable, sizes } = locate(path.resolve(folder));
  apps.push({ name, executable, profile: newProfile() });
  results[name] = { ...sizes, firstPaint: [], firstLaunch: [], memoryBytes: [] };
}

// The first three rounds fill the caches of the system and of Chromium, and are not
// counted. The apps take turns, so that a slow spell of the machine hits all of them.
for (let round = -2; round <= launches; round += 1) {
  for (const { name, executable, profile } of apps) {
    const usual = await launch(executable, profile, { withMemory: true });
    const empty = newProfile();
    const first = await launch(executable, empty, { withMemory: false });
    remove(empty);
    console.error(`Round ${round}, ${name}: ${Math.round(usual.firstPaint)} ms, first launch ${Math.round(first.firstPaint)} ms`);
    if (round <= 0) continue;
    results[name]?.firstPaint.push(usual.firstPaint);
    results[name]?.firstLaunch.push(first.firstPaint);
    if (usual.memory) results[name]?.memoryBytes.push(usual.memory);
  }
}
apps.forEach(({ profile }) => remove(profile));

const report = {
  date: new Date().toISOString().slice(0, 10),
  system: `${os.platform()} ${os.release()} ${os.arch()}`,
  processor: os.cpus()[0]?.model.trim(),
  cores: os.cpus().length,
  launches,
  results,
};
writeFileSync(`bench-${process.platform}.json`, `${JSON.stringify(report, null, 2)}\n`);
console.log(toTable());

function newProfile(): string {
  return mkdtempSync(path.join(os.tmpdir(), 'bench-'));
}

function remove(profile: string): void {
  rmSync(profile, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
}

/** Start the app and wait for its first contentful paint. */
async function launch(executable: string, profile: string, { withMemory }: { withMemory: boolean }): Promise<{ firstPaint: number; memory: number }> {
  const flags = [`--user-data-dir=${profile}`, '--remote-debugging-port=0'];
  if (process.platform === 'linux') flags.push('--no-sandbox');
  const started = Date.now();
  const app = spawn(executable, flags);
  let output = '';
  app.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()));
  const exited = new Promise<true>((resolve) => {
    app.once('exit', () => resolve(true));
  });
  const measure = async () => {
    const browser = await chromium.connectOverCDP(await devToolsAddress(() => output));
    const paintedAt = await waitForPaint(browser);
    let memory = 0;
    if (withMemory && process.platform === 'linux') {
      await sleep(3_000);
      memory = memoryOf(app.pid!);
    }
    await browser.close();
    return { firstPaint: paintedAt - started, memory };
  };
  const failure = async (reason: Promise<unknown>, what: string): Promise<never> => {
    await reason;
    throw new Error(`${executable} ${what}. It wrote:\n${output}`);
  };
  try {
    // Without a limit, one app that hangs would hold up the benchmark for hours.
    return await Promise.race([
      measure(),
      failure(exited, 'exited too early'),
      failure(sleep(60_000, null, { ref: false }), 'showed nothing for a minute'),
    ]);
  } finally {
    app.kill();
    if (!(await Promise.race([exited, sleep(10_000, false, { ref: false })]))) {
      console.error(`${executable} did not quit when asked, so it was killed. It wrote:\n${output}`);
      app.kill('SIGKILL');
      await exited;
    }
  }
}

/** Chromium writes the address to the standard error output once it listens. */
async function devToolsAddress(output: () => string): Promise<string> {
  for (;;) {
    const address = /DevTools listening on (ws:\/\/\S+)/.exec(output())?.[1];
    if (address) return address;
    await sleep(5);
  }
}

/** The time of the first paint of the app's own page. A splash screen does not count. */
async function waitForPaint(browser: Browser): Promise<number> {
  const pages = () => browser.contexts().flatMap((context) => context.pages());
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    for (const page of pages()) {
      if (!page.url().startsWith('app:')) continue;
      const time = await page
        .evaluate(() => {
          const [paint] = performance.getEntriesByName('first-contentful-paint');
          return paint ? performance.timeOrigin + paint.startTime : 0;
        })
        // The page may be navigating.
        .catch(() => 0);
      if (time) return time;
    }
    await sleep(10);
  }
  throw new Error(`Nothing was painted. Pages: ${pages().map((page) => page.url()).join(', ')}`);
}

/** Proportional set size of a process and its descendants. */
function memoryOf(pid: number): number {
  const children = new Map<number, number[]>();
  for (const entry of readdirSync('/proc').filter((name) => /^\d+$/.test(name))) {
    try {
      const parent = Number(readFileSync(`/proc/${entry}/stat`, 'utf8').split(') ')[1]?.split(' ')[1]);
      children.set(parent, [...(children.get(parent) ?? []), Number(entry)]);
    } catch {
      // The process ended while the list was being read.
    }
  }
  const tree = [pid];
  for (const process of tree) tree.push(...(children.get(process) ?? []));
  const kilobytes = tree.map((process) => Number(/^Pss:\s+(\d+)/m.exec(readFileSync(`/proc/${process}/smaps_rollup`, 'utf8'))?.[1]));
  return kilobytes.reduce((sum, value) => sum + value, 0) * 1024;
}

function locate(project: string) {
  const release = ['release', 'dist'].map((name) => path.join(project, name)).find((folder) => existsSync(folder) && unpacked(folder));
  if (!release) throw new Error(`${project} has not been packaged`);
  const folder = path.join(release, unpacked(release)!);
  const bundle = readdirSync(folder).find((name) => name.endsWith('.app'));
  const app = bundle ? path.join(folder, bundle) : folder;
  const resources = bundle ? path.join(app, 'Contents/Resources') : path.join(app, 'resources');
  const installer = readdirSync(release).find((name) => /\.(dmg|AppImage|exe)$/.test(name));

  return {
    executable: bundle ? path.join(app, 'Contents/MacOS', path.basename(bundle, '.app')) : findExecutable(folder),
    sizes: {
      appBytes: sizeOf(app),
      installerBytes: installer ? sizeOf(path.join(release, installer)) : 0,
      ownBytes: readdirSync(resources).filter((name) => name.startsWith('app.asar')).reduce((sum, name) => sum + sizeOf(path.join(resources, name)), 0),
    },
  };
}

function unpacked(release: string): string | undefined {
  return readdirSync(release).find((name) => (process.platform === 'darwin' ? /^mac/ : /unpacked$/).test(name));
}

function findExecutable(folder: string): string {
  const helpers = /^(chrome-sandbox|chrome_crashpad_handler)$|\.so|elevate/;
  const file = readdirSync(folder).find((name) => {
    if (helpers.test(name) || lstatSync(path.join(folder, name)).isDirectory()) return false;
    return process.platform === 'win32' ? name.endsWith('.exe') : (lstatSync(path.join(folder, name)).mode & 0o111) !== 0 && !name.includes('.');
  });
  if (!file) throw new Error(`No executable in ${folder}`);
  return path.join(folder, file);
}

function sizeOf(file: string): number {
  const stats = lstatSync(file);
  if (!stats.isDirectory()) return stats.size;
  return readdirSync(file).reduce((sum, name) => sum + sizeOf(path.join(file, name)), 0);
}

function median(values: number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

function range(times: number[]): string {
  return `${Math.round(median(times))} ms (${Math.round(Math.min(...times))}–${Math.round(Math.max(...times))})`;
}

function mb(bytes: number): string {
  return bytes ? `${(bytes / 1e6).toFixed(1)} MB` : '–';
}

function toTable(): string {
  const rows = Object.entries(results).map(([name, result]) => {
    const sizes = [result.installerBytes, result.appBytes, result.ownBytes].map(mb).join(' | ');
    return `| ${name} | ${sizes} | ${range(result.firstPaint)} | ${range(result.firstLaunch)} | ${mb(median(result.memoryBytes))} |`;
  });
  return [
    `${report.date}, ${report.processor}, ${report.system}, median of ${launches} launches`,
    '',
    '| App | Installer | Installed | Own files | First paint | First launch | Memory |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...rows,
  ].join('\n');
}
