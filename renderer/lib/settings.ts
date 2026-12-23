'use client';

import { useSyncExternalStore } from 'react';
import { defaultSettings, type Settings } from '../../shared/settings.ts';
import { api } from './api';

let current: Settings | undefined;

const getSnapshot = (): Settings => (current ??= window.bridge?.settings ?? defaultSettings);
const getServerSnapshot = (): Settings => defaultSettings;

function subscribe(onChange: () => void): () => void {
  return api.settings.onChanged((settings) => {
    current = settings;
    onChange();
  });
}

/** The settings, kept in step across every window. Change them with `api.settings.update`. */
export function useSettings(): Settings {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** `darwin`, `win32` or `linux`; null in the prerendered page and in a normal browser. */
export function usePlatform(): NodeJS.Platform | null {
  return useSyncExternalStore(
    () => () => {},
    () => window.bridge?.platform ?? null,
    () => null,
  );
}
