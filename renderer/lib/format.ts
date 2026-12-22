import type { Locale } from '../../shared/settings.ts';

/** A time for something from today, a date for anything older. */
export function formatWhen(timestamp: number, locale: Locale): string {
  const now = new Date();
  const date = new Date(timestamp);
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  }
  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString(locale, { day: 'numeric', month: 'short', ...(!sameYear && { year: 'numeric' }) });
}
