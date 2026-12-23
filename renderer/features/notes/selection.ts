'use client';

import { useSyncExternalStore } from 'react';
import { api } from '@/lib/api';

interface Selection {
  /** The open note. */
  id: number | null;
  /** Goes up each time the cursor should move to the editor. Zero while someone looks through the list. */
  focus: number;
}

/** Kept outside React so that menus, links and the palette can set it from any page. */
let selection: Selection = { id: null, focus: 0 };
let requests = 0;
const listeners = new Set<() => void>();

function set(next: Selection): void {
  selection = next;
  for (const listener of listeners) listener();
}

/** Show a note, and leave the cursor where it is. */
export function selectNote(id: number | null): void {
  set({ id, focus: 0 });
}

/** Open a note to write in it. */
export function requestNote(target: number | 'new'): void {
  if (target === 'new') void api.notes.create({}).then((note) => requestNote(note.id));
  else set({ id: target, focus: ++requests });
}

const nothing: Selection = { id: null, focus: 0 };

export function useSelection(): Selection {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => selection,
    () => nothing,
  );
}
