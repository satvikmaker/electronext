'use client';

import { Component, type ReactNode } from 'react';
import { useTranslate } from '@/lib/i18n';
import { reportError } from '@/lib/report-error';
import { Button } from './button';

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  override state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  override componentDidCatch(error: Error): void {
    reportError(error);
  }

  override render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;
    return <ErrorScreen message={error.message} onRetry={() => this.setState({ error: null })} />;
  }
}

function ErrorScreen({ message, onRetry }: { message: string; onRetry: () => void }) {
  const t = useTranslate();
  return (
    <main className="grid h-full place-content-center justify-items-center gap-4 p-8 text-center">
      <h1 className="text-lg font-semibold">{t('error.title')}</h1>
      <p className="selectable max-w-md text-quiet">{message}</p>
      <Button onClick={onRetry}>{t('error.retry')}</Button>
    </main>
  );
}
