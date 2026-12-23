import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { allFeatures, features, type Feature } from './features.ts';
import { toSlug } from './names.ts';
import { resolveRegions } from './regions.ts';

export interface Project {
  directory: string;
  name: string;
  id: string;
  /** owner/name on GitHub, for releases and updates. */
  repository: string;
  features: readonly Feature[];
}

const textFile = /\.(ts|tsx|mjs|json|css|sql|yml|md)$|_gitignore$/;

/** Write a project to its directory. `template` is the folder made by scripts/build.ts. */
export function createProject(project: Project, template: string): void {
  const { directory } = project;
  const isWanted = (feature: string) => project.features.some((name) => name === feature);
  const dropped = allFeatures.filter((feature) => !isWanted(feature));

  mkdirSync(directory, { recursive: true });
  cpSync(path.join(template, 'app'), directory, { recursive: true });
  // npm leaves .gitignore out of packages, so the template has it under another name.
  renameSync(path.join(directory, '_gitignore'), path.join(directory, '.gitignore'));

  for (const file of dropped.flatMap((feature) => features[feature].files)) {
    rmSync(path.join(directory, file), { recursive: true });
  }
  if (!isWanted('example')) cpSync(path.join(template, 'blank'), directory, { recursive: true });

  const slug = toSlug(project.name);
  for (const file of listFiles(directory)) {
    if (!textFile.test(file)) continue;
    const source = readFileSync(file, 'utf8');
    let text = source;
    try {
      text = resolveRegions(source, isWanted);
    } catch (error) {
      throw new Error(`Could not prepare ${path.relative(directory, file)}`, { cause: error });
    }
    text = text.replaceAll('electronext://', `${slug}://`);
    if (text !== source) writeFileSync(file, text);
  }

  writeAppConfig(project, slug);
  writePackageJson(project, slug, dropped);
  edit(path.join(directory, 'README.md'), (text) => text.replaceAll('{{name}}', () => project.name));
}

function writeAppConfig(project: Project, slug: string): void {
  const [owner = '', repository = ''] = project.repository.split('/');
  const values = {
    name: project.name,
    id: project.id,
    slug,
    protocol: slug,
    copyright: `Copyright © ${new Date().getFullYear()} ${project.name}`,
  };
  edit(path.join(project.directory, 'app.config.ts'), (source) => {
    let text = source.replace(/^( {2}repository: ).*$/m, `$1{ owner: ${quote(owner)}, name: ${quote(repository)} },`);
    for (const [key, value] of Object.entries(values)) {
      text = text.replace(new RegExp(`^( {2}${key}: ).*$`, 'm'), (_line, start: string) => `${start}${quote(value)},`);
    }
    return text;
  });
}

function writePackageJson(project: Project, slug: string, dropped: readonly Feature[]): void {
  edit(path.join(project.directory, 'package.json'), (source) => {
    const manifest: Record<string, Record<string, string>> = JSON.parse(source);
    const { name: _name, version: _version, description: _description, license: _license, author: _author, homepage: _homepage, repository: _repository, ...rest } =
      manifest;

    for (const feature of dropped) {
      for (const name of features[feature].packages) {
        delete rest.dependencies?.[name];
        delete rest.devDependencies?.[name];
      }
      for (const script of features[feature].scripts) delete rest.scripts?.[script];
    }
    if (Object.keys(rest.dependencies ?? {}).length === 0) delete rest.dependencies;

    const identity = { name: slug, version: '0.1.0', description: project.name };
    return `${JSON.stringify({ ...identity, ...rest }, null, 2)}\n`;
  });
}

function edit(file: string, change: (text: string) => string): void {
  writeFileSync(file, change(readFileSync(file, 'utf8')));
}

function quote(text: string): string {
  return `'${text.replace(/[\\']/g, '\\$&')}'`;
}

function listFiles(directory: string): string[] {
  return readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name));
}

/** A folder counts as empty when it holds nothing that a project would overwrite. */
export function isEmpty(directory: string): boolean {
  if (!existsSync(directory)) return true;
  if (!statSync(directory).isDirectory()) return false;
  return readdirSync(directory).every((name) => name === '.git' || name === '.DS_Store');
}
