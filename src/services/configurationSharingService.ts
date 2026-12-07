import { Configuration } from './vehicleConfigurationService';
import { formatVehiclePrice } from '../utils/advancedFormatters';

export interface ShareOptions {
  expiresIn?: number;
  includePrice?: boolean;
  includeDealerInfo?: boolean;
  locale?: string;
  maxAccessCount?: number;
}

export interface ShareResult {
  url: string;
  expiresAt: Date;
  accessToken: string;
}

export interface DealerExportFormat {
  vin: string;
  modelCode: string;
  modelYear: number;
  exteriorColorCode: string;
  interiorColorCode: string;
  optionCodes: string[];
  packageCodes: string[];
  dealerCode?: string;
  customerName?: string;
  orderReference?: string;
  pricing: {
    msrp: number;
    invoice: number;
    destinationCharge: number;
    totalOptions: number;
  };
  metadata: {
    exportedAt: string;
    exportedBy: string;
    version: string;
  };
}

export interface PDFExportOptions {
  locale?: string;
  includePrice?: boolean;
  includeDealerInfo?: boolean;
  dealerName?: string;
  customerName?: string;
  watermark?: string;
}

export interface ImportValidationResult {
  valid: boolean;
  configuration?: Configuration;
  errors: string[];
  warnings: string[];
}

interface ShareTokenPayload {
  configId: string;
  iat: number;
  exp: number;
  nonce: string;
  options: ShareOptions;
}

class ShareTokenManager {
  private static instance: ShareTokenManager;
  private cryptoKey: CryptoKey | null = null;
  private readonly algorithm = 'HMAC';
  private readonly hashAlgorithm = 'SHA-256';
  private readonly keyLength = 256;

  private constructor() {}

  static getInstance(): ShareTokenManager {
    if (!ShareTokenManager.instance) {
      ShareTokenManager.instance = new ShareTokenManager();
    }
    return ShareTokenManager.instance;
  }

  async initializeKey(): Promise<void> {
    const secret = this.getSecretFromEnv();
    const keyData = new TextEncoder().encode(secret);
    
    this.cryptoKey = await crypto.subtle.importKey(
      'raw',
      keyData,
      { name: this.algorithm, hash: this.hashAlgorithm },
      false,
      ['sign', 'verify']
    );
  }

  private getSecretFromEnv(): string {
    const envSecret = import.meta.env?.VITE_SHARE_TOKEN_SECRET;
    if (envSecret && envSecret.length >= 32) {
      return envSecret;
    }
    
    const fallbackSecret = import.meta.env?.VITE_APP_SECRET || 'default-development-secret-key-min-32-chars';
    if (fallbackSecret.length < 32) {
      console.warn('Share token secret is less than 32 characters. Using padded fallback for development.');
      return fallbackSecret.padEnd(32, '0');
    }
    return fallbackSecret;
  }

  async signToken(payload: ShareTokenPayload): Promise<string> {
    if (!this.cryptoKey) {
      await this.initializeKey();
    }

    const encoder = new TextEncoder();
    const data = encoder.encode(JSON.stringify(payload));
    const signature = await crypto.subtle.sign(this.algorithm, this.cryptoKey!, data);
    
    const combined = new Uint8Array(data.length + signature.byteLength);
    combined.set(data);
    combined.set(new Uint8Array(signature), data.length);
    
    return this.base64UrlEncode(combined);
  }

  async verifyToken(token: string): Promise<ShareTokenPayload | null> {
    if (!this.cryptoKey) {
      await this.initializeKey();
    }

    try {
      const decoded = this.base64UrlDecode(token);
      const dataLength = decoded.length - 32;
      const data = decoded.slice(0, dataLength);
      const signature = decoded.slice(dataLength);

      const isValid = await crypto.subtle.verify(
        this.algorithm,
        this.cryptoKey!,
        signature,
        data
      );

      if (!isValid) {
        return null;
      }

      const payload = JSON.parse(new TextDecoder().decode(data)) as ShareTokenPayload;
      
      if (payload.exp * 1000 < Date.now()) {
        return null;
      }

      return payload;
    } catch {
      return null;
    }
  }

  private base64UrlEncode(buffer: Uint8Array): string {
    return btoa(String.fromCharCode(...buffer))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');
  }

  private base64UrlDecode(str: string): Uint8Array {
    str = str.replace(/-/g, '+').replace(/_/g, '/');
    const pad = str.length % 4;
    if (pad) {
      str += '='.repeat(4 - pad);
    }
    const binary = atob(str);
    return new Uint8Array([...binary].map(c => c.charCodeAt(0)));
  }

  generateNonce(): string {
    const array = new Uint8Array(16);
    crypto.getRandomValues(array);
    return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
  }
}

class ConfigurationStorage {
  private static instance: ConfigurationStorage;
  private storage: Map<string, { config: Configuration; accessCount: number; maxAccess?: number }> = new Map();

  private constructor() {}

  static getInstance(): ConfigurationStorage {
    if (!ConfigurationStorage.instance) {
      ConfigurationStorage.instance = new ConfigurationStorage();
    }
    return ConfigurationStorage.instance;
  }

  store(configId: string, config: Configuration, maxAccess?: number): void {
    this.storage.set(configId, { config, accessCount: 0, maxAccess });
  }

  retrieve(configId: string): Configuration | null {
    const entry = this.storage.get(configId);
    if (!entry) return null;

    if (entry.maxAccess && entry.accessCount >= entry.maxAccess) {
      this.storage.delete(configId);
      return null;
    }

    entry.accessCount++;
    return entry.config;
  }

  delete(configId: string): void {
    this.storage.delete(configId);
  }

  cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.storage.entries()) {
      if (entry.maxAccess && entry.accessCount >= entry.maxAccess) {
        this.storage.delete(key);
      }
    }
  }
}

export class ConfigurationSharingService {
  private tokenManager: ShareTokenManager;
  private storage: ConfigurationStorage;
  private baseUrl: string;

  constructor(baseUrl?: string) {
    this.tokenManager = ShareTokenManager.getInstance();
    this.storage = ConfigurationStorage.getInstance();
    this.baseUrl = baseUrl || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');
  }

  async generateShareUrl(config: Configuration, options: ShareOptions = {}): Promise<ShareResult> {
    const configId = this.generateConfigId(config);
    const expiresIn = options.expiresIn || 7 * 24 * 60 * 60 * 1000;
    const expiresAt = new Date(Date.now() + expiresIn);

    this.storage.store(configId, config, options.maxAccess);

    const payload: ShareTokenPayload = {
      configId,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(expiresAt.getTime() / 1000),
      nonce: this.tokenManager.generateNonce(),
      options
    };

    const accessToken = await this.tokenManager.signToken(payload);
    const url = `${this.baseUrl}/shared/${configId}?token=${accessToken}`;

    return { url, expiresAt, accessToken };
  }

  async validateAndRetrieve(configId: string, token: string): Promise<Configuration | null> {
    const payload = await this.tokenManager.verifyToken(token);
    if (!payload || payload.configId !== configId) {
      return null;
    }

    return this.storage.retrieve(configId);
  }

  private generateConfigId(config: Configuration): string {
    const data = `${config.vehicleId}-${config.exteriorColor}-${config.interiorColor}-${config.selectedPackages.join(',')}-${config.selectedOptions.join(',')}-${Date.now()}`;
    let hash = 0;
    for (let i = 0; i < data.length; i++) {
      const char = data.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash |= 0;
    }
    return `cfg_${Math.abs(hash).toString(36)}${Date.now().toString(36)}`;
  }

  async exportToPDF(config: Configuration, options: PDFExportOptions = {}): Promise<Blob> {
    const locale = options.locale || 'en-US';
    const includePrice = options.includePrice !== false;
    const includeDealerInfo = options.includeDealerInfo || false;

    const htmlContent = this.generatePDFHTML(config, {
      locale,
      includePrice,
      includeDealerInfo,
      dealerName: options.dealerName,
      customerName: options.customerName,
      watermark: options.watermark
    });

    return this.generatePDFFromHTML(htmlContent);
  }

  private generatePDFHTML(config: Configuration, options: PDFExportOptions & { locale: string; includePrice: boolean; includeDealerInfo: boolean }): string {
    const { locale, includePrice, includeDealerInfo, dealerName, customerName, watermark } = options;
    const price = formatVehiclePrice(config.totalPrice, locale);
    const msrp = formatVehiclePrice(config.basePrice + config.optionsPrice + config.packagesPrice, locale);
    const date = new Date().toLocaleDateString(locale, { year: 'numeric', month: 'long', day: 'numeric' });

    return `
<!DOCTYPE html>
<html lang="${locale}">
<head>
  <meta charset="UTF-8">
  <title>Vehicle Configuration - ${config.vehicleId}</title>
  <style>
    @page { margin: 2cm; size: A4; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #1a1a2e; }
    .header { text-align: center; border-bottom: 3px solid #1a1a2e; padding-bottom: 20px; margin-bottom: 30px; }
    .logo { font-size: 28px; font-weight: 700; color: #1a1a2e; margin-bottom: 8px; }
    .tagline { color: #64748b; font-size: 14px; }
    .vehicle-info { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; margin-bottom: 30px; }
    .info-card { background: #f8fafc; border-radius: 8px; padding: 16px; border-left: 4px solid #1a1a2e; }
    .info-label { font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; margin-bottom: 4px; }
    .info-value { font-size: 16px; font-weight: 600; color: #1a1a2e; }
    .section { margin-bottom: 30px; }
    .section-title { font-size: 18px; font-weight: 700; color: #1a1a2e; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; margin-bottom: 16px; }
    .options-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
    .option-item { display: flex; justify-content: space-between; align-items: center; padding: 12px; background: #fff; border: 1px solid #e2e8f0; border-radius: 6px; }
    .option-name { font-weight: 500; }
    .option-price { color: #059669; font-weight: 600; }
    .pricing-table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    .pricing-table th, .pricing-table td { padding: 12px; text-align: left; border-bottom: 1px solid #e2e8f0; }
    .pricing-table th { background: #f8fafc; font-weight: 600; }
    .pricing-table .total { font-weight: 700; font-size: 18px; border-top: 2px solid #1a1a2e; }
    .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e2e8f0; text-align: center; color: #64748b; font-size: 12px; }
    .watermark { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%) rotate(-45deg); font-size: 80px; color: rgba(0,0,0,0.05); pointer-events: none; z-index: -1; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  ${watermark ? `<div class="watermark">${watermark}</div>` : ''}
  <div class="header">
    <div class="logo">AUTO CONFIGURATOR</div>
    <div class="tagline">Official Vehicle Configuration Summary</div>
  </div>

  ${includeDealerInfo && (dealerName || customerName) ? `
  <div class="vehicle-info">
    ${dealerName ? `<div class="info-card"><div class="info-label">Dealer</div><div class="info-value">${dealerName}</div></div>` : ''}
    ${customerName ? `<div class="info-card"><div class="info-label">Customer</div><div class="info-value">${customerName}</div></div>` : ''}
    <div class="info-card"><div class="info-label">Date</div><div class="info-value">${date}</div></div>
    <div class="info-card"><div class="info-label">Configuration ID</div><div class="info-value">${this.generateConfigId(config)}</div></div>
  </div>
  ` : ''}

  <div class="section">
    <h2 class="section-title">Vehicle Details</h2>
    <div class="vehicle-info">
      <div class="info-card"><div class="info-label">Model</div><div class="info-value">${config.vehicleId}</div></div>
      <div class="info-card"><div class="info-label">Exterior Color</div><div class="info-value">${config.exteriorColor}</div></div>
      <div class="info-card"><div class="info-label">Interior Color</div><div class="info-value">${config.interiorColor}</div></div>
      <div class="info-card"><div class="info-label">Drivetrain</div><div class="info-value">${config.drivetrain || 'Standard'}</div></div>
    </div>
  </div>

  ${config.selectedPackages.length > 0 ? `
  <div class="section">
    <h2 class="section-title">Selected Packages</h2>
    <div class="options-grid">
      ${config.selectedPackages.map(pkg => `
        <div class="option-item">
          <span class="option-name">${pkg}</span>
          <span class="option-price">${formatVehiclePrice(config.packagesPrice / config.selectedPackages.length, locale)}</span>
        </div>
      `).join('')}
    </div>
  </div>
  ` : ''}

  ${config.selectedOptions.length > 0 ? `
  <div class="section">
    <h2 class="section-title">Selected Options</h2>
    <div class="options-grid">
      ${config.selectedOptions.map(opt => `
        <div class="option-item">
          <span class="option-name">${opt}</span>
          <span class="option-price">${formatVehiclePrice(config.optionsPrice / config.selectedOptions.length, locale)}</span>
        </div>
      `).join('')}
    </div>
  </div>
  ` : ''}

  ${includePrice ? `
  <div class="section">
    <h2 class="section-title">Pricing Summary</h2>
    <table class="pricing-table">
      <thead>
        <tr><th>Item