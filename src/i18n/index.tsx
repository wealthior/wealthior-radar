import { createContext, type ReactNode, useContext, useMemo } from 'react';
import { de } from './de';
import { en, type Messages } from './en';
import { createFormat, type Format, type Locale } from './format';

export type { Messages } from './en';
export type { Format, Locale } from './format';

const CATALOGUES: Record<Locale, Messages> = { en, de };

export interface I18n {
  locale: Locale;
  /** The message catalogue. `de` must have the shape of `en`, so a missing text is a type error. */
  m: Messages;
  format: Format;
}

export function createI18n(locale: Locale): I18n {
  return { locale, m: CATALOGUES[locale], format: createFormat(locale) };
}

const I18nContext = createContext<I18n>(createI18n('en'));

export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const value = useMemo(() => createI18n(locale), [locale]);
  return <I18nContext value={value}>{children}</I18nContext>;
}

export const useI18n = () => useContext(I18nContext);
