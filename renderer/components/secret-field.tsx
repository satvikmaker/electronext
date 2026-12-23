'use client';

import { useEffect, useState, type SubmitEvent } from 'react';
import { IpcError } from '../../shared/ipc.ts';
import { api } from '@/lib/api';
import { useTranslate } from '@/lib/i18n';
import { Button } from './button';

/** Stores a secret in the main process. The value never comes back to this page. */
export function SecretField({ name, label }: { name: string; label: string }) {
  const t = useTranslate();
  const [stored, setStored] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    void api.secrets.has(name).then(setStored);
  }, [name]);

  async function save(event: SubmitEvent) {
    event.preventDefault();
    try {
      await api.secrets.set({ key: name, value });
      setStored(true);
      setValue('');
      setError('');
    } catch (failure) {
      const isUnavailable = failure instanceof IpcError && failure.code === 'UNAVAILABLE';
      if (isUnavailable) setError(t('settings.secretUnavailable'));
      else setError(failure instanceof Error ? failure.message : String(failure));
    }
  }

  if (stored) {
    return (
      <div className="flex items-center gap-2">
        <span className="text-quiet">{t('settings.secretStored')}</span>
        <Button onClick={() => void api.secrets.remove(name).then(() => setStored(false))}>{t('settings.secretRemove')}</Button>
      </div>
    );
  }

  return (
    <form onSubmit={(event) => void save(event)} className="flex shrink-0 flex-wrap justify-end gap-2">
      <input
        type="password"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        aria-label={label}
        className="h-7 w-36 rounded-md border border-line bg-raised px-2"
      />
      <Button type="submit" disabled={!value}>{t('settings.secretSave')}</Button>
      {error && <p role="alert" className="max-w-56 basis-full text-right text-xs text-danger">{error}</p>}
    </form>
  );
}
