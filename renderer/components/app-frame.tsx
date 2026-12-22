'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useEffectEvent, useState, useSyncExternalStore, type ReactNode } from 'react';
import { IpcError } from '../../shared/ipc.ts';
import { api } from '@/lib/api';
import { useRunCommand } from '@/lib/commands';
import { useTranslate } from '@/lib/i18n';
import { reportError } from '@/lib/report-error';
import { usePlatform, useSettings } from '@/lib/settings';
import { Button } from './button';
import { CommandPalette } from './command-palette';
import { ErrorBoundary } from './error-boundary';

/** What every window has in common: errors, language, and commands from the main process. */
export function AppFrame({ children }: { children: ReactNode }) {
  const { locale } = useSettings();
  const platform = usePlatform();
  const isMainWindow = usePathname() !== '/quick/';
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    const onError = (event: ErrorEvent) => reportError(event.error ?? event.message);
    const onRejection = ({ reason }: PromiseRejectionEvent) => {
      reportError(reason);
      // A call failed and its caller did not handle it, so nothing on the page shows
      // that it did. This is what makes `void api.settings.update(…)` safe to write.
      if (reason instanceof IpcError) setFailure(reason.message);
    };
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
        {failure !== null && <FailureNotice message={failure} onDismiss={() => setFailure(null)} />}
      </div>
    </ErrorBoundary>
  );
}

/** Tells the main process that the window can be shown, then does what it asks. */
function MainProcessCommands() {
  const run = useEffectEvent(useRunCommand());

  useEffect(() => {
    const unsubscribe = api.app.onCommand(run);
    void api.app.ready().then((command) => command && run(command));
    return unsubscribe;
  }, []);

  return null;
}

function FailureNotice({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  const t = useTranslate();
  return (
    <div role="alert" className="fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-md items-center gap-3 rounded-md border border-line bg-raised px-3 py-2 shadow-lg">
      <p className="selectable max-h-32 grow overflow-y-auto text-danger">{t('error.failed', { message })}</p>
      <Button onClick={onDismiss}>{t('error.dismiss')}</Button>
    </div>
  );
}

/** `npm run dev` also serves the page to a normal browser, where nothing would work. */
function BrowserNotice() {
  const t = useTranslate();
  const isOutsideApp = useSyncExternalStore(() => () => {}, () => !window.bridge, () => false);
  if (!isOutsideApp) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-content-center gap-2 bg-page p-8 text-center">
      <h1 className="text-lg font-semibold">{t('error.browser')}</h1>
      <p className="max-w-sm text-quiet">{t('error.browserHint')}</p>
    </div>
  );
}
