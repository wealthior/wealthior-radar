import { useEffect, useState } from 'react';
import type { Locale } from '../i18n';
import { readSetting, writeSetting } from '../services/storage';

export type Theme = 'dark' | 'light';

/** Language and theme, remembered on this device and reflected on <html>. */
export function usePreferences() {
  const [locale, setLocale] = useState<Locale>(() => (readSetting('de', false) ? 'de' : 'en'));
  const [theme, setTheme] = useState<Theme>(() => (readSetting('light', false) ? 'light' : 'dark'));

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
