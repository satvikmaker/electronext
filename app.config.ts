/**
 * Everything that identifies your app. The main process, the renderer and the
 * packager all read this file, so renaming the app means editing it once.
 */
export const appConfig = {
  /** Shown in the title bar, menus, installers and the Dock. */
  name: 'ElectroNext',
  /** Reverse-DNS bundle id. Changing it after a release makes it a different app. */
  id: 'com.electronext.app',
  /** Lowercase name of the executable and the user data folder. */
  slug: 'electronext',
  /** Deep links: electronext://settings */
  protocol: 'electronext',
  /** Contact shown in the Linux packages. */
  maintainer: 'satvikmaker <satvikmaker@users.noreply.github.com>',
  copyright: 'Copyright © 2026 Satvik Jagannath',
  /** GitHub repository that releases are published to and updates come from. */
  repository: { owner: 'satvikmaker', name: 'electronext' },
} as const;
