import { z } from 'zod';
import { produce } from 'immer';
import { VehicleModel, VehicleModels, VehicleOption, VehicleOptions } from '../utils/vehicleService.js';

// ============================================
// Types
// ============================================

export interface Configuration {
  id: string;
  userId: string;
  name: string;
  baseModel: VehicleModel;
  selectedOptions: Record<string, VehicleOption>;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}

export interface ConfigurationPatch {
  name?: string;
  baseModel?: VehicleModel;
  selectedOptions?: Record<string, VehicleOption>;
}

export interface ConfigurationSummary {
  id: string;
  userId: string;
  name: string;
  baseModelId: string;
  optionCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ConfigurationStorage {
  save(config: Configuration): Promise<void>;
  get(id: string): Promise<Configuration | null>;
  getByUser(userId: string): Promise<Configuration[]>;
  delete(id: string): Promise<void>;
  clear(): Promise<void>;
}

// ============================================
// Zod Schemas
// ============================================

const vehicleOptionSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  category: z.string(),
  price: z.number().nonnegative(),
  compatibleModels: z.array(z.string()),
  dependencies: z.array(z.string()).optional(),
  conflicts: z.array(z.string()).optional(),
});

const vehicleModelSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  basePrice: z.number().nonnegative(),
  category: z.string(),
  availableOptions: z.array(z.string()),
  specifications: z.record(z.unknown()),
});

const configurationSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().min(1),
  name: z.string().min(1).max(100),
  baseModel: vehicleModelSchema,
  selectedOptions: z.record(vehicleOptionSchema),
  createdAt: z.date(),
  updatedAt: z.date(),
  version: z.number().int().positive(),
});

const patchSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  baseModel: vehicleModelSchema.optional(),
  selectedOptions: z.record(vehicleOptionSchema).optional(),
}).refine((data) => Object.keys(data).length > 0, {
  message: 'At least one field must be provided for update',
});

// ============================================
// Configuration Validator
// ============================================

export class ConfigurationValidator {
  private modelMap: Map<string, VehicleModel>;
  private optionMap: Map<string, VehicleOption>;

  constructor() {
    this.modelMap = new Map(VehicleModels.map((m) => [m.id, m]));
    this.optionMap = new Map(VehicleOptions.map((o) => [o.id, o]));
  }

  validateConfiguration(config: unknown): { success: true; data: Configuration } | { success: false; errors: z.ZodError } {
    const result = configurationSchema.safeParse(config);
    if (!result.success) {
      return { success: false, errors: result.error };
    }

    const businessValidation = this.validateBusinessRules(result.data);
    if (!businessValidation.valid) {
      return {
        success: false,
        errors: new z.ZodError(businessValidation.errors.map((msg) => ({
          code: 'custom',
          message: msg,
          path: [],
        }))),
      };
    }

    return { success: true, data: result.data };
  }

  validatePatch(patch: unknown): { success: true; data: ConfigurationPatch } | { success: false; errors: z.ZodError } {
    const result = patchSchema.safeParse(patch);
    if (!result.success) {
      return { success: false, errors: result.error };
    }

    if (result.data.baseModel || result.data.selectedOptions) {
      const tempConfig: Partial<Configuration> = {
        baseModel: result.data.baseModel,
        selectedOptions: result.data.selectedOptions,
      };
      const businessValidation = this.validateBusinessRules(tempConfig as Configuration);
      if (!businessValidation.valid) {
        return {
          success: false,
          errors: new z.ZodError(businessValidation.errors.map((msg) => ({
            code: 'custom',
            message: msg,
            path: [],
          }))),
        };
      }
    }

    return { success: true, data: result.data };
  }

  private validateBusinessRules(config: Partial<Configuration>): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (config.baseModel && config.selectedOptions) {
      const model = config.baseModel;
      const options = config.selectedOptions;

      for (const option of Object.values(options)) {
        if (!model.availableOptions.includes(option.id)) {
          errors.push(`Option "${option.name}" is not compatible with model "${model.name}"`);
        }

        if (option.dependencies) {
          for (const depId of option.dependencies) {
            if (!options[depId]) {
              const depOption = this.optionMap.get(depId);
              errors.push(`Option "${option.name}" requires "${depOption?.name ?? depId}"`);
            }
          }
        }

        if (option.conflicts) {
          for (const conflictId of option.conflicts) {
            if (options[conflictId]) {
              const conflictOption = this.optionMap.get(conflictId);
              errors.push(`Option "${option.name}" conflicts with "${conflictOption?.name ?? conflictId}"`);
            }
          }
        }
      }
    }

    return { valid: errors.length === 0, errors };
  }

  getModelById(id: string): VehicleModel | undefined {
    return this.modelMap.get(id);
  }

  getOptionById(id: string): VehicleOption | undefined {
    return this.optionMap.get(id);
  }

  getCompatibleOptions(modelId: string): VehicleOption[] {
    const model = this.modelMap.get(modelId);
    if (!model) return [];
    return model.availableOptions
      .map((id) => this.optionMap.get(id))
      .filter((o): o is VehicleOption => o !== undefined);
  }
}

// ============================================
// Configuration Storage Implementation (IndexedDB)
// ============================================

const DB_NAME = 'VehicleConfigDB';
const STORE_NAME = 'configurations';
const DB_VERSION = 1;

class IndexedDBStorage implements ConfigurationStorage {
  private dbPromise: Promise<IDBDatabase>;

  constructor() {
    this.dbPromise = this.initDB();
  }

  private initDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('userId', 'userId', { unique: false });
          store.createIndex('updatedAt', 'updatedAt', { unique: false });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  private async getStore(mode: IDBTransactionMode = 'readonly'): Promise<IDBObjectStore> {
    const db = await this.dbPromise;
    const tx = db.transaction(STORE_NAME, mode);
    return tx.objectStore(STORE_NAME);
  }

  async save(config: Configuration): Promise<void> {
    const store = await this.getStore('readwrite');
    return new Promise((resolve, reject) => {
      const request = store.put(this.serializeConfig(config));
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async get(id: string): Promise<Configuration | null> {
    const store = await this.getStore();
    return new Promise((resolve, reject) => {
      const request = store.get(id);
      request.onsuccess = () => resolve(request.result ? this.deserializeConfig(request.result) : null);
      request.onerror = () => reject(request.error);
    });
  }

  async getByUser(userId: string): Promise<Configuration[]> {
    const store = await this.getStore();
    const index = store.index('userId');
    return new Promise((resolve, reject) => {
      const request = index.getAll(userId);
      request.onsuccess = () => resolve(request.result.map(this.deserializeConfig));
      request.onerror = () => reject(request.error);
    });
  }

  async delete(id: string): Promise<void> {
    const store = await this.getStore('readwrite');
    return new Promise((resolve, reject) => {
      const request = store.delete(id);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async clear(): Promise<void> {
    const store = await this.getStore('readwrite');
    return new Promise((resolve, reject) => {
      const request = store.clear();
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  private serializeConfig(config: Configuration): Record<string, unknown> {
    return {
      ...config,
      createdAt: config.createdAt.toISOString(),
      updatedAt: config.updatedAt.toISOString(),
    };
  }

  private deserializeConfig(data: Record<string, unknown>): Configuration {
    return {
      ...data,
      createdAt: new Date(data.createdAt as string),
      updatedAt: new Date(data.updatedAt as string),
    } as Configuration;
  }
}

// ============================================
// Vehicle Configuration Service
// ============================================

export class VehicleConfigurationService {
  private storage: ConfigurationStorage;
  private validator: ConfigurationValidator;
  private cache: Map<string, { config: Configuration; timestamp: number }>;
  private readonly CACHE_TTL = 5 * 60 * 1000; // 5 minutes

  constructor(storage: ConfigurationStorage, validator: ConfigurationValidator) {
    this.storage = storage;
    this.validator = validator;
    this.cache = new Map();
  }

  async createConfiguration(
    userId: string,
    baseModel: VehicleModel,
    options: Record<string, VehicleOption> = {},
    name?: string
  ): Promise<Configuration> {
    const config: Configuration = {
      id: crypto.randomUUID(),
      userId,
      name: name ?? `${baseModel.name} Configuration`,
      baseModel,
      selectedOptions: options,
      createdAt: new Date(),
      updatedAt: new Date(),
      version: 1,
    };

    const validation = this.validator.validateConfiguration(config);
    if (!validation.success) {
      throw new Error(`Invalid configuration: ${validation.errors.errors.map((e) => e.message).join(', ')}`);
    }

    await this.storage.save(config);
    this.setCache(config.id, config);
    return config;
  }

  async getConfiguration(id: string): Promise<Configuration | null> {
    const cached = this.getCache(id);
    if (cached) return cached;

    const config = await this.storage.get(id);
    if (config) {
      this.setCache(id, config);
    }
    return config;
  }

  async updateConfiguration(id: string, patches: ConfigurationPatch): Promise<Configuration> {
    const existing = await this.getConfiguration(id);
    if (!existing) {
      throw new Error(`Configuration ${id} not found`);
    }

    const patchValidation = this.validator.validatePatch(patches);
    if (!patchValidation.success) {
      throw new Error(`Invalid patch: ${patchValidation.errors.errors.map((e) => e.message).join(', ')}`);
    }

    const updated = produce(existing, (draft) => {
      if (patchValidation.data.name !== undefined) {
        draft.name = patchValidation.data.name;
      }
      if (patchValidation.data.baseModel !== undefined) {
        draft.baseModel = patchValidation.data.baseModel;
        // Clear incompatible options when model changes
        const compatibleOptions = this.validator.getCompatibleOptions(draft.baseModel.id);
        const compatibleIds = new Set(compatibleOptions.map((o) => o.id));
        for (const key of Object.keys(draft.selectedOptions)) {
          if (!compatibleIds.has(key)) {
            delete draft.selectedOptions[key];
          }
        }
      }
      if (patchValidation.data.selectedOptions !== undefined) {
        draft.selectedOptions = patchValidation.data.selectedOptions;
      }
      draft.updatedAt = new Date();
      draft.version += 1;
    });

    const validation = this.validator.validateConfiguration(updated);
    if (!validation.success) {
      throw new Error(`Updated configuration invalid: ${validation.errors.errors.map((e) => e.message).join(', ')}`);
    }

    await this.storage.save(updated);
    this.setCache(id, updated);
    return updated;
  }

  async deleteConfiguration(id: string): Promise<void> {
    await this.storage.delete(id);
    this.cache.delete(id);
  }

  async duplicateConfiguration(id: string, newName: string): Promise<Configuration> {
    const existing = await this.getConfiguration(id);
    if (!existing) {
      throw new Error(`Configuration ${id} not found`);
    }

    return this.createConfiguration(
      existing.userId,
      existing.baseModel,
      { ...existing.selectedOptions },
      newName
    );
  }

  async getUserConfigurations(userId: string): Promise<ConfigurationSummary[]> {
    const configs = await this.storage.getByUser(userId);
    return configs.map((c) => ({
      id: c.id,
      userId: c.userId,
      name: c.name,
      baseModelId: c.baseModel.id,
      optionCount: Object.keys(c.selectedOptions).length,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    }));
  }

  validateConfiguration(config: Configuration): { valid: boolean; errors: string[] } {
    const result = this.validator.validateConfiguration(config);
    if (result.success) {
      return { valid: true, errors: [] };
    }
    return { valid: false, errors: result.errors.errors.map((e) => e.message) };
  }

  private getCache(id: string): Configuration | null {
    const entry = this.cache.get(id);
    if (!entry) return null;
    if (Date.now() - entry.timestamp > this.CACHE_TTL) {
      this.cache.delete(id);
      return null;
    }
    return entry.config;
  }

  private setCache(id: string, config: Configuration): void {
    this.cache.set(id, { config, timestamp: Date.now() });
  }

  clearCache(): void {
    this.cache.clear();
  }
}

// ============================================
// Factory Function
// ============================================

export function createVehicleConfigurationService(): VehicleConfigurationService {
  const storage = new IndexedDBStorage();
  const validator = new ConfigurationValidator();
  return new VehicleConfigurationService(storage, validator);
}