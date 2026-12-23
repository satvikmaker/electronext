/** The optional parts of the template, and what goes when one is left out. */
export const features = {
  example: {
    label: 'Notes example',
    hint: 'SQLite with search, a worker, drag and drop, a second window',
    files: [
      'electron/core/database.ts',
      'electron/core/workers.ts',
      'electron/features/notes',
      'electron/migrations',
      'electron/workers',
      'renderer/app/quick',
      'renderer/features',
      'renderer/lib/format.ts',
      'shared/notes.ts',
      'tests/e2e/notes.spec.ts',
      'tests/unit/notes.test.ts',
    ],
    packages: ['better-sqlite3', '@types/better-sqlite3'],
    scripts: [],
  },
  updater: {
    label: 'Auto-updates',
    hint: 'electron-updater with GitHub Releases',
    files: ['electron/features/updater.ts', 'renderer/components/update-status.tsx'],
    packages: ['electron-updater'],
    scripts: [],
  },
  storybook: {
    label: 'Storybook',
    hint: 'Build components outside the app',
    files: ['.storybook', 'renderer/components/button.stories.tsx', 'renderer/components/switch.stories.tsx'],
    packages: ['@storybook/nextjs-vite', 'storybook', 'vite'],
    scripts: ['storybook', 'build:storybook'],
  },
} as const;

export type Feature = keyof typeof features;

export const allFeatures: readonly Feature[] = ['example', 'updater', 'storybook'];
