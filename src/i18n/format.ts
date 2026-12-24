export type Locale = 'en' | 'de';

const INTL_LOCALE: Record<Locale, string> = { en: 'en-US', de: 'de-CH' };

export interface Format {
  number(value: number): string;
  /** A number with an explicit plus sign for gains. */
  signed(value: number): string;
  /** One decimal and a sign. A middle dot when there is nothing to show. */
  percent(value: number | null): string;
  /** Day and month in UTC, for example "Dec 22". */
  date(seconds: number): string;
  /** Date and time in UTC, for example "Dec 22 · 18:28 UTC". */
  dateTime(seconds: number): string;
  /** "today", "yesterday", "3 days ago". */
  daysAgo(days: number): string;
}

export const NOTHING = '·';

/** `2026-12-22`, independent of the locale. */
export const isoDate = (seconds: number) => new Date(seconds * 1000).toISOString().slice(0, 10);

export function createFormat(locale: Locale): Format {
  const tag = INTL_LOCALE[locale];
  const plain = new Intl.NumberFormat(tag);
  const percent = new Intl.NumberFormat(tag, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
    signDisplay: 'exceptZero',
  });
  const day = new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const relative = new Intl.RelativeTimeFormat(tag, { numeric: 'auto' });
  const date = (seconds: number) => day.format(seconds * 1000);
  return {
    number: (value) => plain.format(value),
    signed: (value) => (value > 0 ? '+' : '') + plain.format(value),
    percent: (value) =>
      value === null || !Number.isFinite(value) ? NOTHING : `${percent.format(value)}%`,
    date,
    dateTime: (seconds) =>
      `${date(seconds)} · ${new Date(seconds * 1000).toISOString().slice(11, 16)} UTC`,
    daysAgo: (days) => relative.format(-days, 'day'),
  };
}
