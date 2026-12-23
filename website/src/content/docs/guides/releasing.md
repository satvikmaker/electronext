---
title: Releasing
description: Build the installers, sign them, and let installed apps update themselves.
---

## Before the first release

1. Fill in `app.config.ts`. The bundle `id` is permanent: change it later and it is a different app to the system, with its own data.
2. Replace `resources/icon.png`. It has to be 1024 × 1024. The formats for each system are made from it.
3. Push the project to the GitHub repository that `app.config.ts` names.

## Make a release

```bash
npm version minor
git push --follow-tags
```

`npm version` changes the version in `package.json` and makes a tag for it. The tag starts `.github/workflows/release.yml`, which stops if the two are different. It builds on three systems and attaches the results to a **draft** release on GitHub:

| System | Files |
| --- | --- |
| macOS, one each for Apple silicon (`arm64`) and Intel (`x64`) | `.dmg` to install, `.zip` for updates |
| Windows, x64 | `.exe` installer |
| Linux, x64 | `.AppImage` and `.deb` |

For Windows or Linux on ARM, give the target in `electron-builder.ts` more architectures, as `mac` has: `{ target: 'nsis', arch: ['x64', 'arm64'] }`.
Download and try them, write the release notes, and publish the draft. Nothing reaches your users before that.

### Try a version with a few people first

A version such as `1.2.0-beta.1` is a prerelease:

```bash
npm version preminor --preid beta
```

The workflow marks its release as a pre-release on GitHub. Only people who already run a prerelease get it as an update, everyone else stays on the latest normal version. Leave that mark on when you publish the draft.

## Updates

The app checks for a new version when it starts and every four hours. It downloads in the background and installs when the user quits, or at once if they choose “Restart and update” in the settings.

Updates come from the GitHub releases of the repository in `app.config.ts`, which must be public. For another server, change `publish` in [`electron-builder.ts`](https://www.electron.build/publish).

:::caution
On macOS, updates only work in a signed app. The system refuses to replace an unsigned one.
:::

## Signing

Without a certificate the installers work, but the system warns about them, and macOS blocks an app that was downloaded until the user allows it in the system settings. Signing removes that. The workflow signs by itself once these secrets exist in your GitHub repository:

### macOS

You need a membership of the [Apple Developer Program](https://developer.apple.com/programs/) and a *Developer ID Application* certificate, exported as a `.p12` file.

| Secret | Value |
| --- | --- |
| `MAC_CSC_LINK` | The `.p12` file, encoded with `base64 -i certificate.p12` |
| `MAC_CSC_KEY_PASSWORD` | Its password |
| `APPLE_ID` | The email address of the Apple account |
| `APPLE_APP_SPECIFIC_PASSWORD` | An [app-specific password](https://support.apple.com/102654), not the normal one |
| `APPLE_TEAM_ID` | The team id from the developer account |

The last three are for notarization, where Apple scans the app. It adds a few minutes to the build.

### Windows

Certificates for Windows are now issued on hardware, so they cannot be stored as a secret. The usual way for CI is Microsoft's cloud signing service: set [`win.azureSignOptions`](https://www.electron.build/code-signing-win) in `electron-builder.ts`. If you do have a `.pfx` file, use `WIN_CSC_LINK` and `WIN_CSC_KEY_PASSWORD`.

## Build on your own machine

```bash
npm run dist
```

This makes the installers for the system you are on, and on a Mac for both kinds of Mac. Build each system on that system: signing for macOS only works on a Mac.

## If something goes wrong

- **The app starts in development but not when packaged.** Run `npm run pack` and start it from `release/` in a terminal, so that you see its output. The usual cause is a file that `files` in `electron-builder.ts` does not include.
- **A user reports a problem.** Ask for the log. It is in `~/Library/Logs/<name>/` on macOS, `%APPDATA%\<name>\logs\` on Windows and `~/.config/<name>/logs/` on Linux. Errors of the page are in it too. In development, the log is in the [data folder](/electronext/reference/commands/#where-development-keeps-its-data).
