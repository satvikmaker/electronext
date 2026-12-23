/**
 * Everything that identifies your app. The main process, the renderer and the
 * packager all read this file, so renaming the app means editing it once.
 */
export const appConfig = {
  /** Shown in menus, installers, the Dock and the taskbar. */
  name: 'ElectroNext',
  /** Reverse-DNS bundle id. Changing it after a release makes it a different app. */
  id: 'com.electronext.app',
  /** Lowercase name of the executable on Linux. */
  slug: 'electronext',
  /** Deep links: electronext://settings */
  protocol: 'electronext',
  copyright: 'Copyright © 2026 Satvik Jagannath',
  /** GitHub repository that releases are published to and updates come from. */
  repository: { owner: 'satvikmaker', name: 'electronext' },
} as const;
