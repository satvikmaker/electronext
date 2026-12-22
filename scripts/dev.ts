import { spawn, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import { createRequire } from 'node:module';
import path from 'node:path';
import { context } from 'esbuild';
import { electronBuild } from './build-electron.ts';

/**
 * `npm run dev`: the Next.js dev server, a watching build of the main process,
 * and Electron. The page hot-reloads; a change to the main process or the
 * preload restarts Electron.
 */

const root = path.resolve(import.meta.dirname, '..');
const require = createRequire(import.meta.url);

const url = `http://localhost:${await freePort(Number(process.env.PORT ?? 3000))}`;
const next = spawn(process.execPath, [require.resolve('next/dist/bin/next'), 'dev', 'renderer', '--port', new URL(url).port], {
  cwd: root,
  stdio: 'inherit',
});
next.on('exit', (code) => stop(code ?? 1));

let electron: ChildProcess | undefined;
let stopping = false;

await waitForServer();

const watcher = await context({
  ...electronBuild({ production: false }),
  plugins: [
    {
      name: 'restart-electron',
      setup: (build) => build.onEnd(({ errors }) => {
        if (errors.length === 0) restartElectron();
      }),
    },
  ],
});
await watcher.watch();

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

function restartElectron(): void {
  electron?.removeAllListeners('exit');
  electron?.kill();
  // Outside Electron, the package exports the path of its executable.
  const executable: string = require('electron');
  electron = spawn(executable, ['.'], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, ELECTRON_RENDERER_URL: url },
  });
  // Quitting the app ends the session.
  electron.on('exit', (code) => stop(code ?? 0));
}

function stop(code: number): void {
  if (stopping) return;
  stopping = true;
  electron?.kill();
  next.kill();
  void watcher?.dispose();
  process.exit(code);
}

/** The first free port from `port` up. */
function freePort(port: number): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', (error: NodeJS.ErrnoException) => {
      if (error.code === 'EADDRINUSE') resolve(freePort(port + 1));
      else reject(error);
    });
    server.listen(port, () => server.close(() => resolve(port)));
  });
}

async function waitForServer(): Promise<void> {
  for (;;) {
    try {
      await fetch(url);
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
  }
}
