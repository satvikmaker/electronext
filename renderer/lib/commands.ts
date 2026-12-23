'use client';

import { useRouter } from 'next/navigation';
import type { AppCommand } from '../../shared/contract.ts';
// #region example
import { requestNote } from '@/features/notes/selection';
// #endregion

/** Carries out a command, whether it comes from a menu, a deep link or the palette. */
export function useRunCommand(): (command: AppCommand) => void {
  const router = useRouter();

  return (command) => {
    // Whatever is open on top, such as the palette, would hide where the command leads.
    for (const dialog of document.querySelectorAll('dialog')) dialog.close();
    switch (command.type) {
      case 'navigate':
        router.push(command.to);
        break;
      // #region example
      case 'new-note':
        requestNote('new');
        router.push('/');
        break;
      case 'open-note':
        requestNote(command.id);
        router.push('/');
        break;
      // #endregion
    }
  };
}
