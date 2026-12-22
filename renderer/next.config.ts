import path from 'node:path';
import type { NextConfig } from 'next';

const config: NextConfig = {
  // Electron serves plain files, so there is no Next.js server in the app.
  output: 'export',
  distDir: '../dist/renderer',
  trailingSlash: true,
  images: { unoptimized: true },
  // The renderer also imports ../shared and ../app.config.ts.
  turbopack: { root: path.resolve(import.meta.dirname, '..') },
  devIndicators: false,
};

export default config;
