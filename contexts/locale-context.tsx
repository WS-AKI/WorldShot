import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';

export type LocaleCode = 'en' | 'ja' | 'th' | 'zh' | 'ar' | 'it' | 'fr' | 'ko';

const LOCALE_STORAGE_KEY = '@worldshot_locale';

const messages: Record<LocaleCode, Record<string, unknown>> = {
  en: require('../locales/en.json'),
  ja: require('../locales/ja.json'),
  th: require('../locales/th.json'),
  zh: require('../locales/zh.json'),
  ar: require('../locales/ar.json'),
  it: require('../locales/it.json'),
  fr: require('../locales/fr.json'),
  ko: require('../locales/ko.json'),
};

type LocaleContextType = {
  locale: LocaleCode;
  setLocale: (code: LocaleCode) => Promise<void>;
  t: (key: string, params?: Record<string, string | number>) => string;
  /** 初回起動で未設定のとき false。言語選択後に true */
  hasSavedLocale: boolean;
  ready: boolean;
};

const LocaleContext = createContext<LocaleContextType | null>(null);

function getNested(obj: Record<string, unknown>, path: string): string | undefined {
  const parts = path.split('.');
  let current: unknown = obj;
  for (const part of parts) {
    if (current == null || typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return typeof current === 'string' ? current : undefined;
}

function interpolate(str: string, params?: Record<string, string | number>): string {
  if (!params) return str;
  return str.replace(/\{\{(\w+)\}\}/g, (_, key) => String(params[key] ?? `{{${key}}}`));
}

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<LocaleCode>('en');
  const [ready, setReady] = useState(false);
  const [hasSavedLocale, setHasSavedLocale] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
        const saved = await AsyncStorage.getItem(LOCALE_STORAGE_KEY);
        if (!cancelled && saved && (saved in messages)) {
          setLocaleState(saved as LocaleCode);
          setHasSavedLocale(true);
        }
      } catch {
        // AsyncStorage not available or not installed — keep default
      }
      if (!cancelled) setReady(true);
    })();
    return () => { cancelled = true; };
  }, []);

  const setLocale = useCallback(async (code: LocaleCode) => {
    setLocaleState(code);
    setHasSavedLocale(true);
    try {
      const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
      await AsyncStorage.setItem(LOCALE_STORAGE_KEY, code);
    } catch {
      // ignore
    }
  }, []);

  const t = useCallback(
    (key: string, params?: Record<string, string | number>) => {
      if (!ready) {
        const enVal = getNested(messages.en as Record<string, unknown>, key);
        return enVal ? interpolate(enVal, params) : key;
      }
      const val = getNested(messages[locale] as Record<string, unknown>, key);
      return interpolate(val ?? getNested(messages.en as Record<string, unknown>, key) ?? key, params);
    },
    [locale, ready]
  );

  return (
    <LocaleContext.Provider value={{ locale, setLocale, t, hasSavedLocale, ready }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error('useLocale must be used within LocaleProvider');
  return ctx;
}
