export const themes = ['system', 'light', 'dark'] as const;
export const locales = ['en', 'es'] as const;

export type Theme = (typeof themes)[number];
export type Locale = (typeof locales)[number];

export interface Settings {
  theme: Theme;
  locale: Locale;
  spellcheck: boolean;
  openAtLogin: boolean;
}

export const defaultSettings: Settings = {
  theme: 'system',
  locale: 'en',
  spellcheck: true,
  openAtLogin: false,
};
