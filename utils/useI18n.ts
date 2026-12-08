import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  ReactNode,
} from 'react';
import { TranslationService, type SupportedLocale, type TranslationKeys } from '@/services/TranslationService';
import { type VehicleSpecs } from '@/types/vehicle';

interface I18nContextValue {
  locale: SupportedLocale;
  setLocale: (locale: SupportedLocale) => void;
  t: (key: TranslationKeys, params?: Record<string, string | number>) => string;
  formatVehiclePrice: (price: number, modelCode: string) => string;
  formatVehicleSpecs: (specs: VehicleSpecs) => Record<string, string>;
  formatDate: (date: Date, options?: Intl.DateTimeFormatOptions) => string;
  formatNumber: (num: number, options?: Intl.NumberFormatOptions) => string;
  isLoading: boolean;
}

const I18nContext = createContext<I18nContextValue | null>(null);

const STORAGE_KEY = 'tesla-locale';
const DEFAULT_LOCALE: SupportedLocale = 'en-US';

function getInitialLocale(): SupportedLocale {
  if (typeof window === 'undefined') return DEFAULT_LOCALE;
  
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed && TranslationService.isSupportedLocale(parsed)) {
        return parsed;
      }
    }
  } catch {
    // Ignore parsing errors
  }
  
  const browserLocale = navigator.language;
  const matched = TranslationService.getSupportedLocales().find(
    (l) => l.startsWith(browserLocale.split('-')[0])
  );
  
  return matched || DEFAULT_LOCALE;
}

interface I18nProviderProps {
  children: ReactNode;
  initialLocale?: SupportedLocale;
  translationService?: TranslationService;
}

export function I18nProvider({
  children,
  initialLocale = getInitialLocale(),
  translationService = TranslationService.getInstance(),
}: I18nProviderProps): React.ReactElement {
  const [locale, setLocaleState] = useState<SupportedLocale>(initialLocale);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadTranslations = async () => {
      setIsLoading(true);
      try {
        await translationService.loadLocale(locale);
      } catch (error) {
        console.error(`Failed to load locale ${locale}:`, error);
      } finally {
        setIsLoading(false);
      }
    };

    loadTranslations();
  }, [locale, translationService]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(locale));
      } catch {
        // Ignore storage errors
      }
    }
  }, [locale]);

  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY && event.newValue) {
        try {
          const newLocale = JSON.parse(event.newValue);
          if (TranslationService.isSupportedLocale(newLocale) && newLocale !== locale) {
            setLocaleState(newLocale);
          }
        } catch {
          // Ignore parsing errors
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [locale]);

  const setLocale = useCallback(
    (newLocale: SupportedLocale) => {
      if (TranslationService.isSupportedLocale(newLocale)) {
        setLocaleState(newLocale);
      }
    },
    []
  );

  const t = useCallback(
    (key: TranslationKeys, params?: Record<string, string | number>) => {
      return translationService.translate(key, locale, params);
    },
    [locale, translationService]
  );

  const formatVehiclePrice = useCallback(
    (price: number, modelCode: string): string => {
      const formattedPrice = translationService.formatCurrency(price, locale);
      const modelName = translationService.translate(`vehicle.models.${modelCode}` as TranslationKeys, locale);
      return `${modelName}: ${formattedPrice}`;
    },
    [locale, translationService]
  );

  const formatVehicleSpecs = useCallback(
    (specs: VehicleSpecs): Record<string, string> => {
      const formatted: Record<string, string> = {};

      if (specs.range != null) {
        formatted.range = translationService.translate('vehicle.specs.range', locale, {
          value: translationService.formatNumber(specs.range, locale),
          unit: translationService.translate('units.kilometers', locale),
        });
      }

      if (specs.acceleration != null) {
        formatted.acceleration = translationService.translate('vehicle.specs.acceleration', locale, {
          value: translationService.formatNumber(specs.acceleration, locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
          unit: translationService.translate('units.seconds', locale),
        });
      }

      if (specs.topSpeed != null) {
        formatted.topSpeed = translationService.translate('vehicle.specs.topSpeed', locale, {
          value: translationService.formatNumber(specs.topSpeed, locale),
          unit: translationService.translate('units.kmh', locale),
        });
      }

      if (specs.power != null) {
        formatted.power = translationService.translate('vehicle.specs.power', locale, {
          value: translationService.formatNumber(specs.power, locale),
          unit: translationService.translate('units.kw', locale),
        });
      }

      if (specs.batteryCapacity != null) {
        formatted.batteryCapacity = translationService.translate('vehicle.specs.batteryCapacity', locale, {
          value: translationService.formatNumber(specs.batteryCapacity, locale),
          unit: translationService.translate('units.kwh', locale),
        });
      }

      if (specs.chargingSpeed != null) {
        formatted.chargingSpeed = translationService.translate('vehicle.specs.chargingSpeed', locale, {
          value: translationService.formatNumber(specs.chargingSpeed, locale),
          unit: translationService.translate('units.kw', locale),
        });
      }

      if (specs.seats != null) {
        formatted.seats = translationService.translate('vehicle.specs.seats', locale, {
          value: String(specs.seats),
        });
      }

      if (specs.cargoCapacity != null) {
        formatted.cargoCapacity = translationService.translate('vehicle.specs.cargoCapacity', locale, {
          value: translationService.formatNumber(specs.cargoCapacity, locale),
          unit: translationService.translate('units.liters', locale),
        });
      }

      if (specs.drivetrain) {
        formatted.drivetrain = translationService.translate(`vehicle.drivetrain.${specs.drivetrain}` as TranslationKeys, locale);
      }

      return formatted;
    },
    [locale, translationService]
  );

  const formatDate = useCallback(
    (date: Date, options?: Intl.DateTimeFormatOptions): string => {
      const defaultOptions: Intl.DateTimeFormatOptions = {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        ...options,
      };
      return translationService.formatDate(date, locale, defaultOptions);
    },
    [locale, translationService]
  );

  const formatNumber = useCallback(
    (num: number, options?: Intl.NumberFormatOptions): string => {
      return translationService.formatNumber(num, locale, options);
    },
    [locale, translationService]
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      t,
      formatVehiclePrice,
      formatVehicleSpecs,
      formatDate,
      formatNumber,
      isLoading,
    }),
    [
      locale,
      setLocale,
      t,
      formatVehiclePrice,
      formatVehicleSpecs,
      formatDate,
      formatNumber,
      isLoading,
    ]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  
  if (!context) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  
  return context;
}

export { I18nContext };
export type { I18nContextValue, I18nProviderProps };