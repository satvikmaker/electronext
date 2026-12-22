import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

/**
 * Bundle the command, and copy the app in this repository as its template. The
 * template is never edited by hand, so what people get is what CI has tested.
 */

const packageRoot = path.resolve(import.meta.dirname, '..');
const repository = path.resolve(packageRoot, '../..');
const template = path.join(packageRoot, 'template');

/** Parts of the repository that are about ElectroNext and not about an app made with it. */
const excluded = [
  /^packages\//,
  /^website\//,
  /^docs\//,
  /^bench\//,
  /^\.github\/(?!actions\/|workflows\/(ci|release)\.yml)/,
  /^(README|CHANGELOG|CONTRIBUTING|SECURITY|LICENSE)(\.md)?$/,
  // Storybook keeps one for each project, and writes it when it first runs there.
  /^\.storybook\/storybook\.lock$/,
];

rmSync(template, { recursive: true, force: true });
const tracked = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
  cwd: repository,
  encoding: 'utf8',
}).split('\0');

for (const file of tracked) {
  if (!file || excluded.some((pattern) => pattern.test(file))) continue;
  const target = path.join(template, 'app', file === '.gitignore' ? '_gitignore' : file);
  mkdirSync(path.dirname(target), { recursive: true });
  cpSync(path.join(repository, file), target);
}
cpSync(path.join(packageRoot, 'blank'), path.join(template, 'blank'), { recursive: true });
cpSync(path.join(packageRoot, 'app-readme.md'), path.join(template, 'app', 'README.md'));

await build({
  entryPoints: [path.join(packageRoot, 'src/index.ts')],
  outfile: path.join(packageRoot, 'dist/index.js'),
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  banner: { js: '#!/usr/bin/env node' },
  minifySyntax: true,
});
