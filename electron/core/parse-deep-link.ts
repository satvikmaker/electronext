import type { AppCommand } from '../../shared/contract.ts';

/** What a link such as `electronext://settings` asks for, or null if it means nothing. */
export function parseDeepLink(url: string): AppCommand | null {
  if (!URL.canParse(url)) return null;
  const { host, pathname } = new URL(url);
  // `electronext://notes/12` has host "notes" and path "/12".
  const [area, argument] = `${host}${pathname}`.split('/').filter(Boolean);

  switch (area) {
    case undefined:
      return { type: 'navigate', to: '/' };
    case 'settings':
      return { type: 'navigate', to: '/settings' };
    // #region example
    case 'new':
      return { type: 'new-note' };
    case 'notes': {
      const id = Number(argument);
      return Number.isSafeInteger(id) && id > 0 ? { type: 'open-note', id } : null;
    }
    // #endregion
    default:
      return null;
  }
}
