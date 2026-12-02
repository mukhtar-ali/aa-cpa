export type SupportedLocale = 'ar' | 'en';

const LOCALE_TAGS: Record<SupportedLocale, string> = {
  // Gregorian calendar explicitly: the default calendar of the SA region is Umm al-Qura (Hijri years).
  ar: 'ar-SA-u-ca-gregory-nu-latn',
  en: 'en-SA-u-ca-gregory',
};

export function formatNumber(
  value: number,
  locale: SupportedLocale = 'ar',
  options?: Intl.NumberFormatOptions,
): string {
  const tag = LOCALE_TAGS[locale] ?? LOCALE_TAGS.ar;
  // NaN and Infinity would print as "NaN" or "∞" on the page.
  if (!Number.isFinite(value)) return '–';
  return new Intl.NumberFormat(tag, options).format(value);
}

export function formatCurrency(
  value: number,
  locale: SupportedLocale = 'ar',
  currency = 'SAR',
  options?: Intl.NumberFormatOptions,
): string {
  const tag = LOCALE_TAGS[locale] ?? LOCALE_TAGS.ar;
  if (!Number.isFinite(value)) return '–';
  try {
    return new Intl.NumberFormat(tag, {
      style: 'currency',
      currency,
      ...options,
    }).format(value);
  } catch {
    // An invalid currency code throws a RangeError; show the number with the code instead of crashing the page.
    return `${new Intl.NumberFormat(tag, options).format(value)} ${currency}`;
  }
}

/**
 * Formats a currency range so it reads low-to-high in natural reading order in both Arabic (RTL) and English (LTR).
 * Arabic uses "من <min> إلى <max> ر.س" so an RTL reader always reads the lower bound first.
 */
export function formatCurrencyRange(
  min: number,
  max: number,
  locale: SupportedLocale = 'ar',
  currency = 'SAR',
): string {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return '–';
  if (locale === 'ar') {
    const low = formatNumber(min, 'ar', { maximumFractionDigits: 0 });
    const high = formatNumber(max, 'ar', { maximumFractionDigits: 0 });
    const unit = currency === 'SAR' ? 'ر.س' : currency;
    return `من ${low} إلى ${high} ${unit}`;
  }
  const low = formatCurrency(min, 'en', currency, { maximumFractionDigits: 0 });
  const high = formatCurrency(max, 'en', currency, { maximumFractionDigits: 0 });
  return `${low} – ${high}`;
}

export function formatDate(
  date: Date | string | number,
  locale: SupportedLocale = 'ar',
  options?: Intl.DateTimeFormatOptions,
): string {
  const tag = LOCALE_TAGS[locale] ?? LOCALE_TAGS.ar;
  const d = typeof date === 'object' ? date : new Date(date);
  const defaultOptions: Intl.DateTimeFormatOptions = options ?? {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  };
  return new Intl.DateTimeFormat(tag, defaultOptions).format(d);
}
