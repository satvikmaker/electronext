import { createRequire } from 'node:module';
import type { Configuration } from 'electron-builder';
import { appConfig } from './app.config.ts';
import { locales } from './shared/settings.ts';

const { owner, name: repo } = appConfig.repository;
/** Apple silicon and Intel. Each Mac downloads and updates to its own. */
const macs = ['arm64', 'x64'] as const;
const electron: { version: string } = createRequire(import.meta.url)('electron/package.json');

export default {
  appId: appConfig.id,
  productName: appConfig.name,
  copyright: appConfig.copyright,
  // In a workspace, Electron is not in the node_modules of this folder, where electron-builder looks.
  electronVersion: electron.version,
  // Debian packages must have one.
  extraMetadata: { homepage: `https://github.com/${owner}/${repo}` },
  directories: { output: 'release', buildResources: 'resources' },

  // The main process and the renderer are already bundled.
  files: [
    'dist/electron/**',
    'dist/renderer/**',
    '!**/*.map',
    // #region example
    'electron/migrations/**',
    // Of node_modules only better-sqlite3 is needed, and of that only the binary for this platform.
    '!node_modules/better-sqlite3/{deps,src,prebuilds}/**',
    'node_modules/better-sqlite3/prebuilds/${platform}-${arch}.node',
    // #endregion
  ],
  // #region example
  // better-sqlite3 ships Node-API binaries, which are not tied to an Electron version, so nothing is compiled.
  npmRebuild: false,
  // #endregion
  // Chromium comes in 55 languages. Keep the ones the app has.
  electronLanguages: [...locales],

  // A packaged app ignores ELECTRON_RUN_AS_NODE, NODE_OPTIONS and --inspect, and on
  // macOS and Windows it refuses an app.asar that was changed after the build.
  electronFuses: {
    runAsNode: false,
    enableNodeOptionsEnvironmentVariable: false,
    enableNodeCliInspectArguments: false,
    enableEmbeddedAsarIntegrityValidation: true,
    onlyLoadAppFromAsar: true,
    grantFileProtocolExtraPrivileges: false,
    // Setting the fuses breaks the signature that Electron comes with, and a Mac with Apple
    // silicon kills an app like that when it starts. A certificate replaces this one later.
    resetAdHocDarwinSignature: true,
  },

  protocols: [{ name: appConfig.name, schemes: [appConfig.protocol] }],
  // #region example
  fileAssociations: [{ ext: 'md', name: 'Markdown', role: 'Editor', rank: 'Alternate' }],
  // #endregion

  mac: {
    category: 'public.app-category.productivity',
    target: [
      { target: 'dmg', arch: [...macs] },
      // The updater installs from this one.
      { target: 'zip', arch: [...macs] },
    ],
    artifactName: '${productName}-${version}-${arch}.${ext}',
    hardenedRuntime: true,
    // Signing and notarization start by themselves once the credentials are in
    // the environment. See docs: Releasing.
    entitlements: 'resources/entitlements.mac.plist',
    entitlementsInherit: 'resources/entitlements.mac.plist',
  },
  win: { target: ['nsis'], executableName: appConfig.name },
  nsis: { oneClick: false, allowToChangeInstallationDirectory: true },
  linux: {
    target: ['AppImage', 'deb'],
    executableName: appConfig.slug,
    category: 'Utility',
    // Debian packages must name a contact.
    maintainer: `${owner} <${owner}@users.noreply.github.com>`,
  },

  publish: {
    provider: 'github',
    owner,
    repo,
  },
} satisfies Configuration;
