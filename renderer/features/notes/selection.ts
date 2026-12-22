'use client';

import { useSyncExternalStore } from 'react';
import { api } from '@/lib/api';

/** The open note. Kept outside React so that menus, links and the palette can set it from any page. */
let selected: number | null = null;
const listeners = new Set<() => void>();

export function selectNote(id: number | null): void {
  selected = id;
  for (const listener of listeners) listener();
}

export function requestNote(target: number | 'new'): void {
  if (target === 'new') void api.notes.create({}).then((note) => selectNote(note.id));
  else selectNote(target);
}

export function useSelectedNote(): number | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => selected,
    () => null,
  );
}
