import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import {
  i18nResources,
  isSupportedLanguage,
  type SupportedLanguage,
} from '@medonly/shared-i18n';

export const LANG_STORAGE_KEY = 'medonly_lang';

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: i18nResources,
    fallbackLng: 'en',
    supportedLngs: ['en', 'hi', 'bn', 'mr', 'ta'],
    interpolation: { escapeValue: false },
    detection: {
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: LANG_STORAGE_KEY,
      caches: ['localStorage'],
    },
    react: { useSuspense: false },
  });

export function normalizeLang(code?: string | null): SupportedLanguage {
  const short = (code || 'en').slice(0, 2).toLowerCase();
  return isSupportedLanguage(short) ? short : 'en';
}

export default i18n;
