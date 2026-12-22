import { existsSync, globSync, readFileSync } from 'node:fs';
import path from 'node:path';

/** Every link inside the built site has to lead to a page and, if it names one, to a heading on it. */
const dist = path.resolve(import.meta.dirname, '../dist');
const base = '/electronext';
const problems: string[] = [];

const read = (file: string) => readFileSync(file, 'utf8');

for (const page of globSync('**/*.html', { cwd: dist })) {
  const url = new URL(page.replace(/index\.html$/, ''), `https://site${base}/`);
  for (const [, link = ''] of read(path.join(dist, page)).matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const target = new URL(link.replaceAll('&amp;', '&'), url);
    if (target.host !== 'site') continue;
    if (!target.pathname.startsWith(`${base}/`)) {
      problems.push(`${page}: ${link} is outside ${base}`);
      continue;
    }
    const relative = decodeURIComponent(target.pathname.slice(base.length + 1));
    const file = path.join(dist, relative, target.pathname.endsWith('/') ? 'index.html' : '');
    if (!existsSync(file)) problems.push(`${page}: ${link} does not exist`);
    else if (target.hash && !read(file).includes(`id="${decodeURIComponent(target.hash.slice(1))}"`)) problems.push(`${page}: ${link} has no such heading`);
  }
}

if (problems.length > 0) {
  console.error([...new Set(problems)].join('\n'));
  process.exit(1);
}
console.log('All links work');
