import path from 'node:path';
import type { StorybookConfig } from '@storybook/nextjs';

const renderer = path.resolve(import.meta.dirname, '../renderer');

const config: StorybookConfig = {
  stories: ['../renderer/**/*.stories.tsx'],
  framework: { name: '@storybook/nextjs', options: { nextConfigPath: path.join(renderer, 'next.config.ts') } },
  webpackFinal: (webpack) => {
    webpack.resolve ??= {};
    webpack.resolve.alias = Object.assign(webpack.resolve.alias ?? {}, { '@': renderer });
    return webpack;
  },
};

export default config;
