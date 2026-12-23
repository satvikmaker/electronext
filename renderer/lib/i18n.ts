'use client';

import { useCallback } from 'react';
import { translate, type Translate } from '../../shared/messages/index.ts';
import type { Locale } from '../../shared/settings.ts';
import { useSettings } from './settings';

export type { Translate };

export const localeNames: Record<Locale, string> = { en: 'English', es: 'Español' };

export function useTranslate(): Translate {
  const { locale } = useSettings();
  return useCallback((key, values) => translate(locale, key, values), [locale]);
}
