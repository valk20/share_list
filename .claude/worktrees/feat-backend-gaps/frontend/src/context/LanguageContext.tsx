import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { translations, type Language, type Translations } from '../i18n/translations';
import { appStrings, type AppStrings } from '../i18n/appStrings';

interface LanguageContextType {
  language: Language;
  direction: 'ltr' | 'rtl';
  /** All UI text in the current language: auth/navbar strings + app page strings */
  t: Translations & AppStrings;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const STORAGE_KEY = 'sharelist_language';

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'he' ? 'he' : 'en';
  });

  const direction: 'ltr' | 'rtl' = language === 'he' ? 'rtl' : 'ltr';
  // One object per language (useMemo), so `t` only changes when the language changes
  const t = useMemo(() => ({ ...translations[language], ...appStrings[language] }), [language]);

  useEffect(() => {
    document.documentElement.setAttribute('dir', direction);
    document.documentElement.setAttribute('lang', language);
    localStorage.setItem(STORAGE_KEY, language);
  }, [language, direction]);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
  };

  const toggleLanguage = () => {
    setLanguageState((prev) => (prev === 'en' ? 'he' : 'en'));
  };

  return (
    <LanguageContext.Provider
      value={{
        language,
        direction,
        t,
        setLanguage,
        toggleLanguage,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = (): LanguageContextType => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
