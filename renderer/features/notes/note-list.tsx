'use client';

import Link from 'next/link';
import { useEffect, useRef, type KeyboardEvent } from 'react';
import type { NoteSummary } from '../../../shared/contract.ts';
import { Button } from '@/components/button';
import { ImportIcon, PinIcon, PlusIcon, SearchIcon, SettingsIcon } from '@/components/icons';
import { api } from '@/lib/api';
import { formatWhen } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import { usePlatform, useSettings } from '@/lib/settings';
import { requestNote, selectNote } from './selection';

interface NoteListProps {
  notes: NoteSummary[] | undefined;
  search: string;
  onSearch: (search: string) => void;
  selected: number | null;
  /** Move on to the editor. */
  onOpen: () => void;
}

export function NoteList({ notes, search, onSearch, selected, onOpen }: NoteListProps) {
  const t = useTranslate();
  const platform = usePlatform();
  const searchInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onFind = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'f' && (event.metaKey || event.ctrlKey)) searchInput.current?.select();
    };
    window.addEventListener('keydown', onFind);
    return () => window.removeEventListener('keydown', onFind);
  }, []);

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Enter' && selected !== null) onOpen();
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (!step || !notes?.length) return;
    event.preventDefault();
    const index = notes.findIndex((note) => note.id === selected);
    const next = notes[Math.min(Math.max(index + step, 0), notes.length - 1)];
    if (next) selectNote(next.id);
  }

  return (
    <aside className="flex min-h-0 flex-col border-r border-line bg-panel" onKeyDown={onKeyDown}>
      <header className={`title-bar drag flex items-center justify-end gap-1 px-2 ${platform === 'darwin' ? 'pl-20' : ''}`}>
        <Button variant="quiet" className="px-1.5" aria-label={t('notes.new')} title={t('notes.new')} onClick={() => requestNote('new')}>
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
          placeholder={t('notes.search')}
          className="min-w-0 grow bg-transparent text-ink outline-none placeholder:text-quiet"
        />
      </label>

      {notes?.length === 0 ? (
        <div className="grow px-4 pt-6 text-center">
          <p className="font-medium">{search ? t('notes.noMatch', { query: search }) : t('notes.empty')}</p>
          {!search && <p className="mt-1 text-quiet">{t('notes.emptyHint')}</p>}
        </div>
      ) : (
        <ul role="listbox" aria-label={t('command.home')} tabIndex={0} className="grow space-y-px overflow-y-auto px-2 pb-2 outline-none">
          {notes?.map((note) => <NoteItem key={note.id} note={note} selected={note.id === selected} />)}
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

function NoteItem({ note, selected }: { note: NoteSummary; selected: boolean }) {
  const t = useTranslate();
  const { locale } = useSettings();
  const element = useRef<HTMLLIElement>(null);
  const title = note.title || t('notes.untitled');

  useEffect(() => {
    if (selected) element.current?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  async function showMenu() {
    const choice = await api.app.showMenu([
      { id: 'pin', label: note.pinned ? t('notes.unpin') : t('notes.pin') },
      { id: 'export', label: t('notes.export') },
      'separator',
      { id: 'delete', label: t('notes.delete') },
    ]);
    if (choice === 'pin') await api.notes.update({ id: note.id, pinned: !note.pinned });
    if (choice === 'export') await api.notes.exportFile(note.id);
    if (choice === 'delete' && window.confirm(t('notes.deleteConfirm', { title }))) {
      if (selected) selectNote(null);
      await api.notes.remove(note.id);
    }
  }

  return (
    <li
      ref={element}
      role="option"
      aria-selected={selected}
      onClick={() => selectNote(note.id)}
      onContextMenu={() => void showMenu()}
      className="rounded-md px-2.5 py-2 hover:bg-hover aria-selected:bg-selected"
    >
      <div className="flex items-center gap-1.5">
        {note.pinned && <PinIcon className="size-3 shrink-0 text-quiet" />}
        <span className="grow truncate font-semibold">{title}</span>
        <time className="shrink-0 text-[11px] text-quiet tabular-nums">{formatWhen(note.updatedAt, locale)}</time>
      </div>
      <p className="truncate text-quiet">{note.excerpt || '\u00A0'}</p>
    </li>
  );
}
