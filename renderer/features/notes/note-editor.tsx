'use client';

import { useEffect, useRef, useState } from 'react';
import type { Note } from '../../../shared/contract.ts';
import { IpcError } from '../../../shared/ipc.ts';
import { maxTitleLength } from '../../../shared/notes.ts';
import { api } from '@/lib/api';
import { useTranslate } from '@/lib/i18n';
import { useSettings } from '@/lib/settings';
import { useQuery } from '@/lib/use-query';

const saveDelay = 400;

type Draft = Pick<Note, 'title' | 'body'>;

/** `focus` puts the cursor in the note, each time it changes to another number than 0. */
export function NoteEditor({ id, focus }: { id: number; focus: number }) {
  const t = useTranslate();
  const { data: note, error } = useQuery(api.notes.get, id);

  if (error) {
    const isMissing = error instanceof IpcError && error.code === 'NOT_FOUND';
    return (
      <>
        <div className="title-bar" />
        <p className="grid grow place-content-center pb-11 text-quiet">{isMissing ? t('notes.missing') : error.message}</p>
      </>
    );
  }
  return note ? <Fields id={id} initial={note} focus={focus} /> : <div className="title-bar" />;
}

function Fields({ id, initial, focus }: { id: number; initial: Draft; focus: number }) {
  const t = useTranslate();
  const { locale, spellcheck } = useSettings();
  const [draft, setDraft] = useState(initial);
  const { edit, saving } = useAutosave(id);
  const isEmpty = initial.title === '' && initial.body === '';
  const titleInput = useRef<HTMLInputElement>(null);
  const bodyInput = useRef<HTMLTextAreaElement>(null);
  const words = draft.body.match(/[\p{L}\p{N}’'-]+/gu)?.length ?? 0;

  useEffect(() => {
    if (focus) (isEmpty ? titleInput : bodyInput).current?.focus();
  }, [focus, isEmpty]);

  function change(part: Partial<Draft>) {
    const next = { ...draft, ...part };
    setDraft(next);
    edit({ title: next.title, body: next.body });
  }

  return (
    <>
      <div className="title-bar" />
      <div className="mx-auto flex min-h-0 w-full max-w-2xl grow flex-col px-10">
        <input
          ref={titleInput}
          value={draft.title}
          onChange={(event) => change({ title: event.target.value })}
          placeholder={t('notes.titlePlaceholder')}
          aria-label={t('notes.titlePlaceholder')}
          spellCheck={spellcheck}
          maxLength={maxTitleLength}
          className="mb-3 w-full bg-transparent text-2xl font-bold tracking-tight outline-none placeholder:text-quiet/60"
        />
        <textarea
          ref={bodyInput}
          value={draft.body}
          onChange={(event) => change({ body: event.target.value })}
          placeholder={t('notes.bodyPlaceholder')}
          aria-label={t('notes.bodyPlaceholder')}
          spellCheck={spellcheck}
          className="w-full grow resize-none bg-transparent pb-6 text-[15px] leading-7 outline-none placeholder:text-quiet/60"
        />
      </div>
      <footer className="flex h-7 shrink-0 items-center justify-end gap-4 px-4 text-[11px] text-quiet">
        <span className="tabular-nums">{t('notes.words', { count: words.toLocaleString(locale) })}</span>
        <span role="status">{saving ? t('notes.saving') : t('notes.saved')}</span>
      </footer>
    </>
  );
}

/** Saves shortly after the last keystroke, and at once when the note or the window closes. */
function useAutosave(id: number) {
  const [saving, setSaving] = useState(false);
  const pending = useRef<Draft | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const flush = useRef(async () => {
    clearTimeout(timer.current);
    const draft = pending.current;
    if (!draft) return;
    pending.current = null;
    try {
      await api.notes.update({ id, ...draft });
    } catch (error) {
      // Still unsaved, so the next edit or closing the note tries again.
      pending.current ??= draft;
      throw error;
    }
  });

  useEffect(() => {
    const save = flush.current;
    const onHide = () => void save();
    window.addEventListener('pagehide', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      void save();
    };
  }, []);

  function edit(draft: Draft) {
    pending.current = draft;
    setSaving(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      void flush.current().then(() => {
        if (!pending.current) setSaving(false);
      });
    }, saveDelay);
  }

  return { edit, saving };
}
