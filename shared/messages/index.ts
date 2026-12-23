import type { Locale } from '../settings.ts';
import { en, type MessageKey, type Messages } from './en.ts';
import { es } from './es.ts';

/** Leaving a language out, or a message out of a language, is a compile error. */
const messages: Record<Locale, Messages> = { en, es };

export type Translate = (key: MessageKey, values?: Record<string, string | number>) => string;

export function translate(locale: Locale, key: MessageKey, values?: Record<string, string | number>): string {
  return messages[locale][key].replace(/\{(\w+)\}/g, (placeholder, name: string) => String(values?.[name] ?? placeholder));
}
