import en from './locales/en.json';
import hi from './locales/hi.json';
import bn from './locales/bn.json';
import mr from './locales/mr.json';
import ta from './locales/ta.json';

export type SupportedLanguage = 'en' | 'hi' | 'bn' | 'mr' | 'ta';

export interface LanguageOption {
  code: SupportedLanguage;
  nativeName: string;
  englishName: string;
  bcp47: string;
  dir: 'ltr';
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', nativeName: 'English', englishName: 'English', bcp47: 'en-IN', dir: 'ltr' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', bcp47: 'hi-IN', dir: 'ltr' },
  { code: 'bn', nativeName: 'বাংলা', englishName: 'Bengali', bcp47: 'bn-IN', dir: 'ltr' },
  { code: 'mr', nativeName: 'मराठी', englishName: 'Marathi', bcp47: 'mr-IN', dir: 'ltr' },
  { code: 'ta', nativeName: 'தமிழ்', englishName: 'Tamil', bcp47: 'ta-IN', dir: 'ltr' },
];

export const SUPPORTED_LANGUAGE_CODES: SupportedLanguage[] = ['en', 'hi', 'bn', 'mr', 'ta'];

export function isSupportedLanguage(code: unknown): code is SupportedLanguage {
  return typeof code === 'string' && SUPPORTED_LANGUAGE_CODES.includes(code as SupportedLanguage);
}

export const i18nResources = {
  en: { translation: en },
  hi: { translation: hi },
  bn: { translation: bn },
  mr: { translation: mr },
  ta: { translation: ta },
} as const;

export function getBcp47Locale(lang: string | undefined): string {
  const found = SUPPORTED_LANGUAGES.find((l) => l.code === lang);
  return found ? found.bcp47 : 'en-IN';
}

export function formatLocalizedINR(value: number | null | undefined, lang?: string): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat(getBcp47Locale(lang), {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatLocalizedDate(value: string | Date | null | undefined, lang?: string): string {
  if (!value) return '—';
  const d = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(getBcp47Locale(lang), {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}
