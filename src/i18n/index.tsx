import React, { createContext, useContext, useState, useEffect } from 'react';
import { Language, Translations, SUPPORTED_LANGUAGES } from './types';
import { fr } from './fr';
import { en } from './en';
import { es } from './es';
import { ar } from './ar';

export * from './types';
export { fr } from './fr';
export { en } from './en';
export { es } from './es';
export { ar } from './ar';

export const translations: Record<string, Translations> = {
  fr,
  en,
  es,
  ar,
};

export function getNestedTranslation(obj: any, path: string): string | undefined {
  const parts = path.split('.');
  let current = obj;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in current) {
      current = current[part];
    } else {
      return undefined;
    }
  }
  return typeof current === 'string' ? current : undefined;
}

export function translate(
  lang: Language,
  key: string,
  params?: Record<string, string | number>
): string {
  let template = (translations as any)[lang]
    ? getNestedTranslation((translations as any)[lang], key)
    : undefined;
  if (!template && lang !== 'en') {
    template = getNestedTranslation(translations.en, key);
  }
  if (!template && lang !== 'fr') {
    template = getNestedTranslation(translations.fr, key);
  }
  if (!template) {
    return key;
  }

  if (params) {
    let result = template;
    for (const [pKey, pVal] of Object.entries(params)) {
      result = result.replace(new RegExp(`\\{${pKey}\\}`, 'g'), String(pVal));
    }
    return result;
  }

  return template;
}

export interface I18nContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextType>({
  language: 'fr',
  setLanguage: () => {},
  t: (key: string, params?: Record<string, string | number>) => translate('fr', key, params),
});

export const I18nProvider: React.FC<{
  initialLanguage?: Language;
  onLanguageChange?: (lang: Language) => void;
  children: React.ReactNode;
}> = ({ initialLanguage, onLanguageChange, children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    if (initialLanguage) return initialLanguage;
    const stored = typeof localStorage !== 'undefined' ? (localStorage.getItem('hyper_dm_lang') as Language) : null;
    return stored && SUPPORTED_LANGUAGES.some((l) => l.code === stored) ? stored : 'fr';
  });

  useEffect(() => {
    if (initialLanguage && initialLanguage !== language) {
      setLanguageState(initialLanguage);
    }
  }, [initialLanguage]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      // Maintain stable, high-tech desktop frame layout (sidebar on left, topbar controls aligned)
      // while setting the proper document language
      document.documentElement.lang = language;
      document.documentElement.dir = 'ltr';
    }
  }, [language]);

  const setLanguage = (newLang: Language) => {
    setLanguageState(newLang);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('hyper_dm_lang', newLang);
    }
    if (onLanguageChange) {
      onLanguageChange(newLang);
    }
  };

  const t = (key: string, params?: Record<string, string | number>) =>
    translate(language, key, params);

  return (
    <I18nContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </I18nContext.Provider>
  );
};

export const useI18n = () => useContext(I18nContext);
