'use client';

import Link from 'next/link';
import { AboutApp } from '@/components/about-app';
import { SettingsIcon } from '@/components/icons';
import { useTranslate } from '@/lib/i18n';

export default function HomePage() {
  const t = useTranslate();

  return (
    <main className="flex h-full flex-col">
      <header className="title-bar drag flex items-center justify-end px-3">
        <Link
          href="/settings"
          aria-label={t('settings.title')}
          title={t('settings.title')}
          className="rounded-md p-1.5 text-quiet transition-colors hover:bg-hover hover:text-ink"
        >
          <SettingsIcon />
        </Link>
      </header>
      <div className="grid grow place-content-center gap-5 pb-11">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">It works</h1>
          <p className="mt-1 text-quiet">
            Edit <code className="font-mono text-ink">renderer/app/page.tsx</code> and save.
          </p>
        </div>
        {/* Comes from the main process: see `app.info` in shared/contract.ts. */}
        <div className="rounded-lg border border-line bg-panel">
          <AboutApp />
        </div>
      </div>
    </main>
  );
}
