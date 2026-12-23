'use client';

import { useCallback } from 'react';
import type { Locale } from '../../shared/settings.ts';
import { en, type MessageKey, type Messages } from './messages/en';
import { es } from './messages/es';
import { useSettings } from './settings';

/** Leaving a language out, or a message out of a language, is a compile error. */
const messages: Record<Locale, Messages> = { en, es };

export const localeNames: Record<Locale, string> = { en: 'English', es: 'Español' };

export type Translate = (key: MessageKey, values?: Record<string, string | number>) => string;

export function useTranslate(): Translate {
  const { locale } = useSettings();
  return useCallback(
    (key, values) =>
      messages[locale][key].replace(/\{(\w+)\}/g, (placeholder, name: string) => String(values?.[name] ?? placeholder)),
    [locale],
  );
}
