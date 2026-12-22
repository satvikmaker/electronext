import { app, Menu, MenuItem, type MenuItemConstructorOptions, type WebContents } from 'electron';
import { appConfig } from '../../app.config.ts';
import { runCommand } from './commands.ts';
import { openExternal } from './security.ts';

const isMac = process.platform === 'darwin';

export function createAppMenu(): void {
  const settings: MenuItemConstructorOptions = {
    label: 'Settings…',
    accelerator: 'CmdOrCtrl+,',
    click: () => runCommand({ type: 'navigate', to: '/settings' }),
  };
  const { owner, name } = appConfig.repository;

  const template: MenuItemConstructorOptions[] = [
    ...(isMac
      ? [{
          label: app.name,
          submenu: [
            { role: 'about' },
            { type: 'separator' },
            settings,
            { type: 'separator' },
            { role: 'services' },
            { type: 'separator' },
            { role: 'hide' },
            { role: 'hideOthers' },
            { role: 'unhide' },
            { type: 'separator' },
            { role: 'quit' },
          ],
        } satisfies MenuItemConstructorOptions]
      : []),
    {
      label: 'File',
      submenu: [
        // #region example
        { label: 'New Note', accelerator: 'CmdOrCtrl+N', click: () => runCommand({ type: 'new-note' }) },
        { type: 'separator' },
        // #endregion
        ...(isMac ? [] : [settings, { type: 'separator' } satisfies MenuItemConstructorOptions]),
        { role: isMac ? 'close' : 'quit' },
      ],
    },
    { role: 'editMenu' },
    { role: 'viewMenu' },
    { role: 'windowMenu' },
    {
      role: 'help',
      submenu: [
        { label: 'Documentation', click: () => openExternal(`https://github.com/${owner}/${name}#readme`) },
        { label: 'Report an Issue', click: () => openExternal(`https://github.com/${owner}/${name}/issues`) },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/** Cut, copy, paste and spelling suggestions on right click. Electron has none by default. */
export function addContextMenu(contents: WebContents): void {
  contents.on('context-menu', (_event, { editFlags, isEditable, selectionText, misspelledWord, dictionarySuggestions }) => {
    const menu = new Menu();
    if (misspelledWord) {
      for (const word of dictionarySuggestions) {
        menu.append(new MenuItem({ label: word, click: () => contents.replaceMisspelling(word) }));
      }
      menu.append(
        new MenuItem({
          label: 'Add to Dictionary',
          click: () => contents.session.addWordToSpellCheckerDictionary(misspelledWord),
        }),
      );
      menu.append(new MenuItem({ type: 'separator' }));
    }
    if (isEditable) menu.append(new MenuItem({ role: 'cut', enabled: editFlags.canCut }));
    if (isEditable || selectionText.trim()) menu.append(new MenuItem({ role: 'copy', enabled: editFlags.canCopy }));
    if (isEditable) menu.append(new MenuItem({ role: 'paste', enabled: editFlags.canPaste }));
    if (menu.items.length > 0) menu.popup();
  });
}
