import { createInstance } from 'i18next';
import { I18nManager } from 'react-native';
import { initReactI18next } from 'react-i18next';

import { en } from './en';
import { fr } from './fr';

// Our own instance rather than i18next's shared default one.
const i18n = createInstance();

export const LANGUAGES = ['en', 'fr'] as const;
export type Language = (typeof LANGUAGES)[number];

// Arabic follows (plan MA-D7); the layout already uses start/end, never left/right.
const RTL = ['ar', 'fa', 'he', 'ur'];

export function isRtl(language: string) {
  return RTL.includes(language);
}

/** The first supported language from a list of preferences, else English. */
export function pickLanguage(preferred: (string | null | undefined)[]): Language {
  for (const code of preferred) {
    const base = code?.toLowerCase().split(/[-_]/)[0];
    if (base && (LANGUAGES as readonly string[]).includes(base)) return base as Language;
  }
  return 'en';
}

export function setupI18n(language: Language) {
  I18nManager.allowRTL(true);
  if (!i18n.isInitialized) {
    void i18n.use(initReactI18next).init({
      resources: { en: { translation: en }, fr: { translation: fr } },
      lng: language,
      fallbackLng: 'en',
      interpolation: { escapeValue: false },
      returnNull: false,
    });
  }
  return i18n;
}

export { i18n };
