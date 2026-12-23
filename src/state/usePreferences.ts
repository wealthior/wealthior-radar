import { useEffect, useState } from 'react';
import type { Locale } from '../i18n';
import { readSetting, writeSetting } from '../services/storage';

/** The remembered language. A first visit follows the browser's language. */
export function initialLocale(): Locale {
  return readSetting('de', navigator.language.toLowerCase().startsWith('de')) ? 'de' : 'en';
}

/** The language, remembered on this device and reflected on <html>. */
export function usePreferences() {
  const [locale, setLocale] = useState<Locale>(initialLocale);

  useEffect(() => {
    document.documentElement.lang = locale;
    writeSetting('de', locale === 'de');
  }, [locale]);

  return {
    locale,
    toggleLocale: () => setLocale((current) => (current === 'de' ? 'en' : 'de')),
  };
}
