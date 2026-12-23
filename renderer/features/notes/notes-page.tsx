'use client';

import { useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useTranslate } from '@/lib/i18n';
import { usePlatform } from '@/lib/settings';
import { useQuery } from '@/lib/use-query';
import { FileDrop } from './file-drop';
import { NoteEditor } from './note-editor';
import { NoteList } from './note-list';
import { useSelectedNote } from './selection';

export function NotesPage() {
  const selected = useSelectedNote();
  const [search, setSearch] = useState('');
  const { data: notes, error } = useQuery(api.notes.list, { search }, api.notes.onChanged);
  const editor = useRef<HTMLElement>(null);

  return (
    <FileDrop>
      <div className="grid h-full grid-cols-[272px_1fr]">
        <NoteList
          notes={notes}
          error={error}
          search={search}
          onSearch={setSearch}
          selected={selected}
          onOpen={() => editor.current?.querySelector('textarea')?.focus()}
        />
        <main ref={editor} className="flex min-w-0 flex-col">
          {selected === null ? (
            <>
              <div className="title-bar" />
              <Shortcuts />
            </>
          ) : (
            <NoteEditor key={selected} id={selected} />
          )}
        </main>
      </div>
    </FileDrop>
  );
}

/** What to do when no note is open. */
function Shortcuts() {
  const t = useTranslate();
  const platform = usePlatform();
  if (!platform) return null;
  const [command, shift] = platform === 'darwin' ? ['⌘', '⇧'] : ['Ctrl ', 'Shift '];
  const shortcuts = [
    [t('notes.new'), `${command}N`],
    [t('palette.commands'), `${command}K`],
    [t('notes.quickCapture'), `${shift}${command}Space`],
  ] as const;

  return (
    <dl className="grid grow grid-cols-[auto_auto] place-content-center items-center gap-x-8 gap-y-3 pb-11 text-quiet">
      {shortcuts.map(([label, keys]) => (
        <div key={label} className="contents">
          <dt>{label}</dt>
          <dd className="justify-self-end rounded-sm border border-line px-1.5 py-0.5 text-xs text-ink">{keys}</dd>
        </div>
      ))}
    </dl>
  );
}
