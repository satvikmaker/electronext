import { app, Menu, type MenuItemConstructorOptions, type WebContents } from 'electron';
import { appConfig } from '../../app.config.ts';
import { runCommand } from './commands.ts';
import { t } from './i18n.ts';
import { openExternal } from './security.ts';

const isMac = process.platform === 'darwin';
const separator: MenuItemConstructorOptions = { type: 'separator' };

/** The menu of the app. The items with a role do what they do in any app, but Electron only has English names for them. */
export function createAppMenu(): void {
  const { name } = app;
  const { owner, name: repository } = appConfig.repository;
  const settings: MenuItemConstructorOptions = {
    label: t('menu.settings'),
    accelerator: 'CmdOrCtrl+,',
    click: () => runCommand({ type: 'navigate', to: '/settings' }),
  };
  const quit: MenuItemConstructorOptions = { role: 'quit', label: t('menu.quit', { name }) };
  const close: MenuItemConstructorOptions = { role: 'close', label: t('menu.close') };

  const appMenu: MenuItemConstructorOptions = {
    label: name,
    submenu: [
      { role: 'about', label: t('menu.about', { name }) },
      separator,
      settings,
      separator,
      { role: 'services', label: t('menu.services') },
      separator,
      { role: 'hide', label: t('menu.hide', { name }) },
      { role: 'hideOthers', label: t('menu.hideOthers') },
      { role: 'unhide', label: t('menu.showAll') },
      separator,
      quit,
    ],
  };

  const template: MenuItemConstructorOptions[] = [
    ...(isMac ? [appMenu] : []),
    {
      label: t('menu.file'),
      submenu: [
        // #region example
        { label: t('notes.new'), accelerator: 'CmdOrCtrl+N', click: () => runCommand({ type: 'new-note' }) },
        separator,
        // #endregion
        ...(isMac ? [] : [settings, separator]),
        isMac ? close : quit,
      ],
    },
    {
      label: t('menu.edit'),
      submenu: [
        { role: 'undo', label: t('menu.undo') },
        { role: 'redo', label: t('menu.redo') },
        separator,
        { role: 'cut', label: t('menu.cut') },
        { role: 'copy', label: t('menu.copy') },
        { role: 'paste', label: t('menu.paste') },
        { role: 'pasteAndMatchStyle', label: t('menu.pastePlain') },
        { role: 'delete', label: t('menu.delete') },
        separator,
        { role: 'selectAll', label: t('menu.selectAll') },
      ],
    },
    {
      label: t('menu.view'),
      submenu: [
        { role: 'reload', label: t('menu.reload') },
        { role: 'forceReload', label: t('menu.forceReload') },
        { role: 'toggleDevTools', label: t('menu.devTools') },
        separator,
        { role: 'resetZoom', label: t('menu.actualSize') },
        { role: 'zoomIn', label: t('menu.zoomIn') },
        { role: 'zoomOut', label: t('menu.zoomOut') },
        separator,
        { role: 'togglefullscreen', label: t('menu.fullScreen') },
      ],
    },
    {
      role: 'window',
      label: t('menu.window'),
      submenu: [
        { role: 'minimize', label: t('menu.minimize') },
        { role: 'zoom', label: t('menu.zoom') },
        ...(isMac ? [separator, { role: 'front', label: t('menu.front') } as const] : [close]),
      ],
    },
    {
      role: 'help',
      label: t('menu.help'),
      submenu: [
        { label: t('menu.documentation'), click: () => openExternal(`https://github.com/${owner}/${repository}#readme`) },
        { label: t('menu.reportIssue'), click: () => openExternal(`https://github.com/${owner}/${repository}/issues`) },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/** Cut, copy, paste and spelling suggestions on right click. Electron has none by default. */
export function addContextMenu(contents: WebContents): void {
  contents.on('context-menu', (_event, { editFlags, isEditable, selectionText, misspelledWord, dictionarySuggestions }) => {
    const items: MenuItemConstructorOptions[] = [];
    if (misspelledWord) {
      items.push(
        ...dictionarySuggestions.map((word) => ({ label: word, click: () => contents.replaceMisspelling(word) })),
        {
          label: t('menu.addToDictionary'),
          click: () => contents.session.addWordToSpellCheckerDictionary(misspelledWord),
        },
        separator,
      );
    }
    if (isEditable) items.push({ role: 'cut', label: t('menu.cut'), enabled: editFlags.canCut });
    if (isEditable || selectionText.trim()) items.push({ role: 'copy', label: t('menu.copy'), enabled: editFlags.canCopy });
    if (isEditable) items.push({ role: 'paste', label: t('menu.paste'), enabled: editFlags.canPaste });
    if (items.length > 0) Menu.buildFromTemplate(items).popup();
  });
}
