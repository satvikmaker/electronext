'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { themes } from '../../shared/settings.ts';
import { api } from '@/lib/api';
import { useTranslate } from '@/lib/i18n';
import { CommandIcon, SearchIcon } from './icons';
// #region example
import { requestNote } from '@/features/notes/selection';
import { useQuery } from '@/lib/use-query';
import { NoteIcon } from './icons';
// #endregion

interface Item {
  id: string;
  label: string;
  icon: ReactNode;
  run: () => void;
}

/** Cmd+K or Ctrl+K: search and run anything in the app. */
export function CommandPalette() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'k' || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      setIsOpen((open) => !open);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (isOpen) dialog.current?.showModal();
    else dialog.current?.close();
  }, [isOpen]);

  return (
    <dialog
      ref={dialog}
      onCancel={() => setIsOpen(false)}
      // Arrives a moment after Escape. By then the palette may have been opened again.
      onClose={(event) => setIsOpen(event.currentTarget.open)}
      onClick={(event) => event.target === dialog.current && setIsOpen(false)}
      className="mx-auto mt-[14vh] w-full max-w-lg overflow-hidden rounded-xl border border-line bg-raised text-ink shadow-2xl backdrop:bg-black/30"
    >
      {isOpen && <Palette onDone={() => setIsOpen(false)} />}
    </dialog>
  );
}

function Palette({ onDone }: { onDone: () => void }) {
  const t = useTranslate();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const items = useItems(query);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    list.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  function run(item: Item | undefined) {
    if (!item) return;
    onDone();
    item.run();
  }

  function onKeyDown(event: KeyboardEvent) {
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (step && items.length > 0) {
      event.preventDefault();
      setActive((active + step + items.length) % items.length);
    }
    if (event.key === 'Enter') run(items[active]);
  }

  return (
    <div onKeyDown={onKeyDown}>
      <label className="flex items-center gap-2.5 border-b border-line px-4 text-quiet">
        <SearchIcon />
        <input
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-items"
          aria-activedescendant={items[active] && `palette-${items[active].id}`}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          placeholder={t('palette.placeholder')}
          className="h-12 grow bg-transparent text-[15px] text-ink outline-none placeholder:text-quiet"
        />
      </label>
      <ul ref={list} id="palette-items" role="listbox" aria-label={t('palette.commands')} className="max-h-80 overflow-y-auto p-1.5">
        {items.map((item, index) => (
          <li
            key={item.id}
            id={`palette-${item.id}`}
            role="option"
            aria-selected={index === active}
            onClick={() => run(item)}
            onPointerMove={() => setActive(index)}
            className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-quiet aria-selected:bg-selected"
          >
            {item.icon}
            <span className="truncate text-ink">{item.label}</span>
          </li>
        ))}
        {items.length === 0 && <li className="px-2.5 py-8 text-center text-quiet">{t('palette.empty', { query })}</li>}
      </ul>
    </div>
  );
}

/** Add your own commands here. */
function useItems(query: string): Item[] {
  const t = useTranslate();
  const router = useRouter();
  const icon = <CommandIcon />;

  const commands: Item[] = [
    // #region example
    { id: 'new-note', label: t('notes.new'), icon, run: () => (requestNote('new'), router.push('/')) },
    // #endregion
    { id: 'home', label: t('command.home'), icon, run: () => router.push('/') },
    { id: 'settings', label: t('command.settings'), icon, run: () => router.push('/settings') },
    ...themes.map((theme) => ({
      id: `theme-${theme}`,
      label: t('command.theme', { theme: t(`theme.${theme}`) }),
      icon,
      run: () => void api.settings.update({ theme }),
    })),
  ];
  const matches = commands.filter(({ label }) => label.toLowerCase().includes(query.trim().toLowerCase()));

  // #region example
  const { data: notes = [] } = useQuery(api.notes.list, { search: query });
  matches.push(
    ...notes.slice(0, 20).map((note) => ({
      id: `note-${note.id}`,
      label: note.title || t('notes.untitled'),
      icon: <NoteIcon />,
      run: () => (requestNote(note.id), router.push('/')),
    })),
  );
  // #endregion
  return matches;
}
