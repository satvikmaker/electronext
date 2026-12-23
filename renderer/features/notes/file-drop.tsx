'use client';

import { useEffect, useState, type DragEvent, type ReactNode } from 'react';
import type { ImportProgress } from '../../../shared/contract.ts';
import { api, bridge } from '@/lib/api';
import { useTranslate } from '@/lib/i18n';

/** Import Markdown files and folders dropped anywhere on the page, and show how it is going. */
export function FileDrop({ children }: { children: ReactNode }) {
  const t = useTranslate();
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const skipped = progress?.skipped ?? 0;
  const finished = progress !== null && progress.done === progress.total;

  useEffect(() => api.notes.onImportProgress(setProgress), []);

  useEffect(() => {
    if (!finished) return;
    const timer = setTimeout(() => setProgress(null), skipped ? 10_000 : 2_500);
    return () => clearTimeout(timer);
  }, [finished, skipped]);

  function onDrop(event: DragEvent) {
    // Text that is dragged into the editor is not ours to take.
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    setDragging(false);
    const paths = Array.from(event.dataTransfer.files, (file) => bridge().pathForFile(file)).filter(Boolean);
    if (paths.length > 0) void api.notes.import({ paths });
  }

  return (
    <div
      className="relative h-full"
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes('Files')) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        const enters = event.relatedTarget;
        if (!(enters instanceof Node && event.currentTarget.contains(enters))) setDragging(false);
      }}
      onDrop={onDrop}
    >
      {children}
      {dragging && (
        <div className="pointer-events-none absolute inset-2 grid place-content-center rounded-lg border-2 border-dashed border-ink/40 bg-page/80 text-base font-semibold">
          {t('notes.drop')}
        </div>
      )}
      {progress && (
        <p role="status" className="absolute right-4 bottom-10 max-w-72 rounded-md border border-line bg-raised px-3 py-2 font-medium shadow-lg">
          {finished
            ? t('notes.imported', { count: progress.total })
            : t('notes.importing', { done: progress.done, total: progress.total })}
          {skipped > 0 && <span className="block text-danger">{t('notes.skipped', { count: skipped })}</span>}
        </p>
      )}
    </div>
  );
}
