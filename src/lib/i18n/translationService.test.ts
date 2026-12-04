import { describe, it, expect, vi, beforeEach, afterEach, Mock } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { TranslationService, translationService } from '../translationService';
import { useI18n } from '../useI18n';
import enLocale from '../locales/en.json';
import frLocale from '../locales/fr.json';
import deLocale from '../locales/de.json';
import esLocale from '../locales/es.json';
import jaLocale from '../locales/ja.json';

// Test locale fixtures
const testLocales = {
  en: {
    common: {
      loading: 'Loading...',
      error: 'Error',
      save: 'Save',
      cancel: 'Cancel',
      confirm: 'Confirm',
    },
    vehicle: {
      sedan: 'Sedan',
      suv: 'SUV',
      truck: 'Truck',
      coupe: 'Coupe',
      hatchback: 'Hatchback',
      wagon: 'Wagon',
      convertible: 'Convertible',
      van: 'Van',
      terminology: {
        MSRP: 'MSRP',
        invoice: 'Invoice Price',
        destination: 'Destination Charge',
        mpg: 'MPG',
        range: 'Range',
        horsepower: 'Horsepower',
        torque: 'Torque',
        acceleration: '0-60 mph',
        topSpeed: 'Top Speed',
        cargoCapacity: 'Cargo Capacity',
        seating: 'Seating',
        drivetrain: 'Drivetrain',
        transmission: 'Transmission',
        fuelType: 'Fuel Type',
        bodyStyle: 'Body Style',
      },
    },
    pricing: {
      price: 'Price: {{amount}}',
      monthlyPayment: 'Monthly: {{amount}}',
      totalPrice: 'Total: {{amount}}',
      discount: 'Discount: {{percent}}%',
      currencyFormat: '{{symbol}}{{amount}}',
    },
    pluralization: {
      vehicle: '{{count}} vehicle',
      vehicle_plural: '{{count}} vehicles',
      day: '{{count}} day',
      day_plural: '{{count}} days',
      review: '{{count}} review',
      review_plural: '{{count}} reviews',
    },
    specs: {
      engine: 'Engine: {{spec}}',
      transmission: 'Transmission: {{spec}}',
      drivetrain: 'Drivetrain: {{spec}}',
      fuelEconomy: 'Fuel Economy: {{city}}/{{highway}} {{unit}}',
      range: 'Range: {{value}} {{unit}}',
      dimensions: '{{length}} x {{width}} x {{height}} {{unit}}',
      weight: 'Weight: {{value}} {{unit}}',
      towing: 'Towing: {{value}} {{unit}}',
      payload: 'Payload: {{value}} {{unit}}',
    },
    errors: {
      localeNotFound: 'Locale "{{locale}}" not found',
      translationMissing: 'Translation missing for key: "{{key}}"',
      interpolationError: 'Interpolation error for key: "{{key}}"',
    },
  },
  fr: {
    common: {
      loading: 'Chargement...',
      error: 'Erreur',
      save: 'Enregistrer',
      cancel: 'Annuler',
      confirm: 'Confirmer',
    },
    vehicle: {
      sedan: 'Berline',
      suv: 'VUS',
      truck: 'Camion',
      coupe: 'Coupé',
      hatchback: 'Hayon',
      wagon: 'Break',
      convertible: 'Cabriolet',
      van: 'Fourgonnette',
      terminology: {
        MSRP: 'PDSF',
        invoice: 'Prix Facture',
        destination: 'Frais de Destination',
        mpg: 'MPG',
        range: 'Autonomie',
        horsepower: 'Chevaux',
        torque: 'Couple',
        acceleration: '0-100 km/h',
        topSpeed: 'Vitesse Max',
        cargoCapacity: 'Capacité de Chargement',
        seating: 'Places',
        drivetrain: 'Transmission',
        transmission: 'Boîte de Vitesses',
        fuelType: 'Type de Carburant',
        bodyStyle: 'Style de Carrosserie',
      },
    },
    pricing: {
      price: 'Prix : {{amount}}',
      monthlyPayment: 'Mensuel : {{amount}}',
      totalPrice: 'Total : {{amount}}',
      discount: 'Remise : {{percent}}%',
      currencyFormat: '{{amount}} {{symbol}}',
    },
    pluralization: {
      vehicle: '{{count}} véhicule',
      vehicle_plural: '{{count}} véhicules',
      day: '{{count}} jour',
      day_plural: '{{count}} jours',
      review: '{{count}} avis',
      review_plural: '{{count}} avis',
    },
    specs: {
      engine: 'Moteur : {{spec}}',
      transmission: 'Transmission : {{spec}}',
      drivetrain: 'Transmission : {{spec}}',
      fuelEconomy: 'Consommation : {{city}}/{{highway}} {{unit}}',
      range: 'Autonomie : {{value}} {{unit}}',
      dimensions: '{{length}} x {{width}} x {{height}} {{unit}}',
      weight: 'Poids : {{value}} {{unit}}',
      towing: 'Remorquage : {{value}} {{unit}}',
      payload: 'Charge Utile : {{value}} {{unit}}',
    },
    errors: {
      localeNotFound: 'Locale "{{locale}}" introuvable',
      translationMissing: 'Traduction manquante pour la clé : "{{key}}"',
      interpolationError: 'Erreur d\'interpolation pour la clé : "{{key}}"',
    },
  },
  de: {
    common: {
      loading: 'Laden...',
      error: 'Fehler',
      save: 'Speichern',
      cancel: 'Abbrechen',
      confirm: 'Bestätigen',
    },
    vehicle: {
      sedan: 'Limousine',
      suv: 'SUV',
      truck: 'LKW',
      coupe: 'Coupé',
      hatchback: 'Schrägheck',
      wagon: 'Kombi',
      convertible: 'Cabriolet',
      van: 'Van',
      terminology: {
        MSRP: 'UVP',
        invoice: 'Rechnungspreis',
        destination: 'Überführungskosten',
        mpg: 'MPG',
        range: 'Reichweite',
        horsepower: 'PS',
        torque: 'Drehmoment',
        acceleration: '0-100 km/h',
        topSpeed: 'Höchstgeschwindigkeit',
        cargoCapacity: 'Ladevolumen',
        seating: 'Sitze',
        drivetrain: 'Antrieb',
        transmission: 'Getriebe',
        fuelType: 'Kraftstoffart',
        bodyStyle: 'Karosserieform',
      },
    },
    pricing: {
      price: 'Preis: {{amount}}',
      monthlyPayment: 'Monatlich: {{amount}}',
      totalPrice: 'Gesamt: {{amount}}',
      discount: 'Rabatt: {{percent}}%',
      currencyFormat: '{{amount}} {{symbol}}',
    },
    pluralization: {
      vehicle: '{{count}} Fahrzeug',
      vehicle_plural: '{{count}} Fahrzeuge',
      day: '{{count}} Tag',
      day_plural: '{{count}} Tage',
      review: '{{count}} Bewertung',
      review_plural: '{{count}} Bewertungen',
    },
    specs: {
      engine: 'Motor: {{spec}}',
      transmission: 'Getriebe: {{spec}}',
      drivetrain: 'Antrieb: {{spec}}',
      fuelEconomy: 'Verbrauch: {{city}}/{{highway}} {{unit}}',
      range: 'Reichweite: {{value}} {{unit}}',
      dimensions: '{{length}} x {{width}} x {{height}} {{unit}}',
      weight: 'Gewicht: {{value}} {{unit}}',
      towing: 'Anhängelast: {{value}} {{unit}}',
      payload: 'Nutzlast: {{value}} {{unit}}',
    },
    errors: {
      localeNotFound: 'Locale "{{locale}}" nicht gefunden',
      translationMissing: 'Übersetzung fehlt für Schlüssel: "{{key}}"',
      interpolationError: 'Interpolationsfehler für Schlüssel: "{{key}}"',
    },
  },
  es: {
    common: {
      loading: 'Cargando...',
      error: 'Error',
      save: 'Guardar',
      cancel: 'Cancelar',
      confirm: 'Confirmar',
    },
    vehicle: {
      sedan: 'Sedán',
      suv: 'SUV',
      truck: 'Camión',
      coupe: 'Cupé',
      hatchback: 'Hatchback',
      wagon: 'Familiar',
      convertible: 'Descapotable',
      van: 'Furgoneta',
      terminology: {
        MSRP: 'PVP',
        invoice: 'Precio Factura',
        destination: 'Gastos de Destino',
        mpg: 'MPG',
        range: 'Autonomía',
        horsepower: 'Caballos',
        torque: 'Par',
        acceleration: '0-100 km/h',
        topSpeed: 'Velocidad Máx',
        cargoCapacity: 'Capacidad de Carga',
        seating: 'Plazas',
        drivetrain: 'Tracción',
        transmission: 'Transmisión',
        fuelType: 'Tipo de Combustible',
        bodyStyle: 'Tipo de Carrocería',
      },
    },
    pricing: {
      price: 'Precio: {{amount}}',
      monthlyPayment: 'Mensual: {{amount}}',
      totalPrice: 'Total: {{amount}}',
      discount: 'Descuento: {{percent}}%',
      currencyFormat: '{{amount}} {{symbol}}',
    },
    pluralization: {
      vehicle: '{{count}} vehículo',
      vehicle_plural: '{{count}} vehículos',
      day: '{{count}} día',
      day_plural: '{{count}} días',
      review: '{{count}} reseña',
      review_plural: '{{count}} reseñas',
    },
    specs: {
      engine: 'Motor: {{spec}}',
      transmission: 'Transmisión: {{spec}}',
      drivetrain: 'Tracción: {{spec}}',
      fuelEconomy: 'Consumo: {{city}}/{{highway}} {{unit}}',
      range: 'Autonomía: {{value}} {{unit}}',
      dimensions: '{{length}} x {{width}} x {{height}} {{unit}}',
      weight: 'Peso: {{value}} {{unit}}',
      towing: 'Remolque: {{value}} {{unit}}',
      payload: 'Carga Útil: {{value}} {{unit}}',
    },
    errors: {
      localeNotFound: 'Locale "{{locale}}" no encontrado',
      translationMissing: 'Traducción faltante para clave: "{{key}}"',
      interpolationError: 'Error de interpolación para clave: "{{key}}"',
    },
  },
  ja: {
    common: {
      loading: '読み込み中...',
      error: 'エラー',
      save: '保存',
      cancel: 'キャンセル',
      confirm: '確認',
    },
    vehicle: {
      sedan: 'セダン',
      suv: 'SUV',
      truck: 'トラック',
      coupe: 'クーペ',
      hatchback: 'ハッチバック',
      wagon: 'ワゴン',
      convertible: 'コンバーチブル',
      van: 'バン',
      terminology: {
        MSRP: '希望小売価格',
        invoice: '請求価格',
        destination: '輸送費',
        mpg: 'MPG',
        range: '航続距離',
        horsepower: '馬力',
        torque: 'トルク',
        acceleration: '0-100 km/h',
        topSpeed: '最高速度',
        cargoCapacity: '積載量',
        seating: '定員',
        drivetrain: '駆動方式',
        transmission: 'トランスミッション',
        fuelType: '燃料タイプ',
        bodyStyle: 'ボディタイプ',
      },
    },
    pricing: {
      price: '価格: {{amount}}',
      monthlyPayment: '月々: {{amount}}',
      totalPrice: '合計: {{amount}}',
      discount: '割引: {{percent}}%',
      currencyFormat: '{{symbol}}{{amount}}',
    },
    pluralization: {
      vehicle: '{{count}}台の車両',
      vehicle_plural: '{{count}}台の車両',
      day: '{{count}}日',
      day_plural: '{{count}}日',
      review: '{{count}}件のレビュー',
      review_plural: '{{count}}件のレビュー',
    },
    specs: {
      engine: 'エンジン: {{spec}}',
      transmission: 'トランスミッション: {{spec}}',
      drivetrain: '駆動方式: {{spec}}',
      fuelEconomy: '燃費: {{city}}/{{highway}} {{unit}}',
      range: '航続距離: {{value}} {{unit}}',
      dimensions: '{{length}} x {{width}} x {{height}} {{unit}}',
      weight: '重量: {{value}} {{unit}}',
      towing: '牽引力: {{value}} {{unit}}',
      payload: '積載量: {{value}} {{unit}}',
    },
    errors: {
      localeNotFound: 'ロケール "{{locale}}" が見つかりません',
      translationMissing: 'キー "{{key}}" の翻訳がありません',
      interpolationError: 'キー "{{key}}" の補間エラー',
    },
  },
};

describe('TranslationService', () => {
  let service: TranslationService;

  beforeEach(() => {
    service = new TranslationService();
    vi.clearAllMocks();
  });

  afterEach(() => {
    service.destroy();
  });

  describe('loadLocale', () => {
    it('should load English locale successfully', async () => {
      const locale = await service.loadLocale('en', testLocales.en);
      expect(locale).toBe('en');
      expect(service.getCurrentLocale()).toBe('en');
      expect(service.isLocaleLoaded('en')).toBe(true);
    });

    it('should load French locale successfully', async () => {
      const locale = await service.loadLocale('fr', testLocales.fr);
      expect(locale).toBe('fr');
      expect(service.getCurrentLocale()).toBe('fr');
      expect(service.isLocaleLoaded('fr')).toBe(true);
    });

    it('should load German locale successfully', async () => {
      const locale = await service.loadLocale('de', testLocales.de);
      expect(locale).toBe('de');
      expect(service.getCurrentLocale()).toBe('de');
    });

    it('should load Spanish locale successfully', async () => {
      const locale = await service.loadLocale('es', testLocales.es);
      expect(locale).toBe('es');
      expect(service.getCurrentLocale()).toBe('es');
    });

    it('should load Japanese locale successfully', async () => {
      const locale = await service.loadLocale('ja', testLocales.ja);
      expect(locale).toBe('ja');
      expect(service.getCurrentLocale()).toBe('ja');
    });

    it('should throw error when loading duplicate locale', async () => {
      await service.loadLocale('en', testLocales.en);
      await expect(service.loadLocale('en', testLocales.en)).rejects.toThrow(
        'Locale "en" is already loaded'
      );
    });

    it('should emit localeLoaded event', async () => {
      const listener = vi.fn();
      service.on('localeLoaded', listener);
      await service.loadLocale('en', testLocales.en);
      expect(listener).toHaveBeenCalledWith('en');
    });

    it('should load multiple locales and keep them in memory', async () => {
      await service.loadLocale('en', testLocales.en);
      await service.loadLocale('fr', testLocales.fr);
      await service.loadLocale('de', testLocales.de);

      expect(service.isLocaleLoaded('en')).toBe(true);
      expect(service.isLocaleLoaded('fr')).toBe(true);
      expect(service.isLocaleLoaded('de')).toBe(true);
      expect(service.getLoadedLocales()).toEqual(['en', 'fr', 'de']);
    });
  });

  describe('setLocale', () => {
    beforeEach(async () => {
      await service.loadLocale('en', testLocales.en);
      await service.loadLocale('fr', testLocales.fr);
    });

    it('should switch to French locale', () => {
      service.setLocale('fr');
      expect(service.getCurrentLocale()).toBe('fr');
    });

    it('should emit localeChanged event', () => {
      const listener = vi.fn();
      service.on('localeChanged', listener);
      service.setLocale('fr');
      expect(listener).toHaveBeenCalledWith('fr', 'en');
    });

    it('should