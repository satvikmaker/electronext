import { rm } from 'node:fs/promises';
import path from 'node:path';
import { build, type BuildOptions } from 'esbuild';

const root = path.resolve(import.meta.dirname, '..');

/**
 * The main process, the preload and the workers, each bundled into one file.
 *
 * One file starts faster than a tree of modules read out of the asar archive,
 * and node_modules can stay out of the package. A package that loads a native
 * binary has to be shipped as it is, so it goes to `external`.
 */
export function electronBuild({ production }: { production: boolean }): BuildOptions {
  return {
    absWorkingDir: root,
    entryPoints: {
      main: 'electron/main.ts',
      preload: 'electron/preload.ts',
      // #region example
      'workers/read-notes': 'electron/workers/read-notes.ts',
      // #endregion
    },
    outdir: 'dist/electron',
    outExtension: { '.js': '.cjs' },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    external: [
      'electron',
      // #region example
      'better-sqlite3',
      // #endregion
    ],
    minify: production,
    sourcemap: production ? false : 'linked',
    logLevel: 'info',
  };
}

if (import.meta.main) {
  await rm(path.join(root, 'dist/electron'), { recursive: true, force: true });
  await build(electronBuild({ production: true }));
}
