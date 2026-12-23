import path from 'node:path';
import type { StorybookConfig } from '@storybook/nextjs-vite';
import { mergeConfig } from 'vite';

const renderer = path.resolve(import.meta.dirname, '../renderer');

const config: StorybookConfig = {
  stories: ['../renderer/**/*.stories.tsx'],
  framework: { name: '@storybook/nextjs-vite', options: { nextConfigPath: path.join(renderer, 'next.config.ts') } },
  viteFinal: (vite) => mergeConfig(vite, { resolve: { alias: { '@': renderer } } }),
};

export default config;
