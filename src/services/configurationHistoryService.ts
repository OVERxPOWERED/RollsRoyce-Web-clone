import { produce } from 'immer';
import { ConfigurationStorage } from '../storage/configurationStorage';
import { ConfigurationDiffService } from './configurationDiffService';
import {
  Configuration,
  ConfigurationVersion,
  ConfigurationDiff,
  RollbackResult,
  ConfigurationChange,
} from '../types/configuration';

export class ConfigurationHistoryService {
  private storage: ConfigurationStorage;
  private diffService: ConfigurationDiffService;

  constructor(storage: ConfigurationStorage, diffService: ConfigurationDiffService) {
    this.storage = storage;
    this.diffService = diffService;
  }

  async createSnapshot(
    config: Configuration,
    changedBy: string,
    reason: string
  ): Promise<ConfigurationVersion> {
    const clonedConfig = produce(config, (draft) => {
      // Deep clone via immer - no mutations needed, just returns clone
    });

    const versionNumber = await this.storage.getNextVersionNumber(config.id);
    const previousVersion = await this.storage.getLatestVersion(config.id);

    let diff: ConfigurationDiff | undefined;
    if (previousVersion) {
      diff = this.diffService.computeDiff(previousVersion.snapshot, clonedConfig);
    }

    const version: ConfigurationVersion = {
      id: `${config.id}-v${versionNumber}`,
      configId: config.id,
      version: versionNumber,
      snapshot: clonedConfig,
      changedBy,
      reason,
      timestamp: new Date().toISOString(),
      diff,
    };

    await this.storage.saveVersion(version);
    return version;
  }

  async getHistory(configId: string): Promise<ConfigurationVersion[]> {
    return this.storage.getVersions(configId);
  }

  async rollback(
    configId: string,
    targetVersion: number,
    requestedBy: string,
    reason: string
  ): Promise<RollbackResult> {
    const targetVersionObj = await this.storage.getVersion(configId, targetVersion);
    if (!targetVersionObj) {
      return {
        success: false,
        error: `Version ${targetVersion} not found for configuration ${configId}`,
      };
    }

    const latestVersion = await this.storage.getLatestVersion(configId);
    if (!latestVersion) {
      return {
        success: false,
        error: `No versions found for configuration ${configId}`,
      };
    }

    if (latestVersion.version === targetVersion) {
      return {
        success: false,
        error: `Already at version ${targetVersion}`,
      };
    }

    const restoredConfig = produce(targetVersionObj.snapshot, (draft) => {
      draft.id = configId;
      draft.updatedAt = new Date().toISOString();
    });

    const newVersionNumber = latestVersion.version + 1;
    const diff = this.diffService.computeDiff(latestVersion.snapshot, restoredConfig);

    const rollbackVersion: ConfigurationVersion = {
      id: `${configId}-v${newVersionNumber}`,
      configId,
      version: newVersionNumber,
      snapshot: restoredConfig,
      changedBy: requestedBy,
      reason: `Rollback to version ${targetVersion}: ${reason}`,
      timestamp: new Date().toISOString(),
      diff,
    };

    await this.storage.saveVersion(rollbackVersion);

    return {
      success: true,
      newVersion: rollbackVersion,
      restoredConfig,
    };
  }

  async compareVersions(
    configId: string,
    v1: number,
    v2: number
  ): Promise<ConfigurationDiff> {
    const version1 = await this.storage.getVersion(configId, v1);
    const version2 = await this.storage.getVersion(configId, v2);

    if (!version1) {
      throw new Error(`Version ${v1} not found for configuration ${configId}`);
    }
    if (!version2) {
      throw new Error(`Version ${v2} not found for configuration ${configId}`);
    }

    return this.diffService.computeDiff(version1.snapshot, version2.snapshot);
  }
}

let singletonInstance: ConfigurationHistoryService | null = null;

export function getConfigurationHistoryService(
  storage?: ConfigurationStorage,
  diffService?: ConfigurationDiffService
): ConfigurationHistoryService {
  if (!singletonInstance) {
    if (!storage || !diffService) {
      throw new Error('ConfigurationHistoryService requires storage and diffService on first initialization');
    }
    singletonInstance = new ConfigurationHistoryService(storage, diffService);
  }
  return singletonInstance;
}

export function resetConfigurationHistoryService(): void {
  singletonInstance = null;
}