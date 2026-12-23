---
title: From nextron
description: Move a nextron app to ElectroNext, step by step.
---

Both tools export a static Next.js site and show it in Electron, so your pages move over almost unchanged. The work is in the main process.

## 1. Create the project

```bash
npm create electronext@latest my-app -- --blank --name "My App" --id com.example.my-app
```

Use the `productName` and `appId` from your `electron-builder.yml`. The user data folder is named after the app, so your users keep their data.

## 2. Move the interface

Copy your components, styles and pages into `renderer/`. Next.js runs the Pages Router and the App Router side by side, so `renderer/pages/home.tsx` keeps working at `/home/`, and you can move pages to `renderer/app/` when it suits you.

Two things to know:

- `AppFrame` handles errors, menu commands and the language for every page in `renderer/app/`. Pages in `renderer/pages/` need it too: wrap them in it in `_app.tsx`.
- Paths such as `app://./home` become `/home/`.

Install the packages that your components need with `npm install -D`. Next.js bundles them.

## 3. Replace the messages

nextron's preload offers `send` and `on` for any channel. Each channel becomes a call or an event:

```ts
// Before: main/main.ts
ipcMain.on('message', async (event, arg) => {
  event.reply('message', `${arg} World!`);
});

// Before: renderer/pages/home.tsx
window.ipc.on('message', setMessage);
window.ipc.send('message', 'Hello');
```

```ts
// After: shared/contract.ts
greeting: {
  greet: call(z.string().max(100)).returns<string>(),
},

// After: electron/features/greeting.ts
implement('greeting', { greet: (name) => `${name} World!` });

// After: in the page
setMessage(await api.greeting.greet('Hello'));
```

A question and its answer are one call now, so there is no listener to clean up.

## 4. Replace the helpers

| nextron | ElectroNext |
| --- | --- |
| `createWindow('main', options)` | An entry in `specs` in `electron/core/windows.ts`. The position is remembered |
| `electron-serve` | Built in: `electron/core/protocol.ts` |
| `electron-store` | [Settings](/electronext/guides/settings-and-secrets/), or `openUserData` with a schema |
| `electron-builder.yml` | `electron-builder.ts` and `app.config.ts` |
| `nextron.config.js` | `scripts/build-electron.ts` for the main process, `renderer/next.config.ts` for the interface |

To keep what `electron-store` saved, open its file with a schema of your own. It is called `config.json` unless you gave it a name:

```ts
const saved = openUserData('config.json', z.object({ recent: z.array(z.string()).catch([]) }), { recent: [] });
```

## 5. Check what the page is allowed to do

ElectroNext is stricter from the start. If something that worked before does not, look here:

- **Requests to a server fail:** add its address to `connect-src` in `electron/core/protocol.ts`.
- **The camera or the microphone is refused:** add the permission to `electron/core/security.ts`.
- **A link does nothing:** only `https:` and `mailto:` links open, in the user's browser.
