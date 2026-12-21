import { createInstance } from 'i18next';
import { I18nManager } from 'react-native';
import { initReactI18next } from 'react-i18next';

import { ar } from './ar';
import { en } from './en';
import { es } from './es';
import { fr } from './fr';
import { pt } from './pt';
import { ru } from './ru';
import { sw } from './sw';

// Our own instance rather than i18next's shared default one.
const i18n = createInstance();

// The panel's languages (plan MA-D7, MA-A5): English and French first, then
// the other five. Portuguese follows the panel's pt_BR wording.
export const LANGUAGES = ['en', 'fr', 'es', 'pt', 'ar', 'ru', 'sw'] as const;
export type Language = (typeof LANGUAGES)[number];

/** Each language in its own name, so a person finds theirs whatever is showing. */
export const LANGUAGE_NAMES: Record<Language, string> = {
  en: 'English',
  fr: 'Français',
  es: 'Español',
  pt: 'Português',
  ar: 'العربية',
  ru: 'Русский',
  sw: 'Kiswahili',
};

// The layout uses start/end, never left/right, so right to left only flips.
const RTL = ['ar', 'fa', 'he', 'ur'];

export function isRtl(language: string) {
  return RTL.includes(language);
}

/**
 * Sets the reading direction for this language. React Native applies a new
 * direction only when the app starts again, so this returns true when the
 * person must close and reopen DEKA to see it.
 */
export function applyDirection(language: string) {
  const rtl = isRtl(language);
  if (I18nManager.isRTL === rtl) return false;
  I18nManager.forceRTL(rtl);
  return true;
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
      resources: {
        en: { translation: en }, fr: { translation: fr }, es: { translation: es }, pt: { translation: pt },
        ar: { translation: ar }, ru: { translation: ru }, sw: { translation: sw },
      },
      lng: language,
      fallbackLng: 'en',
      interpolation: { escapeValue: false },
      returnNull: false,
    });
  }
  return i18n;
}

export { i18n };
