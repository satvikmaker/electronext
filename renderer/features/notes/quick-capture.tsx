'use client';

import { useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import { splitTitle } from '../../../shared/notes.ts';
import { Button } from '@/components/button';
import { api } from '@/lib/api';
import { useTranslate } from '@/lib/i18n';
import { usePlatform } from '@/lib/settings';

const draftKey = 'quick-capture';

/** The small window behind the global shortcut. What is written in it is kept until it is saved. */
export function QuickCapture() {
  const t = useTranslate();
  const platform = usePlatform();
  const draft = useSyncExternalStore(() => () => {}, () => localStorage.getItem(draftKey) ?? '', () => '');
  const [typed, setTyped] = useState<string | null>(null);
  const text = typed ?? draft;
  const isSaving = useRef(false);

  function change(next: string) {
    setTyped(next);
    localStorage.setItem(draftKey, next);
  }

  async function save() {
    // The key repeats while it is held down.
    if (isSaving.current || !text.trim()) return;
    isSaving.current = true;
    try {
      await api.notes.create(splitTitle(text));
      localStorage.removeItem(draftKey);
      window.close();
    } finally {
      isSaving.current = false;
    }
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape') window.close();
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) void save();
  }

  return (
    <main className="flex h-full flex-col" onKeyDown={onKeyDown}>
      <div className="title-bar grid place-content-center font-semibold text-quiet">{t('notes.new')}</div>
      <textarea
        autoFocus
        value={text}
        onChange={(event) => change(event.target.value)}
        placeholder={t('quick.placeholder')}
        aria-label={t('quick.placeholder')}
        className="grow resize-none bg-transparent px-5 text-[15px] leading-7 outline-none placeholder:text-quiet/70"
      />
      <footer className="flex justify-end p-3">
        <Button variant="primary" disabled={!text.trim()} onClick={() => void save()}>
          {t('quick.save')}
          <kbd className="font-sans opacity-60">{platform === 'darwin' ? '⌘↩' : 'Ctrl ↩'}</kbd>
        </Button>
      </footer>
    </main>
  );
}
