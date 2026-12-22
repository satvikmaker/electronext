import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';

const repository = 'https://github.com/satvikmaker/electronext';
const site = 'https://satvikmaker.github.io';
const base = '/electronext';

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  integrations: [
    starlight({
      title: 'ElectroNext',
      description:
        'Build desktop apps with Next.js and Electron. Typed, validated calls between page and system, a sandboxed renderer, SQLite, auto-updates and installers.',
      logo: { src: './src/assets/mark.svg', alt: '' },
      favicon: '/favicon.svg',
      social: [
        { icon: 'npm', label: 'npm', href: 'https://www.npmjs.com/package/create-electronext' },
        { icon: 'github', label: 'GitHub', href: repository },
      ],
      editLink: { baseUrl: `${repository}/edit/master/website/` },
      customCss: ['@fontsource-variable/instrument-sans', '@fontsource-variable/geist-mono', './src/styles/theme.css'],
      head: [
        { tag: 'meta', attrs: { property: 'og:image', content: `${site}${base}/og.png` } },
        { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' } },
      ],
      sidebar: [
        {
          label: 'Start here',
          items: ['start/quick-start', 'start/how-it-works', 'start/philosophy'],
        },
        {
          label: 'Guides',
          items: [
            'guides/calls-and-events',
            'guides/state',
            'guides/database',
            'guides/workers',
            'guides/windows',
            'guides/settings-and-secrets',
            'guides/links-files-and-shortcuts',
            'guides/interface',
            'guides/next-features',
            'guides/testing',
            'guides/releasing',
          ],
        },
        {
          label: 'Reference',
          items: ['reference/create-electronext', 'reference/project-structure', 'reference/commands', 'reference/security'],
        },
        {
          label: 'Compare',
          items: ['compare/overview', 'compare/nextron', 'compare/electron-vite', 'compare/electron-forge', 'compare/tauri', 'compare/benchmarks'],
        },
        { label: 'Migrate', items: ['migrate/from-version-1', 'migrate/from-nextron', 'migrate/from-a-next-app'] },
        { label: 'Project', items: ['project/releases', 'project/roadmap', 'project/faq'] },
      ],
    }),
  ],
});
