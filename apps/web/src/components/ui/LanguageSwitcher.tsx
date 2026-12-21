import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { SUPPORTED_LANGUAGES, type SupportedLanguage } from '@medonly/shared-i18n';
import { apiRequest, getAccessToken } from '../../services/api';
import { LANG_STORAGE_KEY, normalizeLang } from '../../i18n';

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { i18n, t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const currentCode = normalizeLang(i18n.resolvedLanguage || i18n.language);
  const current = SUPPORTED_LANGUAGES.find((l) => l.code === currentCode) || SUPPORTED_LANGUAGES[0];

  const handleSelect = async (code: SupportedLanguage) => {
    setOpen(false);
    await i18n.changeLanguage(code);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, code);
    } catch {
      // ignore storage failure
    }
    const chosen = SUPPORTED_LANGUAGES.find((l) => l.code === code);
    if (getAccessToken()) {
      await apiRequest('/users/preferences/language', {
        method: 'PATCH',
        body: JSON.stringify({ language: code }),
      }).catch(() => undefined);
    }
    setToast(t('common.languageUpdated', { language: chosen?.nativeName || code }));
    setTimeout(() => setToast(null), 2200);
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={t('common.language')}
        className="inline-flex items-center gap-1.5 rounded-full border border-[#172B3A]/10 bg-white/85 px-3 py-1.5 text-xs font-semibold text-[#172B3A] shadow-xs transition-colors hover:bg-white cursor-pointer"
      >
        <Globe className="h-3.5 w-3.5 text-[#0AA58F]" />
        <span>{compact ? current.code.toUpperCase() : current.nativeName}</span>
        <ChevronDown className="h-3 w-3 text-[#667780]" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div
            role="menu"
            className="absolute right-0 z-50 mt-2 w-44 overflow-hidden rounded-2xl border border-[#172B3A]/10 bg-white/95 p-1.5 shadow-lg backdrop-blur-xl"
          >
            {SUPPORTED_LANGUAGES.map((lang) => {
              const active = lang.code === currentCode;
              return (
                <button
                  key={lang.code}
                  type="button"
                  role="menuitem"
                  onClick={() => void handleSelect(lang.code)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer ${
                    active ? 'bg-[#DDF8EE] text-[#087B70]' : 'text-[#172B3A] hover:bg-[#F1F6F6]'
                  }`}
                >
                  <span>{lang.nativeName}</span>
                  {active && <Check className="h-3.5 w-3.5" />}
                </button>
              );
            })}
          </div>
        </>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-full bg-[#172B3A] px-4 py-2 text-xs font-semibold text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
