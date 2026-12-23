'use client';

import { useEffect, useEffectEvent } from 'react';

/** Run something on Cmd or Ctrl with a key, wherever the focus is in the window. */
export function useShortcut(key: string, run: () => void): void {
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== key || !(event.metaKey || event.ctrlKey)) return;
    event.preventDefault();
    run();
  });

  useEffect(() => {
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
