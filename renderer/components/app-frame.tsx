'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useEffectEvent, type ReactNode } from 'react';
import type { AppCommand } from '../../shared/contract.ts';
import { api } from '@/lib/api';
import { useTranslate } from '@/lib/i18n';
import { usePlatform, useSettings } from '@/lib/settings';
import { CommandPalette } from './command-palette';
import { ErrorBoundary, reportError } from './error-boundary';
// #region example
import { requestNote } from '@/features/notes/selection';
// #endregion

/** What every window has in common: errors, language, and commands from the main process. */
export function AppFrame({ children }: { children: ReactNode }) {
  const { locale } = useSettings();
  const platform = usePlatform();
  const isMainWindow = usePathname() !== '/quick/';

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    const onError = (event: ErrorEvent) => reportError(event.error ?? event.message);
    const onRejection = (event: PromiseRejectionEvent) => reportError(event.reason);
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);

  return (
    <ErrorBoundary>
      <div className="h-full" data-platform={platform ?? undefined}>
        <BrowserNotice />
        {children}
        {isMainWindow && <CommandPalette />}
        {platform && <MainProcessCommands />}
      </div>
    </ErrorBoundary>
  );
}

/** Tells the main process that the window can be shown, then does what it asks. */
function MainProcessCommands() {
  const router = useRouter();

  const run = useEffectEvent((command: AppCommand) => {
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
  });

  useEffect(() => {
    const unsubscribe = api.app.onCommand(run);
    void api.app.ready().then((command) => command && run(command));
    return unsubscribe;
  }, []);

  return null;
}

/** `npm run dev` also serves the page to a normal browser, where nothing would work. */
function BrowserNotice() {
  const t = useTranslate();
  const platform = usePlatform();
  if (platform !== null || typeof window === 'undefined' || window.bridge) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-content-center gap-2 bg-page p-8 text-center">
      <h1 className="text-lg font-semibold">{t('error.browser')}</h1>
      <p className="max-w-sm text-quiet">{t('error.browserHint')}</p>
    </div>
  );
}
