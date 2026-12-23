---
title: Testing
description: Fast tests for the logic, and tests that drive the real app on three systems.
---

## Unit tests

```bash
npm test
```

They use Node's own test runner and run the TypeScript files directly, so there is nothing to configure and they finish in about a second. Code that has no Electron in it is tested here: the router, the parser for deep links, the SQL, the settings file.

```ts title="tests/unit/deep-link.test.ts"
test('links open a page', () => {
  assert.deepEqual(parseDeepLink('electronext://settings'), { type: 'navigate', to: '/settings' });
});
```

To make something testable, keep `import … from 'electron'` out of its file. `parse-deep-link.ts` and `deep-links.ts` are separate for that reason.

## End-to-end tests

```bash
npm run build
npm run test:e2e
```

[Playwright](https://playwright.dev/docs/api/class-electron) starts the real app and controls its windows. Each test gets an empty profile in a temporary folder, so it never touches your own data and tests can run side by side.

```ts title="tests/e2e/notes.spec.ts"
import { expect, test } from './app';

test('search narrows the list', async ({ page }) => {
  await page.getByRole('button', { name: 'New note' }).click();
  …
});
```

| Fixture | What it is |
| --- | --- |
| `page` | The main window, once it is visible |
| `app` | The running app. `app.evaluate` runs code in its main process |
| `profile` | The user data folder of this test, to prepare or inspect files |
| `launch` | Starts the app yourself, for tests about restarts or arguments |

### Native dialogs and menus

Playwright cannot click a native dialog, and `api.app.confirm` opens one too. Replace it in the main process instead:

```ts
await app.evaluate(({ dialog }, file) => {
  dialog.showSaveDialog = () => Promise.resolve({ canceled: false, filePath: file });
}, path.join(profile, 'report.csv'));
```

## Test the packaged app

Some things only break once the app is packaged: a file that was left out, a native binary for the wrong system, a security switch. Package it first, and the tests in `packaged.spec.ts` run too:

```bash
npm run pack
npm run test:e2e
```

## In CI

`.github/workflows/ci.yml` checks types, lint and unit tests once, then packages and tests the app on macOS, Windows and Linux. A desktop app has three sets of bugs, and a green run on your own machine says nothing about the other two.
