import { useEffect, useState } from 'react';
import type { Locale } from '../i18n';
import { readSetting, writeSetting } from '../services/storage';

export type Theme = 'dark' | 'light';

/** The remembered language. A first visit follows the browser's language. */
export function initialLocale(): Locale {
  return readSetting('de', navigator.language.toLowerCase().startsWith('de')) ? 'de' : 'en';
}

/** Language and theme, remembered on this device and reflected on <html>. */
export function usePreferences() {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  // Light is the default: the page should invite, not look like a control room.
  const [theme, setTheme] = useState<Theme>(() => (readSetting('light', true) ? 'light' : 'dark'));

  useEffect(() => {
    document.documentElement.lang = locale;
    writeSetting('de', locale === 'de');
  }, [locale]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    writeSetting('light', theme === 'light');
  }, [theme]);

  return {
    locale,
    theme,
    toggleLocale: () => setLocale((current) => (current === 'de' ? 'en' : 'de')),
    toggleTheme: () => setTheme((current) => (current === 'light' ? 'dark' : 'light')),
  };
}
