import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs, promisify, styleText } from 'node:util';
import { cancel, confirm, intro, isCancel, log, multiselect, note, outro, spinner, text } from '@clack/prompts';
import { createProject, isEmpty, type Project } from './create.ts';
import { allFeatures, features, type Feature } from './features.ts';
import { checkId, checkName, checkRepository, toSlug, toTitle } from './names.ts';

const packageRoot = path.resolve(import.meta.dirname, '..');
const { version }: { version: string } = JSON.parse(readFileSync(path.join(packageRoot, 'package.json'), 'utf8'));

const help = `
create-electronext ${version}
Create a desktop app with Electron and Next.js.

  npm create electronext@latest [folder] -- [options]

Options
  --name <name>        Name of the app                       (default: from the folder)
  --id <id>            Bundle id                             (default: com.example.<name>)
  --repo <owner/name>  GitHub repository for the releases    (default: your-name/<name>)
  --blank              Start without the notes example
  --no-updater         Leave out auto-updates
  --no-storybook       Leave out Storybook
  --no-install         Do not install the dependencies
  --no-git             Do not create a git repository
  -y, --yes            Accept the defaults and ask nothing
  -h, --help           Show this
  -v, --version        Show the version

Docs: https://satvikmaker.github.io/electronext/
`;

const { values: options, positionals } = readArguments();

if (options.help) {
  console.log(help);
} else if (options.version) {
  console.log(version);
} else {
  await main();
}

function readArguments() {
  try {
    return parseArgs({
      // npm drops the `--` before the options. pnpm hands it on, and everything after it would be a name.
      args: process.argv.slice(2).filter((argument) => argument !== '--'),
      allowPositionals: true,
      allowNegative: true,
      options: {
        name: { type: 'string' },
        id: { type: 'string' },
        repo: { type: 'string' },
        blank: { type: 'boolean' },
        updater: { type: 'boolean' },
        storybook: { type: 'boolean' },
        install: { type: 'boolean' },
        git: { type: 'boolean' },
        yes: { type: 'boolean', short: 'y' },
        help: { type: 'boolean', short: 'h' },
        version: { type: 'boolean', short: 'v' },
      },
    });
  } catch (error) {
    console.error(`${error instanceof Error ? error.message : String(error)}\n${help}`);
    process.exit(1);
  }
}

async function main(): Promise<void> {
  // Without a terminal, as in CI, there is nobody to answer.
  const ask = !options.yes && process.stdin.isTTY && process.stdout.isTTY;
  intro(styleText(['bgGreenBright', 'black'], ' ElectroNext '));

  const project = await describeProject(ask);
  const { directory } = project;
  const wantsInstall = options.install ?? (ask ? await answer(confirm({ message: 'Install the dependencies?' })) : true);

  createProject(project, path.join(packageRoot, 'template'));
  log.success(`Created ${styleText('bold', project.name)} in ${display(directory)}`);

  // The repository comes first: installing registers the pre-commit hook in it.
  const wantsGit = options.git !== false && !(await run('git', ['rev-parse', '--is-inside-work-tree'], directory)).ok;
  const hasGit = wantsGit && (await startRepository(directory));
  const isInstalled = wantsInstall && (await installDependencies(directory));
  if (hasGit) await commit(directory);

  const folder = path.relative(process.cwd(), directory);
  const steps = [folder && `cd ${/[^\w./\\-]/.test(folder) ? `"${folder}"` : folder}`, !isInstalled && 'npm install', 'npm run dev'].filter(Boolean);
  note(steps.join('\n'), 'Next', { format: (line) => styleText('cyan', line) });
  outro(`Guides: ${styleText('underline', 'https://satvikmaker.github.io/electronext/')}`);
}

async function describeProject(ask: boolean): Promise<Project> {
  const [folder] = positionals;
  const target =
    folder ??
    (ask
      ? await answer(text({ message: 'Where should the app go?', placeholder: './my-app', defaultValue: 'my-app' }))
      : 'my-app');
  const directory = path.resolve(target);
  if (!isEmpty(directory)) stop(`${display(directory)} exists and is not empty`);

  const title = toTitle(path.basename(directory));
  const name = await value({
    given: options.name,
    fallback: checkName(title) ? 'My App' : title,
    message: 'What is it called?',
    check: checkName,
    ask,
  });
  const slug = toSlug(name);
  const id = await value({
    given: options.id,
    fallback: `com.example.${slug}`,
    message: 'Bundle id? It cannot change once people have installed the app.',
    check: checkId,
    ask,
  });
  const repository = await value({
    given: options.repo,
    fallback: `your-name/${slug}`,
    message: 'GitHub repository for releases?',
    check: checkRepository,
    ask,
  });
  return { directory, name, id, repository, features: await chooseFeatures(ask) };
}

async function chooseFeatures(ask: boolean): Promise<Feature[]> {
  const wanted = allFeatures.filter(
    (feature) => (feature === 'example' ? !options.blank : options[feature]) !== false,
  );
  const decided = options.blank !== undefined || options.updater !== undefined || options.storybook !== undefined;
  if (!ask || decided) return wanted;
  return answer(
    multiselect({
      message: 'What should it include?',
      options: allFeatures.map((feature) => ({ value: feature, label: features[feature].label, hint: features[feature].hint })),
      initialValues: wanted,
      required: false,
    }),
  );
}

interface Question {
  given: string | undefined;
  fallback: string;
  message: string;
  check: (answer: string) => string | undefined;
  ask: boolean;
}

/** Take a value from the command line, from the user, or the fallback, in that order. */
async function value({ given, fallback, message, check, ask }: Question): Promise<string> {
  if (given !== undefined) {
    const problem = check(given);
    if (problem) stop(`"${given}": ${problem}`);
    return given;
  }
  if (!ask) return fallback;
  return answer(
    text({ message, placeholder: fallback, defaultValue: fallback, validate: (input) => (input ? check(input) : undefined) }),
  );
}

async function answer<T>(prompt: Promise<T>): Promise<Exclude<T, symbol>> {
  const result = await prompt;
  if (isCancel(result)) stop('Cancelled, nothing was created');
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the only symbol is the one for cancelling
  return result as Exclude<T, symbol>;
}

function stop(message: string): never {
  cancel(message);
  process.exit(1);
}

async function installDependencies(directory: string): Promise<boolean> {
  // The npm that wrote the lockfile. Others may change it, and CI would reject the result.
  const { packageManager }: { packageManager: string } = JSON.parse(readFileSync(path.join(directory, 'package.json'), 'utf8'));
  const progress = spinner();
  progress.start('Installing the dependencies');
  const install = await run('npx', ['--yes', packageManager, 'install', '--no-audit', '--no-fund'], directory);
  if (!install.ok) {
    progress.error(`Could not install the dependencies:\n${install.output}`);
    return false;
  }
  // Electron would otherwise download itself, without a word, the first time it starts.
  progress.message('Downloading Electron');
  const electron = await run('npx', ['install-electron'], directory);
  progress.stop('Installed the dependencies');
  if (!electron.ok) log.warn(`Could not download Electron, which will be tried again when it starts:\n${electron.output}`);
  return true;
}

/** `git init --initial-branch` does the same, but only since Git 2.28. */
async function startRepository(directory: string): Promise<boolean> {
  for (const args of [['init'], ['symbolic-ref', 'HEAD', 'refs/heads/main']]) {
    const { ok, output } = await run('git', args, directory);
    if (!ok) {
      log.warn(`Could not create a git repository:\n${output}`);
      return false;
    }
  }
  return true;
}

async function commit(directory: string): Promise<void> {
  await run('git', ['add', '--all'], directory);
  const { ok, output } = await run('git', ['commit', '--no-verify', '--message', 'Start from ElectroNext'], directory);
  if (ok) log.success('Created a git repository');
  else log.warn(`Created a git repository, but could not commit to it:\n${output}`);
}

async function run(command: string, args: string[], directory: string): Promise<{ ok: boolean; output: string }> {
  // On Windows npx is a script, which only a shell can start.
  const shell = process.platform === 'win32' && command === 'npx';
  try {
    const { stdout } = await promisify(execFile)(command, args, { cwd: directory, shell, maxBuffer: 64 * 1024 * 1024 });
    return { ok: true, output: stdout.trim() };
  } catch (error) {
    const stderr = error instanceof Error && 'stderr' in error ? String(error.stderr).trim() : '';
    return { ok: false, output: stderr || String(error) };
  }
}

function display(directory: string): string {
  return `./${path.relative(process.cwd(), directory)}`;
}
