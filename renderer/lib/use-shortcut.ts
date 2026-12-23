'use client';

import { useEffect, useEffectEvent } from 'react';

/** Run something on Cmd (macOS) or Ctrl with a letter, wherever the focus is in the window. */
export function useShortcut(letter: string, run: () => void): void {
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (letterOf(event) !== letter || !hasOnlyCommandKey(event)) return;
    event.preventDefault();
    run();
  });

  useEffect(() => {
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}

/** On a keyboard without Latin letters, such as a Russian one, the place of the key decides. */
function letterOf({ key, code }: KeyboardEvent): string {
  return (/^[a-z]$/i.test(key) ? key : code.replace(/^Key/, '')).toLowerCase();
}

/** With Ctrl, macOS moves the cursor and deletes text. AltGr, which types letters, arrives as Ctrl and Alt. */
function hasOnlyCommandKey({ metaKey, ctrlKey, altKey, shiftKey }: KeyboardEvent): boolean {
  if (altKey || shiftKey) return false;
  return window.bridge?.platform === 'darwin' ? metaKey && !ctrlKey : ctrlKey && !metaKey;
}
