import { createRequire } from 'node:module';
import path from 'node:path';
import type { NextConfig } from 'next';

/**
 * The folder that Next.js is installed in: this project, or the root of the workspace around it. It
 * has to contain everything that is imported, and the renderer also imports ../shared and ../app.config.ts.
 */
const [root] = createRequire(import.meta.url).resolve('next/package.json').split(`${path.sep}node_modules${path.sep}`);

const config: NextConfig = {
  // Electron serves plain files, so there is no Next.js server in the app.
  output: 'export',
  distDir: '../dist/renderer',
  trailingSlash: true,
  images: { unoptimized: true },
  turbopack: { root: root ?? path.resolve(import.meta.dirname, '..') },
  devIndicators: false,
  // `next dev` would write an AGENTS.md into this folder. The one of the project has what it says.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
