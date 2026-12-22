---
title: Security
description: What a page in an ElectroNext app can and cannot do, and the test behind each claim.
---

The assumption is that one day a script you did not write will run in a page. It may come from a note someone imported, a response you rendered, or a package that was taken over. These are the limits it meets.

| The page cannot | Because | Test |
| --- | --- | --- |
| Use Node.js or Electron | `sandbox`, `contextIsolation`, no `nodeIntegration` | `the page has no Node.js, no Electron and a sandbox` |
| Call anything that is not in the contract | One channel, with a router that knows every call | `IPC rejects unknown calls and invalid input` |
| Send a handler something unexpected | Inputs are validated before the handler runs | The same test |
| Be impersonated by another page or a frame | The sender of every call is checked | `IPC refuses frames that are not the app` |
| Read files through `app://` | Paths are resolved, then checked against the folder | `files outside the app cannot be read through app://` |
| Import files the user did not choose | The main process keeps the list of chosen files | `a page can only import files that the user chose` |
| Read a stored secret | There is no call for it | `IPC rejects unknown calls and invalid input` |
| Run injected scripts | A Content Security Policy with a new nonce for every page | `scripts and styles that were not part of the page do not run` |
| Use the camera, microphone or location | Permissions are denied unless listed. Electron's default is to grant them | `permissions are denied unless they are on the list` |
| Leave the app, or open `file://` links | Navigation is blocked. Only `https:` and `mailto:` links open, in the browser | `the window cannot leave the app, and links open outside` |

The tests are in [`tests/e2e/security.spec.ts`](https://github.com/satvikmaker/electronext/blob/master/tests/e2e/security.spec.ts), and they are part of your project, so they protect your changes too.

## The packaged app

[Fuses](https://www.electronjs.org/docs/latest/tutorial/fuses) are switches inside the Electron binary that are set when the app is packaged:

- `ELECTRON_RUN_AS_NODE`, `NODE_OPTIONS` and `--inspect` are ignored, so your signed app cannot be used to run someone else's code.
- The app only loads its code from `app.asar`. On macOS and Windows, it refuses to start if that file was changed after the build.

## What this does not protect against

- **Your own calls.** `run: call(z.string())` that passes its input to a shell is a hole, whatever surrounds it. Keep calls specific, and let the main process choose paths.
- **A bug in Chromium.** The sandbox contains it, but a page that breaks out of its renderer can also send messages directly. Update Electron regularly: Chromium fixes arrive that way.
- **Someone with access to the user's account.** They can read the same files that the app can.

## Report a problem

Please report security problems privately, through [GitHub's form](https://github.com/satvikmaker/electronext/security/advisories/new), and not in a public issue.
