import type { Configuration } from 'electron-builder';
import { appConfig } from './app.config.ts';
import { locales } from './shared/settings.ts';

const { owner, name: repo } = appConfig.repository;

export default {
  appId: appConfig.id,
  productName: appConfig.name,
  copyright: appConfig.copyright,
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
  // The prebuilt binary works with every Electron version, so nothing is compiled.
  npmRebuild: false,
  // #endregion
  // Chromium ships about 100 translations of its own menus. Keep the app's languages.
  electronLanguages: [...locales],

  // Switch off the ways a packaged app can be turned into a general-purpose Node.
  electronFuses: {
    runAsNode: false,
    enableNodeOptionsEnvironmentVariable: false,
    enableNodeCliInspectArguments: false,
    enableEmbeddedAsarIntegrityValidation: true,
    onlyLoadAppFromAsar: true,
    grantFileProtocolExtraPrivileges: false,
  },

  protocols: [{ name: appConfig.name, schemes: [appConfig.protocol] }],
  // #region example
  fileAssociations: [{ ext: 'md', name: 'Markdown', role: 'Editor', rank: 'Alternate' }],
  // #endregion

  mac: {
    category: 'public.app-category.productivity',
    target: ['dmg', 'zip'],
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
