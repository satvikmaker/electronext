'use client';

import { useState, type KeyboardEvent } from 'react';
import { maxTitleLength } from '../../../shared/note-limits.ts';
import { Button } from '@/components/button';
import { api } from '@/lib/api';
import { useTranslate } from '@/lib/i18n';
import { usePlatform } from '@/lib/settings';

/** The small window behind the global shortcut. */
export function QuickCapture() {
  const t = useTranslate();
  const platform = usePlatform();
  const [text, setText] = useState('');

  async function save() {
    const [title = '', ...rest] = text.trim().split('\n');
    if (title) await api.notes.create({ title: title.slice(0, maxTitleLength), body: rest.join('\n').trim() });
    window.close();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') window.close();
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) void save();
  }

  return (
    <main className="flex h-full flex-col" onKeyDown={onKeyDown}>
      <div className="title-bar drag grid place-content-center font-semibold text-quiet">{t('notes.new')}</div>
      <textarea
        autoFocus
        value={text}
        onChange={(event) => setText(event.target.value)}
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
