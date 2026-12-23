---
title: Settings and secrets
description: Preferences that apply to every window at once, and tokens that the page can never read.
---

## Add a setting

A setting has a type, a default and a schema:

```ts title="shared/settings.ts"
export interface Settings {
  // …
  fontSize: number;
}

export const defaultSettings: Settings = {
  // …
  fontSize: 15,
};
```

```ts title="shared/contract.ts"
export const settingsSchema = z.object({
  // …
  fontSize: z.int().min(10).max(32),
});
```

Then list it in `savedSettingsSchema` in `electron/core/settings.ts`. The compiler points out each place you missed.

Read it with `useSettings()` and change it with `api.settings.update({ fontSize: 18 })`. Every window updates.

### What is taken care of

- Code in the main process can react to a change with `onSettingsChanged`.
- “Open at login” follows the system. If someone switches it off there, the app does not switch it on again.
- The settings are in the page before it first renders, so nothing jumps from the default to the saved value.
- The file is written to a temporary name and renamed, so a crash cannot leave half of it.
- A setting that is no longer valid goes back to its default, and the others are kept. A file that cannot be read at all is set aside as `settings.json.corrupt`.

## Store a secret

A token for an API must not be readable by the page, because then any script that gets into the page can take it. So the page can set, remove and check for a secret, and there is no call that returns one:

```ts
await api.secrets.set({ key: 'api-token', value });
await api.secrets.has('api-token');   // true
await api.secrets.remove('api-token');
```

Only code in the main process can read it. Make the request there and return the result:

```ts title="electron/features/weather.ts"
import { getSecret } from '../core/secrets.ts';

implement('weather', {
  today: async ({ city }) => {
    const token = await getSecret('api-token');
    if (!token) throw new IpcError('UNAVAILABLE', 'Add an API token in the settings first');
    const response = await fetch(`https://api.example.com/today?q=${encodeURIComponent(city)}`, {
      headers: { authorization: `Bearer ${token}` },
    });
    return weatherSchema.parse(await response.json());
  },
});
```

Secrets are encrypted with a key that the operating system keeps: the Keychain on macOS, DPAPI on Windows, and the Secret Service or KWallet on Linux.

:::caution[Linux without a keyring]
If no keyring is running, Chromium falls back to a key that is published in its source code. That protects nothing, so ElectroNext refuses to save the secret and says why.
:::

`secrets.ts` protects against other programs reading a token from disk, and against the page. It does not protect against someone who controls the user's account.
