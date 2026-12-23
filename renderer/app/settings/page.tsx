'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { locales, themes, type Settings } from '../../../shared/settings.ts';
import { AboutApp } from '@/components/about-app';
import { BackIcon } from '@/components/icons';
import { SecretField } from '@/components/secret-field';
import { Switch } from '@/components/switch';
import { api } from '@/lib/api';
import { localeNames, useTranslate } from '@/lib/i18n';
import { usePlatform, useSettings } from '@/lib/settings';
// #region updater
import { UpdateStatus } from '@/components/update-status';
// #endregion

const update = (change: Partial<Settings>) => void api.settings.update(change);

export default function SettingsPage() {
  const t = useTranslate();
  const platform = usePlatform();
  const settings = useSettings();

  return (
    <main className="flex h-full flex-col">
      <header className={`title-bar flex items-center gap-3 px-3 ${platform === 'darwin' ? 'pl-20' : ''}`}>
        <Link href="/" className="inline-flex items-center gap-1 rounded-md py-1 pr-2 pl-1 font-medium text-quiet transition-colors hover:bg-hover hover:text-ink">
          <BackIcon /> {t('settings.back')}
        </Link>
      </header>

      <div className="grow overflow-y-auto">
        <div className="mx-auto max-w-xl space-y-7 px-8 pt-2 pb-12">
          <h1 className="text-2xl font-bold tracking-tight">{t('settings.title')}</h1>

          <Section title={t('settings.appearance')}>
            <Row label={t('settings.theme')}>
              <div role="radiogroup" aria-label={t('settings.theme')} className="flex rounded-md bg-hover p-0.5">
                {themes.map((theme) => (
                  <label
                    key={theme}
                    className="relative rounded-sm px-2.5 py-1 font-medium text-quiet transition-colors has-checked:bg-raised has-checked:text-ink has-checked:shadow-sm"
                  >
                    {/* A real one, so that the arrow keys work. It covers the label and cannot be seen. */}
                    <input
                      type="radio"
                      name="theme"
                      checked={settings.theme === theme}
                      onChange={() => update({ theme })}
                      className="absolute inset-0 appearance-none rounded-sm"
                    />
                    {t(`theme.${theme}`)}
                  </label>
                ))}
              </div>
            </Row>
            <Row label={t('settings.language')}>
              <select
                value={settings.locale}
                aria-label={t('settings.language')}
                onChange={(event) => {
                  const locale = locales.find((known) => known === event.target.value);
                  if (locale) update({ locale });
                }}
                className="h-7 rounded-md border border-line bg-raised px-2 font-medium"
              >
                {locales.map((locale) => (
                  <option key={locale} value={locale}>{localeNames[locale]}</option>
                ))}
              </select>
            </Row>
          </Section>

          <Section title={t('settings.editing')}>
            <Row label={t('settings.spellcheck')} hint={t('settings.spellcheckHint')}>
              <Switch label={t('settings.spellcheck')} checked={settings.spellcheck} onChange={(spellcheck) => update({ spellcheck })} />
            </Row>
          </Section>

          <Section title={t('settings.system')}>
            {platform !== 'linux' && (
              <Row label={t('settings.openAtLogin')}>
                <Switch label={t('settings.openAtLogin')} checked={settings.openAtLogin} onChange={(openAtLogin) => update({ openAtLogin })} />
              </Row>
            )}
            <Row label={t('settings.secret')} hint={t('settings.secretHint')}>
              <SecretField name="api-token" label={t('settings.secret')} />
            </Row>
            {/* #region updater */}
            <Row label={t('update.title')}>
              <UpdateStatus />
            </Row>
            {/* #endregion */}
          </Section>

          <Section title={t('settings.about')}>
            <AboutApp />
          </Section>
        </div>
      </div>
    </main>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 font-semibold text-quiet">{title}</h2>
      <div className="divide-y divide-line rounded-lg border border-line bg-panel">{children}</div>
    </section>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-6 px-4 py-2.5">
      <div>
        <p className="font-medium">{label}</p>
        {hint && <p className="max-w-64 text-xs text-quiet">{hint}</p>}
      </div>
      {children}
    </div>
  );
}
