import type { TranslationMap, VehicleTerms, LocaleConfig } from './types';

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  accessCount: number;
}

class TranslationService {
  private static instance: TranslationService;
  private localeCache: Map<string, CacheEntry<TranslationMap>> = new Map();
  private vehicleTermsCache: Map<string, CacheEntry<VehicleTerms>> = new Map();
  private currentLocale: string = 'en';
  private readonly maxCacheSize = 10;
  private readonly cacheTtl = 30 * 60 * 1000; // 30 minutes

  private constructor() {}

  static getInstance(): TranslationService {
    if (!TranslationService.instance) {
      TranslationService.instance = new TranslationService();
    }
    return TranslationService.instance;
  }

  async loadLocale(locale: string): Promise<TranslationMap> {
    const normalizedLocale = locale.toLowerCase();
    
    // Check cache first
    const cached = this.localeCache.get(normalizedLocale);
    if (cached && Date.now() - cached.timestamp < this.cacheTtl) {
      cached.accessCount++;
      return cached.data;
    }

    try {
      // Dynamic import for locale JSON files
      const module = await import(`../locales/${normalizedLocale}.json`);
      const translations: TranslationMap = module.default || module;
      
      // Cache the loaded locale
      this.setCacheEntry(this.localeCache, normalizedLocale, translations);
      
      return translations;
    } catch (error) {
      console.error(`Failed to load locale: ${normalizedLocale}`, error);
      
      // Fallback to English if available
      if (normalizedLocale !== 'en') {
        return this.loadLocale('en');
      }
      
      // Return empty translation map as last resort
      return {};
    }
  }

  async translate(key: string, params?: Record<string, unknown>): Promise<string> {
    const localeData = await this.loadLocale(this.currentLocale);
    const translation = this.getNestedValue(localeData, key);
    
    if (!translation) {
      console.warn(`Translation missing for key: ${key} in locale: ${this.currentLocale}`);
      return key;
    }

    if (typeof translation !== 'string') {
      console.warn(`Translation for key ${key} is not a string`);
      return key;
    }

    return this.interpolate(translation, params);
  }

  private getNestedValue(obj: TranslationMap, path: string): unknown {
    return path.split('.').reduce((current: unknown, key: string) => {
      if (current && typeof current === 'object' && key in current) {
        return (current as Record<string, unknown>)[key];
      }
      return undefined;
    }, obj);
  }

  private interpolate(template: string, params?: Record<string, unknown>): string {
    if (!params) return template;

    return template.replace(/\{([^}]+)\}/g, (match, key) => {
      const value = params[key.trim()];
      if (value === undefined || value === null) {
        return match;
      }
      return String(value);
    });
  }

  private pluralize(count: number, forms: { zero?: string; one: string; few?: string; many?: string; other: string }): string {
    // Simplified pluralization rules - can be extended with ICU plural rules
    if (count === 0 && forms.zero) return forms.zero;
    if (count === 1) return forms.one;
    if (count === 2 && forms.few) return forms.few;
    if (count > 2 && forms.many) return forms.many;
    return forms.other;
  }

  async getVehicleTerms(modelCode: string): Promise<VehicleTerms> {
    const normalizedCode = modelCode.toUpperCase();
    
    // Check cache first
    const cached = this.vehicleTermsCache.get(normalizedCode);
    if (cached && Date.now() - cached.timestamp < this.cacheTtl) {
      cached.accessCount++;
      return cached.data;
    }

    try {
      const localeData = await this.loadLocale(this.currentLocale);
      const vehicleTerms = this.getNestedValue(localeData, `vehicles.${normalizedCode}`) as VehicleTerms;
      
      if (!vehicleTerms) {
        throw new Error(`Vehicle terminology not found for model: ${modelCode}`);
      }

      this.setCacheEntry(this.vehicleTermsCache, normalizedCode, vehicleTerms);
      return vehicleTerms;
    } catch (error) {
      console.error(`Failed to load vehicle terms for: ${modelCode}`, error);
      throw error;
    }
  }

  setLocale(locale: string): void {
    const normalizedLocale = locale.toLowerCase();
    this.currentLocale = normalizedLocale;
  }

  getCurrentLocale(): string {
    return this.currentLocale;
  }

  private setCacheEntry<T>(cache: Map<string, CacheEntry<T>>, key: string, data: T): void {
    // Evict oldest if cache is full
    if (cache.size >= this.maxCacheSize) {
      this.evictOldestCacheEntry(cache);
    }

    cache.set(key, {
      data,
      timestamp: Date.now(),
      accessCount: 1
    });
  }

  private evictOldestCacheEntry<T>(cache: Map<string, CacheEntry<T>>): void {
    let oldestKey: string | null = null;
    let oldestTimestamp = Infinity;

    for (const [key, entry] of cache.entries()) {
      if (entry.timestamp < oldestTimestamp) {
        oldestTimestamp = entry.timestamp;
        oldestKey = key;
      }
    }

    if (oldestKey) {
      cache.delete(oldestKey);
    }
  }

  clearCache(): void {
    this.localeCache.clear();
    this.vehicleTermsCache.clear();
  }

  getCacheStats(): { localeCacheSize: number; vehicleTermsCacheSize: number } {
    return {
      localeCacheSize: this.localeCache.size,
      vehicleTermsCacheSize: this.vehicleTermsCache.size
    };
  }
}

export const translationService = TranslationService.getInstance();
export { TranslationService };