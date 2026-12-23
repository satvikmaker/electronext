'use client';

import { useEffect, useState } from 'react';
import type { UpdateState } from '../../shared/contract.ts';
import { api } from '@/lib/api';
import { useTranslate, type Translate } from '@/lib/i18n';
import { Button } from './button';

export function UpdateStatus() {
  const t = useTranslate();
  const [state, setState] = useState<UpdateState | null>(null);

  useEffect(() => {
    // An event that arrives before the answer is newer.
    void api.updater.state().then((first) => setState((current) => current ?? first));
    return api.updater.onState(setState);
  }, []);

  if (!state) return null;
  return (
    <div className="flex items-center gap-3">
      <span className="text-right text-quiet" role="status">{describe(state, t)}</span>
      {state.status === 'ready' && (
        <Button variant="primary" onClick={() => void api.updater.install()}>{t('update.install')}</Button>
      )}
      {(state.status === 'idle' || state.status === 'error') && (
        <Button onClick={() => void api.updater.check()}>{t('update.check')}</Button>
      )}
    </div>
  );
}

function describe(state: UpdateState, t: Translate): string {
  switch (state.status) {
    case 'unsupported':
      return t('update.unsupported');
    case 'idle':
      return state.checkedAt ? t('update.current') : t('update.idle');
    case 'checking':
      return t('update.checking');
    case 'downloading':
      return t('update.downloading', { version: state.version, percent: Math.round(state.percent) });
    case 'ready':
      return t('update.ready', { version: state.version });
    case 'error':
      return t('update.error', { message: state.message });
  }
}
