import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as SecureStore from 'expo-secure-store';
import {
  i18nResources,
  isSupportedLanguage,
  type SupportedLanguage,
} from '@medonly/shared-i18n';

const STORAGE_KEY = 'medonly_lang';

void i18n.use(initReactI18next).init({
  resources: i18nResources,
  lng: 'en',
  fallbackLng: 'en',
  supportedLngs: ['en', 'hi', 'bn', 'mr', 'ta'],
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
});

export async function hydrateMobileLanguage(): Promise<void> {
  try {
    const saved = await SecureStore.getItemAsync(STORAGE_KEY);
    if (saved && isSupportedLanguage(saved)) {
      await i18n.changeLanguage(saved);
    }
  } catch {
    // keep default English
  }
}

export async function setMobileLanguage(code: SupportedLanguage): Promise<void> {
  await i18n.changeLanguage(code);
  try {
    await SecureStore.setItemAsync(STORAGE_KEY, code);
  } catch {
    // ignore storage errors
  }
}

export default i18n;
