import { TranslationService } from '../TranslationService';

export type LocaleDirection = 'ltr' | 'rtl';

export interface PriceFormatOptions {
  style?: 'currency' | 'decimal' | 'percent';
  currency?: string;
  minimumFractionDigits?: number;
  maximumFractionDigits?: number;
  useCompactNotation?: boolean;
  compactDisplay?: 'short' | 'long';
}

export interface SpecFormatOptions {
  unit?: string;
  precision?: number;
  locale?: string;
  useCompactNotation?: boolean;
}

export interface DateFormatOptions {
  dateStyle?: 'full' | 'long' | 'medium' | 'short';
  timeStyle?: 'full' | 'long' | 'medium' | 'short';
  timeZone?: string;
  hour12?: boolean;
}

export interface LocaleNegotiationOptions {
  supportedLocales: string[];
  defaultLocale: string;
  fallbackLocale?: string;
}

const RTL_LOCALES = new Set([
  'ar', 'arc', 'dv', 'fa', 'ha', 'he', 'khw', 'ks', 'ku', 'ps', 'ur', 'yi',
  'ar-AE', 'ar-BH', 'ar-DZ', 'ar-EG', 'ar-IQ', 'ar-JO', 'ar-KW', 'ar-LB',
  'ar-LY', 'ar-MA', 'ar-OM', 'ar-QA', 'ar-SA', 'ar-SD', 'ar-SY', 'ar-TN',
  'ar-YE', 'fa-AF', 'fa-IR', 'he-IL', 'ps-AF', 'ur-PK', 'dv-MV', 'ku-IQ',
  'ks-IN', 'ha-NG', 'khw-PK', 'yi-001'
]);

const UNIT_TRANSLATIONS: Record<string, Record<string, string>> = {
  'L': {
    'en': 'L', 'de': 'L', 'fr': 'L', 'es': 'L', 'it': 'L', 'pt': 'L',
    'ja': 'L', 'ko': 'L', 'zh': 'L', 'zh-CN': 'L', 'zh-TW': 'L',
    'ar': 'لتر', 'he': 'ליטר', 'ru': 'л', 'pl': 'l', 'tr': 'L'
  },
  'hp': {
    'en': 'hp', 'de': 'PS', 'fr': 'ch', 'es': 'CV', 'it': 'CV', 'pt': 'cv',
    'ja': '馬力', 'ko': '마력', 'zh': '马力', 'zh-CN': '马力', 'zh-TW': '匹馬力',
    'ar': 'حصان', 'he': 'כ"ס', 'ru': 'л.с.', 'pl': 'KM', 'tr': 'hp'
  },
  'kW': {
    'en': 'kW', 'de': 'kW', 'fr': 'kW', 'es': 'kW', 'it': 'kW', 'pt': 'kW',
    'ja': 'kW', 'ko': 'kW', 'zh': '千瓦', 'zh-CN': '千瓦', 'zh-TW': 'kW',
    'ar': 'كيلوواط', 'he': 'קילוואט', 'ru': 'кВт', 'pl': 'kW', 'tr': 'kW'
  },
  'Nm': {
    'en': 'Nm', 'de': 'Nm', 'fr': 'Nm', 'es': 'Nm', 'it': 'Nm', 'pt': 'Nm',
    'ja': 'Nm', 'ko': 'Nm', 'zh': '牛·米', 'zh-CN': '牛·米', 'zh-TW': 'N·m',
    'ar': 'نيوتن متر', 'he': 'נ"מ', 'ru': 'Н·м', 'pl': 'Nm', 'tr': 'Nm'
  },
  'km/h': {
    'en': 'km/h', 'de': 'km/h', 'fr': 'km/h', 'es': 'km/h', 'it': 'km/h', 'pt': 'km/h',
    'ja': 'km/h', 'ko': 'km/h', 'zh': 'km/h', 'zh-CN': 'km/h', 'zh-TW': 'km/h',
    'ar': 'كم/ساعة', 'he': 'קמ"ש', 'ru': 'км/ч', 'pl': 'km/h', 'tr': 'km/s'
  },
  'mph': {
    'en': 'mph', 'de': 'mph', 'fr': 'mph', 'es': 'mph', 'it': 'mph', 'pt': 'mph',
    'ja': 'mph', 'ko': 'mph', 'zh': 'mph', 'zh-CN': 'mph', 'zh-TW': 'mph',
    'ar': 'ميل/ساعة', 'he': 'מייל/שעה', 'ru': 'mph', 'pl': 'mph', 'tr': 'mph'
  },
  's': {
    'en': 's', 'de': 's', 'fr': 's', 'es': 's', 'it': 's', 'pt': 's',
    'ja': '秒', 'ko': '초', 'zh': '秒', 'zh-CN': '秒', 'zh-TW': '秒',
    'ar': 'ثانية', 'he': 'שניות', 'ru': 'с', 'pl': 's', 'tr': 'sn'
  },
  'g/km': {
    'en': 'g/km', 'de': 'g/km', 'fr': 'g/km', 'es': 'g/km', 'it': 'g/km', 'pt': 'g/km',
    'ja': 'g/km', 'ko': 'g/km', 'zh': 'g/km', 'zh-CN': 'g/km', 'zh-TW': 'g/km',
    'ar': 'جم/كم', 'he': 'גרם/ק"מ', 'ru': 'г/км', 'pl': 'g/km', 'tr': 'g/km'
  },
  'L/100km': {
    'en': 'L/100km', 'de': 'L/100km', 'fr': 'L/100km', 'es': 'L/100km', 'it': 'L/100km', 'pt': 'L/100km',
    'ja': 'L/100km', 'ko': 'L/100km', 'zh': 'L/100km', 'zh-CN': 'L/100km', 'zh-TW': 'L/100km',
    'ar': 'لتر/100كم', 'he': 'ליטר/100ק"מ', 'ru': 'л/100км', 'pl': 'l/100km', 'tr': 'L/100km'
  },
  'mpg': {
    'en': 'mpg', 'de': 'mpg', 'fr': 'mpg', 'es': 'mpg', 'it': 'mpg', 'pt': 'mpg',
    'ja': 'mpg', 'ko': 'mpg', 'zh': 'mpg', 'zh-CN': 'mpg', 'zh-TW': 'mpg',
    'ar': 'ميل/غالون', 'he': 'מייל/גאלון', 'ru': 'mpg', 'pl': 'mpg', 'tr': 'mpg'
  },
  'kg': {
    'en': 'kg', 'de': 'kg', 'fr': 'kg', 'es': 'kg', 'it': 'kg', 'pt': 'kg',
    'ja': 'kg', 'ko': 'kg', 'zh': 'kg', 'zh-CN': 'kg', 'zh-TW': 'kg',
    'ar': 'كجم', 'he': 'ק"ג', 'ru': 'кг', 'pl': 'kg', 'tr': 'kg'
  },
  'mm': {
    'en': 'mm', 'de': 'mm', 'fr': 'mm', 'es': 'mm', 'it': 'mm', 'pt': 'mm',
    'ja': 'mm', 'ko': 'mm', 'zh': 'mm', 'zh-CN': 'mm', 'zh-TW': 'mm',
    'ar': 'مم', 'he': 'מ"מ', 'ru': 'мм', 'pl': 'mm', 'tr': 'mm'
  },
  'cm': {
    'en': 'cm', 'de': 'cm', 'fr': 'cm', 'es': 'cm', 'it': 'cm', 'pt': 'cm',
    'ja': 'cm', 'ko': 'cm', 'zh': 'cm', 'zh-CN': 'cm', 'zh-TW': 'cm',
    'ar': 'سم', 'he': 'ס"מ', 'ru': 'см', 'pl': 'cm', 'tr': 'cm'
  },
  'm': {
    'en': 'm', 'de': 'm', 'fr': 'm', 'es': 'm', 'it': 'm', 'pt': 'm',
    'ja': 'm', 'ko': 'm', 'zh': 'm', 'zh-CN': 'm', 'zh-TW': 'm',
    'ar': 'م', 'he': 'מ', 'ru': 'м', 'pl': 'm', 'tr': 'm'
  }
};

const CURRENCY_DECIMALS: Record<string, number> = {
  'JPY': 0, 'KRW': 0, 'VND': 0, 'CLP': 0, 'PYG': 0, 'COP': 0,
  'BHD': 3, 'JOD': 3, 'KWD': 3, 'OMR': 3, 'TND': 3,
  'DEFAULT': 2
};

function getBaseLocale(locale: string): string {
  return locale.split('-')[0].toLowerCase();
}

function getCurrencyDecimals(currency: string): number {
  return CURRENCY_DECIMALS[currency.toUpperCase()] ?? CURRENCY_DECIMALS.DEFAULT;
}

function getLocalizedUnit(unit: string, locale: string): string {
  const baseLocale = getBaseLocale(locale);
  const translations = UNIT_TRANSLATIONS[unit];
  
  if (!translations) {
    return unit;
  }
  
  if (translations[locale]) {
    return translations[locale];
  }
  
  if (translations[baseLocale]) {
    return translations[baseLocale];
  }
  
  return translations['en'] ?? unit;
}

export function formatVehiclePrice(
  locale: string,
  amount: number,
  currency: string = 'USD',
  options: PriceFormatOptions = {}
): string {
  const {
    style = 'currency',
    minimumFractionDigits,
    maximumFractionDigits,
    useCompactNotation = false,
    compactDisplay = 'short'
  } = options;

  const resolvedLocale = new Intl.Locale(locale).maximize().toString();
  const decimals = getCurrencyDecimals(currency);

  const formatOptions: Intl.NumberFormatOptions = {
    style,
    currency: style === 'currency' ? currency : undefined,
    minimumFractionDigits: minimumFractionDigits ?? (style === 'currency' ? decimals : 0),
    maximumFractionDigits: maximumFractionDigits ?? (style === 'currency' ? decimals : 2),
    notation: useCompactNotation ? 'compact' : 'standard',
    compactDisplay
  };

  try {
    const formatter = new Intl.NumberFormat(resolvedLocale, formatOptions);
    return formatter.format(amount);
  } catch (error) {
    const fallbackFormatter = new Intl.NumberFormat('en-US', formatOptions);
    return fallbackFormatter.format(amount);
  }
}

export function formatVehicleSpec(
  locale: string,
  value: number,
  unit: string,
  options: SpecFormatOptions = {}
): string {
  const {
    precision = 2,
    useCompactNotation = false
  } = options;

  const resolvedLocale = new Intl.Locale(locale).maximize().toString();
  const localizedUnit = getLocalizedUnit(unit, locale);

  const formatOptions: Intl.NumberFormatOptions = {
    minimumFractionDigits: 0,
    maximumFractionDigits: precision,
    notation: useCompactNotation ? 'compact' : 'standard',
    compactDisplay: 'short'
  };

  try {
    const formatter = new Intl.NumberFormat(resolvedLocale, formatOptions);
    const formattedValue = formatter.format(value);
    return `${formattedValue} ${localizedUnit}`;
  } catch (error) {
    const fallbackFormatter = new Intl.NumberFormat('en-US', formatOptions);
    const formattedValue = fallbackFormatter.format(value);
    return `${formattedValue} ${localizedUnit}`;
  }
}

export function formatDate(
  locale: string,
  date: Date | number | string,
  options: DateFormatOptions = {}
): string {
  const {
    dateStyle = 'medium',
    timeStyle,
    timeZone,
    hour12
  } = options;

  const resolvedLocale = new Intl.Locale(locale).maximize().toString();
  const dateObj = date instanceof Date ? date : new Date(date);

  if (isNaN(dateObj.getTime())) {
    throw new Error('Invalid date provided to formatDate');
  }

  const formatOptions: Intl.DateTimeFormatOptions = {
    dateStyle,
    timeStyle,
    timeZone,
    hour12
  };

  try {
    const formatter = new Intl.DateTimeFormat(resolvedLocale, formatOptions);
    return formatter.format(dateObj);
  } catch (error) {
    const fallbackFormatter = new Intl.DateTimeFormat('en-US', formatOptions);
    return fallbackFormatter.format(dateObj);
  }
}

export function formatRelativeTime(
  locale: string,
  value: number,
  unit: Intl.RelativeTimeFormatUnit,
  options: { numeric?: 'always' | 'auto'; style?: 'long' | 'short' | 'narrow' } = {}
): string {
  const resolvedLocale = new Intl.Locale(locale).maximize().toString();
  
  const formatOptions: Intl.RelativeTimeFormatOptions = {
    numeric: options.numeric ?? 'auto',
    style: options.style ?? 'long'
  };

  try {
    const formatter = new Intl.RelativeTimeFormat(resolvedLocale, formatOptions);
    return formatter.format(value, unit);
  } catch (error) {
    const fallbackFormatter = new Intl.RelativeTimeFormat('en-US', formatOptions);
    return fallbackFormatter.format(value, unit);
  }
}

export function getLocaleDirection(locale: string): LocaleDirection {
  const baseLocale = getBaseLocale(locale);
  const fullLocale = new Intl.Locale(locale).maximize().toString();
  
  if (RTL_LOCALES.has(fullLocale) || RTL_LOCALES.has(baseLocale)) {
    return 'rtl';
  }
  
  try {
    const textInfo = new Intl.Locale(locale).textInfo;
    if (textInfo?.direction === 'rtl') {
      return 'rtl';
    }
  } catch {
    // Ignore errors, fall back to lookup
  }
  
  return 'ltr';
}

export function negotiateLocale(
  acceptedLanguages: string[],
  supportedLocales: string[],
  options: { defaultLocale: string; fallbackLocale?: string } = { defaultLocale: 'en-US' }
): string {
  const { defaultLocale, fallbackLocale } = options;
  
  const normalizedSupported = new Map<string, string>();
  for (const locale of supportedLocales) {
    const normalized = new Intl.Locale(locale).maximize().toString();
    const base = getBaseLocale(normalized);
    normalizedSupported.set(normalized, locale);
    normalizedSupported.set(base, locale);
  }

  for (const accepted of acceptedLanguages) {
    try {
      const acceptedLocale = new Intl.Locale(accepted);
      const maximized = acceptedLocale.maximize().toString();
      const base = getBaseLocale(maximized);

      if (normalizedSupported.has(maximized)) {
        return normalizedSupported.get(maximized)!;
      }
      
      if (normalizedSupported.has(base)) {
        return normalizedSupported.get(base)!;
      }

      if (acceptedLocale.language && normalizedSupported.has(acceptedLocale.language)) {
        return normalizedSupported.get(acceptedLocale.language)!;
      }
    } catch {
      continue;
    }
  }

  if (fallbackLocale && normalizedSupported.has(fallbackLocale)) {
    return normalizedSupported.get(fallbackLocale)!;
  }

  if (normalizedSupported.has(defaultLocale)) {
    return normalizedSupported.get(defaultLocale)!;
  }

  return supportedLocales[0