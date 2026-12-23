'use client';

import Link from 'next/link';
import { useEffect, useRef, type KeyboardEvent } from 'react';
import type { NoteSummary } from '../../../shared/contract.ts';
import { maxListed } from '../../../shared/notes.ts';
import { Button } from '@/components/button';
import { ImportIcon, PinIcon, PlusIcon, SearchIcon, SettingsIcon } from '@/components/icons';
import { api } from '@/lib/api';
import { formatWhen } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import { usePlatform, useSettings } from '@/lib/settings';
import { useShortcut } from '@/lib/use-shortcut';
import { requestNote, selectNote } from './selection';

interface NoteListProps {
  /** Undefined until they have loaded. */
  notes: NoteSummary[] | undefined;
  error: Error | undefined;
  search: string;
  onSearch: (search: string) => void;
  selected: number | null;
}

export function NoteList({ notes: loaded, error, search, onSearch, selected }: NoteListProps) {
  const notes = loaded ?? [];
  const t = useTranslate();
  const platform = usePlatform();
  const searchInput = useRef<HTMLInputElement>(null);

  useShortcut('f', () => searchInput.current?.select());

  const index = notes.findIndex((note) => note.id === selected);
  const current = notes[index];

  /** For the search field and the list, which are used as one. */
  function onKeyDown(event: KeyboardEvent) {
    // While someone composes a Chinese, Japanese or Korean word, these keys are part of that.
    if (event.nativeEvent.isComposing) return;
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (step) {
      event.preventDefault();
      const next = notes[Math.min(Math.max(index + step, 0), notes.length - 1)];
      if (next) selectNote(next.id);
    } else if (event.key === 'Enter') {
      // Otherwise the editor, which has the cursor by then, gets a new line.
      event.preventDefault();
      if (current) requestNote(current.id);
      else if (notes[0]) selectNote(notes[0].id);
    }
  }

  async function remove(note: NoteSummary) {
    const title = note.title || t('notes.untitled');
    const isSure = await api.app.confirm({ message: t('notes.deleteConfirm', { title }), action: t('notes.delete') });
    if (!isSure) return;
    if (note === current) selectNote((notes[index + 1] ?? notes[index - 1])?.id ?? null);
    await api.notes.remove(note.id);
  }

  async function showMenu(note: NoteSummary) {
    const choice = await api.app.showMenu([
      { id: 'pin', label: note.pinned ? t('notes.unpin') : t('notes.pin') },
      { id: 'export', label: t('notes.export') },
      'separator',
      { id: 'delete', label: t('notes.delete') },
    ]);
    if (choice === 'pin') await api.notes.update({ id: note.id, pinned: !note.pinned });
    if (choice === 'export') await api.notes.exportFile(note.id);
    if (choice === 'delete') await remove(note);
  }

  return (
    <aside className="flex min-h-0 flex-col border-r border-line bg-panel">
      <header className={`title-bar flex items-center justify-end gap-1 px-2 ${platform === 'darwin' ? 'pl-20' : ''}`}>
        <Button variant="quiet" shape="icon" aria-label={t('notes.new')} title={t('notes.new')} onClick={() => requestNote('new')}>
          <PlusIcon />
        </Button>
      </header>

      <label className="mx-3 mb-2 flex h-8 items-center gap-2 rounded-md border border-line bg-raised px-2 text-quiet focus-within:outline-2 focus-within:outline-(--focus)">
        <SearchIcon className="size-3.5 shrink-0" />
        <input
          ref={searchInput}
          type="search"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={t('notes.search')}
          maxLength={200}
          className="min-w-0 grow bg-transparent text-ink outline-none placeholder:text-quiet"
        />
      </label>

      {error && <p role="alert" className="selectable px-4 pb-2 text-danger">{error.message}</p>}
      {loaded?.length === 0 ? (
        <div className="grow px-4 pt-6 text-center">
          <p className="font-medium">{search ? t('notes.noMatch', { query: search }) : t('notes.empty')}</p>
          {!search && <p className="mt-1 text-quiet">{t('notes.emptyHint')}</p>}
        </div>
      ) : (
        <ul
          role="listbox"
          aria-label={t('notes.list')}
          aria-activedescendant={current && `note-${current.id}`}
          tabIndex={0}
          onKeyDown={(event) => {
            const isDelete = event.key === 'Delete' || (event.key === 'Backspace' && event.metaKey);
            if (isDelete && current) void remove(current);
            else onKeyDown(event);
          }}
          // The menu key has no button. With the mouse, the note under it handles this.
          onContextMenu={(event) => event.button === -1 && current && void showMenu(current)}
          className="grow space-y-px overflow-y-auto px-2 pb-2 -outline-offset-2"
        >
          {notes.map((note) => (
            <NoteItem key={note.id} note={note} selected={note === current} onContextMenu={() => void showMenu(note)} />
          ))}
          {notes.length === maxListed && (
            <li role="presentation" className="px-2.5 py-3 text-center text-quiet">{t('notes.more', { count: maxListed })}</li>
          )}
        </ul>
      )}

      <footer className="flex items-center justify-between border-t border-line p-2">
        <Button variant="quiet" onClick={() => void api.notes.import({})}>
          <ImportIcon /> {t('notes.import')}
        </Button>
        <Link
          href="/settings"
          aria-label={t('settings.title')}
          title={t('settings.title')}
          className="rounded-md p-1.5 text-quiet transition-colors hover:bg-hover hover:text-ink"
        >
          <SettingsIcon />
        </Link>
      </footer>
    </aside>
  );
}

function NoteItem({ note, selected, onContextMenu }: { note: NoteSummary; selected: boolean; onContextMenu: () => void }) {
  const t = useTranslate();
  const { locale } = useSettings();
  const element = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (selected) element.current?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  return (
    <li
      ref={element}
      id={`note-${note.id}`}
      role="option"
      aria-selected={selected}
      onClick={() => selectNote(note.id)}
      onContextMenu={(event) => event.button !== -1 && onContextMenu()}
      className="rounded-md px-2.5 py-2 hover:bg-hover aria-selected:bg-selected"
    >
      <div className="flex items-center gap-1.5">
        {note.pinned && <PinIcon className="size-3 shrink-0 text-quiet" />}
        <span className="grow truncate font-semibold">{note.title || t('notes.untitled')}</span>
        <time className="shrink-0 text-[11px] text-quiet tabular-nums">{formatWhen(note.updatedAt, locale)}</time>
      </div>
      <p className="truncate text-quiet">{note.excerpt || '\u00A0'}</p>
    </li>
  );
}
