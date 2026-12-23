# {{name}}

A desktop app made with Electron and Next.js, started from [ElectroNext](https://github.com/satvikmaker/electronext).

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the app and reload it as you edit |
| `npm run build` then `npm start` | Run the production build |
| `npm run pack` | Package the app into `release/`, without an installer |
| `npm run dist` | Build the installers for this system |
| `npm run lint` · `npm run typecheck` · `npm test` | Check the code |
| `npm run test:e2e` | Drive the built app, and the packaged one if there is one |

## Where things are

| Folder | Contents |
| --- | --- |
| `app.config.ts` | The app's name, id, link scheme and repository |
| `shared/contract.ts` | Every call and event between the page and the main process |
| `electron/features/` | The code behind those calls |
| `electron/core/` | Windows, security, settings, menus: rarely needs a change |
| `renderer/` | The interface, a Next.js app |
| `resources/icon.png` | The icon, 1024 × 1024. Installers get theirs from it |

## Add a call to the main process

1. Describe it in `shared/contract.ts`:

   ```ts
   files: {
     saveText: call(z.object({ name: z.string(), text: z.string() })).returns<boolean>(),
   },
   ```

2. Implement it in `electron/features/files.ts`, and call `startFiles()` in `electron/main.ts`:

   ```ts
   export function startFiles(): void {
     implement('files', {
       saveText: async ({ name, text }, { window }) => {
         const { canceled, filePath } = await dialog.showSaveDialog(window, { defaultPath: name });
         if (canceled) return false;
         await writeFile(filePath, text);
         return true;
       },
     });
   }
   ```

3. Use it in the renderer, fully typed:

   ```ts
   const saved = await api.files.saveText({ name: 'report.csv', text });
   ```

## Release

```bash
npm version 1.0.0
git push --follow-tags
```

This changes the version in `package.json` and pushes a tag for it. GitHub Actions then builds the
installers for macOS, Windows and Linux and puts them in a draft release. Publish the draft to release it.
<!-- #region updater -->
Installed apps then update themselves.
<!-- #endregion -->
Without a certificate the installers work, but macOS and Windows warn about them:
see [Releasing](https://satvikmaker.github.io/electronext/guides/releasing/).
