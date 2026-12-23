'use client';

import Link from 'next/link';
import { useTranslate } from '@/lib/i18n';

export default function NotFound() {
  const t = useTranslate();
  return (
    <main className="grid h-full place-content-center gap-3 text-center">
      <h1 className="text-lg font-semibold">{t('error.notFound')}</h1>
      <Link href="/" className="underline underline-offset-4">
        {t('command.home')}
      </Link>
    </main>
  );
}
