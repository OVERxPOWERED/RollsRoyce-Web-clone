import { z } from 'zod';

/**
 * Supported locale codes following BCP 47 standard
 */
export const LocaleCodeSchema = z.enum([
  'en-US',
  'en-GB',
  'de-DE',
  'fr-FR',
  'es-ES',
  'it-IT',
  'pt-PT',
  'nl-NL',
  'pl-PL',
  'zh-CN',
  'zh-TW',
  'ja-JP',
  'ko-KR',
  'ar-SA',
  'he-IL',
  'ru-RU',
  'tr-TR',
  'sv-SE',
  'da-DK',
  'no-NO',
  'fi-FI',
  'cs-CZ',
  'hu-HU',
  'ro-RO',
  'sk-SK',
  'sl-SI',
  'hr-HR',
  'bg-BG',
  'el-GR',
  'th-TH',
  'vi-VN',
  'id-ID',
  'ms-MY',
  'hi-IN',
  'bn-BD',
  'ta-IN',
  'te-IN',
  'mr-IN',
  'gu-IN',
  'kn-IN',
  'ml-IN',
  'pa-IN',
  'ur-PK',
  'fa-IR',
  'uk-UA',
  'ka-GE',
  'hy-AM',
  'az-AZ',
  'kk-KZ',
  'uz-UZ',
  'mn-MN',
  'my-MM',
  'km-KH',
  'lo-LA',
  'si-LK',
  'ne-NP',
]);

export type LocaleCode = z.infer<typeof LocaleCodeSchema>;

/**
 * Date format patterns following ICU/Unicode standards
 */
export const DateFormatSchema = z.enum([
  'MM/dd/yyyy',
  'dd/MM/yyyy',
  'yyyy-MM-dd',
  'dd.MM.yyyy',
  'd. MMMM yyyy',
  'MMMM d, yyyy',
  'yyyy年M月d日',
  'yyyy년 M월 d일',
  'd MMMM yyyy',
]);

export type DateFormat = z.infer<typeof DateFormatSchema>;

/**
 * Number format patterns
 */
export const NumberFormatSchema = z.enum([
  'en-US', // 1,234.56
  'de-DE', // 1.234,56
  'fr-FR', // 1 234,56
  'es-ES', // 1.234,56
  'it-IT', // 1.234,56
  'pt-PT', // 1 234,56
  'nl-NL', // 1.234,56
  'pl-PL', // 1 234,56
  'zh-CN', // 1,234.56
  'ja-JP', // 1,234.56
  'ko-KR', // 1,234.56
  'ar-SA', // ١٬٢٣٤٫٥٦
  'he-IL', // 1,234.56
  'ru-RU', // 1 234,56
  'tr-TR', // 1.234,56
  'sv-SE', // 1 234,56
  'da-DK', // 1.234,56
  'no-NO', // 1 234,56
  'fi-FI', // 1 234,56
  'cs-CZ', // 1 234,56
  'hu-HU', // 1 234,56
  'ro-RO', // 1.234,56
  'sk-SK', // 1 234,56
  'sl-SI', // 1 234,56
  'hr-HR', // 1.234,56
  'bg-BG', // 1 234,56
  'el-GR', // 1.234,56
  'th-TH', // 1,234.56
  'vi-VN', // 1.234,56
  'id-ID', // 1.234,56
  'ms-MY', // 1,234.56
  'hi-IN', // 1,23,456.78
  'bn-BD', // ১,২৩,৪৫৬.৭৮
  'ta-IN', // 1,23,456.78
  'te-IN', // 1,23,456.78
  'mr-IN', // 1,23,456.78
  'gu-IN', // 1,23,456.78
  'kn-IN', // 1,23,456.78
  'ml-IN', // 1,23,456.78
  'pa-IN', // 1,23,456.78
  'ur-PK', // ۱،۲۳،۴۵۶.۷۸
  'fa-IR', // ۱٬۲۳۴٫۵۶
  'uk-UA', // 1 234,56
  'ka-GE', // 1 234,56
  'hy-AM', // 1 234,56
  'az-AZ', // 1 234,56
  'kk-KZ', // 1 234,56
  'uz-UZ', // 1 234,56
  'mn-MN', // 1 234,56
  'my-MM', // 1,234.56
  'km-KH', // 1,234.56
  'lo-LA', // 1,234.56
  'si-LK', // 1,234.56
  'ne-NP', // 1,23,456.78
]);

export type NumberFormat = z.infer<typeof NumberFormatSchema>;

/**
 * Locale configuration schema
 */
export const LocaleConfigSchema = z.object({
  code: LocaleCodeSchema,
  name: z.string().min(1).max(100),
  nativeName: z.string().min(1).max(100),
  rtl: z.boolean().default(false),
  dateFormat: DateFormatSchema,
  numberFormat: NumberFormatSchema,
  currency: z.string().length(3).default('USD'),
  timezone: z.string().default('UTC'),
  weekStart: z.number().int().min(0).max(6).default(0), // 0 = Sunday, 1 = Monday
  pluralRules: z.enum(['cardinal', 'ordinal']).default('cardinal'),
  fallbackLocale: LocaleCodeSchema.optional(),
  isDefault: z.boolean().default(false),
  enabled: z.boolean().default(true),
  priority: z.number().int().min(0).default(0),
  metadata: z.record(z.unknown()).optional(),
});

export type LocaleConfig = z.infer<typeof LocaleConfigSchema>;

/**
 * Translation namespace identifiers
 */
export const TranslationNamespaceSchema = z.enum([
  'vehicle',
  'configuration',
  'analytics',
  'errors',
  'common',
  'ui',
  'forms',
  'navigation',
  'notifications',
  'settings',
  'help',
  'legal',
  'marketing',
  'seo',
]);

export type TranslationNamespace = z.infer<typeof TranslationNamespaceSchema>;

/**
 * Translation key pattern - supports nested keys with dot notation
 */
export const TranslationKeySchema = z.string().regex(
  /^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)*$/,
  'Translation key must be lowercase alphanumeric with dot notation (e.g., vehicle.model.name)'
);

export type TranslationKey = z.infer<typeof TranslationKeySchema>;

/**
 * Vehicle terminology categories
 */
export const VehicleTerminologyCategorySchema = z.enum([
  'model',
  'trim',
  'bodyStyle',
  'drivetrain',
  'engine',
  'transmission',
  'fuelType',
  'feature',
  'package',
  'color',
  'wheel',
  'interior',
  'technology',
  'safety',
  'comfort',
  'performance',
  'dimension',
  'capacity',
  'efficiency',
  'emission',
  'warranty',
]);

export type VehicleTerminologyCategory = z.infer<typeof VehicleTerminologyCategorySchema>;

/**
 * Vehicle terminology entry
 */
export const VehicleTerminologyEntrySchema = z.object({
  key: TranslationKeySchema,
  category: VehicleTerminologyCategorySchema,
  translations: z.record(LocaleCodeSchema, z.string().min(1)),
  context: z.string().optional(),
  deprecated: z.boolean().default(false),
  replacedBy: TranslationKeySchema.optional(),
  metadata: z.record(z.unknown()).optional(),
});

export type VehicleTerminologyEntry = z.infer<typeof VehicleTerminologyEntrySchema>;

/**
 * Vehicle terminology collection
 */
export const VehicleTerminologySchema = z.object({
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  lastUpdated: z.string().datetime(),
  entries: z.array(VehicleTerminologyEntrySchema),
  localeOverrides: z.record(LocaleCodeSchema, z.array(VehicleTerminologyEntrySchema)).optional(),
});

export type VehicleTerminology = z.infer<typeof VehicleTerminologySchema>;

/**
 * Translation value with pluralization support
 */
export const TranslationValueSchema = z.union([
  z.string(),
  z.object({
    zero: z.string().optional(),
    one: z.string().optional(),
    two: z.string().optional(),
    few: z.string().optional(),
    many: z.string().optional(),
    other: z.string(),
  }),
  z.record(z.string(), z.string()),
]);

export type TranslationValue = z.infer<typeof TranslationValueSchema>;

/**
 * Translation entry with metadata
 */
export const TranslationEntrySchema = z.object({
  key: TranslationKeySchema,
  namespace: TranslationNamespaceSchema,
  values: z.record(LocaleCodeSchema, TranslationValueSchema),
  description: z.string().optional(),
  context: z.string().optional(),
  maxLength: z.number().int().positive().optional(),
  placeholders: z.array(z.string()).optional(),
  deprecated: z.boolean().default(false),
  replacedBy: TranslationKeySchema.optional(),
  tags: z.array(z.string()).optional(),
  metadata: z.record(z.unknown()).optional(),
});

export type TranslationEntry = z.infer<typeof TranslationEntrySchema>;

/**
 * Translation namespace bundle
 */
export const TranslationNamespaceBundleSchema = z.object({
  namespace: TranslationNamespaceSchema,
  locale: LocaleCodeSchema,
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  entries: z.record(TranslationKeySchema, TranslationValueSchema),
  lastUpdated: z.string().datetime(),
  checksum: z.string().optional(),
});

export type TranslationNamespaceBundle = z.infer<typeof TranslationNamespaceBundleSchema>;

/**
 * Complete translation catalog
 */
export const TranslationCatalogSchema = z.object({
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  locales: z.array(LocaleCodeSchema),
  namespaces: z.array(TranslationNamespaceSchema),
  bundles: z.array(TranslationNamespaceBundleSchema),
  vehicleTerminology: VehicleTerminologySchema.optional(),
  lastUpdated: z.string().datetime(),
  checksum: z.string(),
});

export type TranslationCatalog = z.infer<typeof TranslationCatalogSchema>;

/**
 * I18n context type for React context
 */
export const I18nContextTypeSchema = z.object({
  locale: LocaleCodeSchema,
  defaultLocale: LocaleCodeSchema,
  supportedLocales: z.array(LocaleCodeSchema),
  setLocale: z.function().args(LocaleCodeSchema).returns(z.void()),
  t: z.function()
    .args(TranslationKeySchema, z.record(z.unknown()).optional())
    .returns(z.string()),
  tRich: z.function()
    .args(TranslationKeySchema, z.record(z.unknown()).optional())
    .returns(z.unknown()),
  n: z.function()
    .args(TranslationKeySchema, z.number(), z.record(z.unknown()).optional())
    .returns(z.string()),
  date: z.function()
    .args(z.date(), z.object({ format: DateFormatSchema.optional(), locale: LocaleCodeSchema.optional() }).optional())
    .returns(z.string()),
  number: z.function()
    .args(z.number(), z.object({ format: NumberFormatSchema.optional(), locale: LocaleCodeSchema.optional(), currency: z.string().optional() }).optional())
    .returns(z.string()),
  currency: z.function()
    .args(z.number(), z.string(), z.object({ locale: LocaleCodeSchema.optional() }).optional())
    .returns(z.string()),
  plural: z.function()
    .args(z.number(), z.record(z.string(), TranslationValueSchema))
    .returns(z.string()),
  localeConfig: LocaleConfigSchema,
  isRTL: z.boolean(),
  direction: z.enum(['ltr', 'rtl']),
  ready: z.boolean(),
  loading: z.boolean(),
  error: z.string().nullable(),
  reload: z.function().returns(z.promise(z.void())),
  addResourceBundle: z.function()
    .args(LocaleCodeSchema, TranslationNamespaceSchema, z.record(z.string(), TranslationValueSchema))
    .returns(z.void()),
  removeResourceBundle: z.function()
    .args(LocaleCodeSchema, TranslationNamespaceSchema)
    .returns(z.void()),
  hasResourceBundle: z.function()
    .args(LocaleCodeSchema, TranslationNamespaceSchema)
    .returns(z.boolean()),
  getResourceBundle: z.function()
    .args(LocaleCodeSchema, TranslationNamespaceSchema)
    .returns(z.record(z.string(), TranslationValueSchema).nullable()),
});

export type I18nContextType = z.infer<typeof I18nContextTypeSchema>;

/**
 * I18n configuration for initialization
 */
export const I18nConfigSchema = z.object({
  defaultLocale: LocaleCodeSchema,
  supportedLocales: z.array(LocaleCodeSchema).min(1),
  fallbackLocale: LocaleCodeSchema,
  namespaces: z.array(TranslationNamespaceSchema).default([
    'vehicle',
    'configuration',
    'analytics',
    'errors',
    'common',
    'ui',
    'forms',
    'navigation',
    'notifications',
    'settings',
    'help',
    'legal',
    'marketing',
    'seo',
  ]),
  defaultNamespace: TranslationNamespaceSchema.default('common'),
  detection: z.object({
    order: z.array(z.enum(['querystring', 'cookie', 'localStorage', 'sessionStorage', 'navigator', 'htmlTag', 'path', 'subdomain'])).default([
      'querystring',
      'cookie',
      'localStorage',
      'navigator',
      'htmlTag',
    ]),
    caches: z.array(z.enum(['cookie', 'localStorage', 'sessionStorage'])).default(['cookie', 'localStorage']),
    lookupQuerystring: z.string().default('lng'),
    lookupCookie: z.string().default('i18next'),
    lookupLocalStorage: z.string().default('i18nextLng'),
    lookupSessionStorage: z.string().default('i18nextLng'),
    lookupFromPathIndex: z.number().int().default(0),
    lookupFromSubdomainIndex: z.number().int().default(0),
    excludeCacheFor: z.array(z.string()).default(['cimode']),
    checkWhitelist: z.boolean().default(true),
  }).optional(),
  interpolation: z.object({
    escapeValue: z.boolean().default(true),
    formatSeparator: z.string().default(','),
    format: z.function().optional(),
    nestingSeparator: z.string().default('$t('),
  }).optional(),
  react: z.object({
    useSuspense: z.boolean().default(true),
    bindI18n: z.string().default('languageChanged loaded'),
    bindI18nStore: z.string().default('added removed'),
    transEmptyNodeValue: z.string().default(''),
    transSupportBasicHtmlNodes: z.boolean().default(true),
    transKeepBasicHtmlNodesFor: z.array(z.string()).default(['br', 'strong', 'i', 'p']),
  }).optional(),
  backend: z.object({
    loadPath: z.string().default('/locales/{{lng}}/{{ns}}.json'),
    addPath: z.string().default('/locales/add/{{lng}}/{{ns}}'),
    allowMultiLoading: z.boolean().default(false),
    parse: z.function().optional(),
    stringify: z.function().optional(),
    parseLoadPath: z.function().optional(),
    requestOptions: z.object({
      mode: z.enum(['cors', 'no-cors', 'same-origin']).default('cors'),
      credentials: z.enum