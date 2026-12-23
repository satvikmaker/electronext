import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { createProject, isEmpty, type Project } from '../src/create.ts';
import { allFeatures, features } from '../src/features.ts';
import { checkId, checkName, checkRepository, toSlug, toTitle } from '../src/names.ts';
import { resolveRegions } from '../src/regions.ts';

const packageRoot = path.resolve(import.meta.dirname, '..');
const template = path.join(packageRoot, 'template');
const directory = mkdtempSync(path.join(os.tmpdir(), 'create-electronext-'));
before(() => execFileSync('node', ['scripts/build.ts'], { cwd: packageRoot }));
after(() => rmSync(directory, { recursive: true, force: true }));

let count = 0;
function create(options: Partial<Project> = {}): string {
  const project = { directory: path.join(directory, String(++count)), name: 'Test App', id: 'com.test.app', repository: 'octocat/test-app', features: allFeatures, ...options };
  createProject(project, template);
  return project.directory;
}

const read = (...parts: string[]) => readFileSync(path.join(...parts), 'utf8');
const sources = (root: string) =>
  readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((file) => /\.(ts|tsx|mjs|css|json|yml|sql)$/.test(file) && file !== 'package-lock.json');

/** Every subset of the features. */
const combinations = Array.from({ length: 2 ** allFeatures.length }, (_, bits) =>
  allFeatures.filter((_feature, index) => bits & (1 << index)),
);

for (const chosen of combinations) {
  test(`with ${chosen.join(', ') || 'nothing'}: complete, and no trace of what was left out`, () => {
    const root = create({ features: chosen });
    const { dependencies = {}, devDependencies }: Record<string, Record<string, string>> = JSON.parse(read(root, 'package.json'));
    const installed = { ...dependencies, ...devDependencies, node: '' };

    for (const file of sources(root)) {
      const text = read(root, file);
      assert.doesNotMatch(text, /#(end)?region/, file);
      for (const [, specifier = ''] of text.matchAll(/(?:\bfrom |^import |\bimport\()'([^'\n]+)'/gm)) {
        if (/^(\.|@\/)/.test(specifier)) {
          const base = specifier.startsWith('@/') ? path.join(root, 'renderer', specifier.slice(2)) : path.join(root, path.dirname(file), specifier);
          assert.ok(['', '.ts', '.tsx'].some((extension) => existsSync(base + extension)), `${file} imports ${specifier}`);
        } else {
          const name = specifier.replace(/^node:.*/, 'node').split('/').slice(0, specifier.startsWith('@') ? 2 : 1).join('/');
          assert.ok(name in installed, `${file} imports ${specifier}`);
        }
      }
    }
    for (const feature of allFeatures.filter((name) => !chosen.includes(name))) {
      for (const file of features[feature].files) assert.ok(!existsSync(path.join(root, file)), file);
      for (const file of [...sources(root), '.oxlintrc.json', 'AGENTS.md', 'README.md']) {
        for (const name of features[feature].packages) {
          assert.ok(!new RegExp(`(^|[^\\w/-])${name}([^\\w/-]|$)`).test(read(root, file)), `${file} mentions ${name}`);
        }
      }
    }
  });
}

test('the project carries its own identity', () => {
  const root = create({ name: "Zoë's Café", id: 'com.zoe.cafe', repository: 'zoe/cafe-app' });
  const config = read(root, 'app.config.ts');
  assert.match(config, /name: 'Zoë\\'s Café',/);
  assert.match(config, /id: 'com\.zoe\.cafe',/);
  assert.match(config, /slug: 'zoe-s-cafe',/);
  assert.match(config, /repository: \{ owner: 'zoe', name: 'cafe-app' \},/);

  const manifest: Record<string, unknown> = JSON.parse(read(root, 'package.json'));
  assert.equal(manifest.name, 'zoe-s-cafe');
  assert.equal(manifest.version, '0.1.0');
  for (const field of ['repository', 'homepage', 'author', 'license']) assert.equal(manifest[field], undefined);
  assert.equal(manifest.private, true);
  assert.match(read(root, 'README.md'), /^# Zoë's Café/);
  assert.match(read(root, '.gitignore'), /node_modules/);

  for (const file of [...sources(root), '.oxlintrc.json', 'AGENTS.md']) {
    assert.doesNotMatch(read(root, file), /satvikmaker|Satvik|electronext:|#(end)?region/i, file);
  }
  assert.doesNotMatch(read(root, '.oxlintrc.json'), /website|packages/);
  assert.match(read(create({ name: 'Cash $& Co $$' }), 'README.md'), /^# Cash \$& Co \$\$/);
});

test('regions', () => {
  const source = 'a\n// #region x\nb\n// #endregion\nc\n{/* #region y */}\nd\n{/* #endregion */}\n# #region z\ne\n# #endregion';
  assert.equal(resolveRegions(source, (feature) => feature === 'x'), 'a\nb\nc');
  assert.equal(resolveRegions('a\n<!-- #region x -->\nb\n<!-- #endregion -->', () => true), 'a\nb');
  assert.throws(() => resolveRegions('// #region x', () => true), /never closed/);
  assert.throws(() => resolveRegions('// #endregion', () => true), /without/);
  assert.throws(() => resolveRegions('// #region x\n// #region y', () => true), /inside/);
});

test('names', () => {
  assert.equal(toSlug('  My App! 2 '), 'my-app-2');
  assert.equal(toSlug('Éclair'), 'eclair');
  assert.equal(toSlug('3D Viewer'), 'app-3d-viewer');
  assert.equal(toTitle('my-cool_app'), 'My Cool App');
  assert.ok(checkName('日本'));
  assert.ok(checkName('a/b'));
  assert.equal(checkName('Notes'), undefined);
  assert.ok(checkId('app'));
  assert.equal(checkId('com.example.my-app'), undefined);
  assert.ok(checkRepository('nope'));
  assert.equal(checkRepository('octocat/hello.world'), undefined);
});

test('a folder with only a git repository counts as empty', () => {
  const root = mkdtempSync(path.join(directory, 'empty-'));
  assert.ok(isEmpty(root));
  execFileSync('git', ['init', '--quiet'], { cwd: root });
  assert.ok(isEmpty(root));
  writeFileSync(path.join(root, 'notes.txt'), '');
  assert.ok(!isEmpty(root));
  assert.ok(!isEmpty(path.join(root, 'notes.txt')), 'a file is in the way');
});

test('the command creates a project without asking when there is no terminal', () => {
  const run = (...args: string[]) => spawnSync('node', [path.join(packageRoot, 'bin.js'), ...args], { cwd: directory, encoding: 'utf8' });

  const { status, stdout } = run('from-cli', '--blank', '--no-updater', '--no-install', '--no-git');
  assert.equal(status, 0, stdout);
  assert.match(read(directory, 'from-cli', 'app.config.ts'), /name: 'From Cli',/);
  assert.ok(!existsSync(path.join(directory, 'from-cli', 'electron/features/updater.ts')));
  assert.ok(!existsSync(path.join(directory, 'from-cli', '.git')));

  assert.equal(run('with-git', '--no-install').status, 0);
  const branch = read(directory, 'with-git', '.git/HEAD').trim().replace('ref: refs/heads/', '');
  assert.ok(read(directory, 'with-git', '.github/workflows/ci.yml').includes(`branches: [${branch}]`), 'CI runs on the branch that git starts with');

  // pnpm hands on the `--` that npm takes out.
  const quoted = run('3d viewer', '--', '--blank', '--no-install', '--no-git');
  assert.match(quoted.stdout, /cd "3d viewer"/);
  assert.match(read(directory, '3d viewer', 'app.config.ts'), /name: '3d Viewer',/);
  assert.ok(!existsSync(path.join(directory, '3d viewer', 'electron/features/notes')));

  const again = run('from-cli', '--no-install');
  assert.equal(again.status, 1);
  assert.match(again.stdout, /not empty/);
  assert.equal(run('x', '--id', 'nope').status, 1);
  assert.equal(run('--nonsense').status, 1);
  assert.match(run('--help').stdout, /--blank/);
});
