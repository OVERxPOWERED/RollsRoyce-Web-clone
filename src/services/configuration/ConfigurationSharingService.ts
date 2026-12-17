import { produce } from 'immer';
import { randomUUID } from 'crypto';
import type { ConfigurationStorage } from '../storage/ConfigurationStorage';
import type { TelemetryService } from '../telemetry/TelemetryService';

export interface SharePermissions {
  canView: boolean;
  canEdit: boolean;
  canComment: boolean;
  canShare: boolean;
  canExport: boolean;
}

export interface Collaborator {
  userId: string;
  permission: SharePermissions;
  addedAt: Date;
  addedBy: string;
}

export interface ShareLink {
  token: string;
  configId: string;
  ownerId: string;
  permissions: SharePermissions;
  collaborators: Map<string, Collaborator>;
  createdAt: Date;
  expiresAt: Date | null;
  revokedAt: Date | null;
  accessCount: number;
  lastAccessedAt: Date | null;
}

export interface CreateShareLinkOptions {
  configId: string;
  ownerId: string;
  permissions?: Partial<SharePermissions>;
  expiryDays?: number;
}

export interface UpdatePermissionsOptions {
  canView?: boolean;
  canEdit?: boolean;
  canComment?: boolean;
  canShare?: boolean;
  canExport?: boolean;
}

const DEFAULT_PERMISSIONS: SharePermissions = {
  canView: true,
  canEdit: false,
  canComment: true,
  canShare: false,
  canExport: true,
};

const SHARE_STORAGE_KEY = 'configuration_shares';

export class ConfigurationSharingService {
  private storage: ConfigurationStorage;
  private telemetry: TelemetryService;
  private sharesCache: Map<string, ShareLink> = new Map();
  private initialized = false;

  constructor(storage: ConfigurationStorage, telemetry: TelemetryService) {
    this.storage = storage;
    this.telemetry = telemetry;
  }

  private async ensureInitialized(): Promise<void> {
    if (this.initialized) return;

    const storedShares = await this.storage.get<Record<string, ShareLink>>(SHARE_STORAGE_KEY);
    if (storedShares) {
      for (const [token, share] of Object.entries(storedShares)) {
        this.sharesCache.set(token, this.deserializeShare(share));
      }
    }
    this.initialized = true;
  }

  private deserializeShare(share: ShareLink & { collaborators: Record<string, Collaborator> }): ShareLink {
    return {
      ...share,
      createdAt: new Date(share.createdAt),
      expiresAt: share.expiresAt ? new Date(share.expiresAt) : null,
      revokedAt: share.revokedAt ? new Date(share.revokedAt) : null,
      lastAccessedAt: share.lastAccessedAt ? new Date(share.lastAccessedAt) : null,
      collaborators: new Map(Object.entries(share.collaborators).map(([k, v]) => [
        k,
        { ...v, addedAt: new Date(v.addedAt) }
      ])),
    };
  }

  private serializeShare(share: ShareLink): ShareLink & { collaborators: Record<string, Collaborator> } {
    return {
      ...share,
      collaborators: Object.fromEntries(share.collaborators),
    };
  }

  private async persistShares(): Promise<void> {
    const sharesObj = Object.fromEntries(
      Array.from(this.sharesCache.entries()).map(([token, share]) => [
        token,
        this.serializeShare(share),
      ])
    );
    await this.storage.set(SHARE_STORAGE_KEY, sharesObj);
  }

  private generateToken(): string {
    return randomUUID().replace(/-/g, '');
  }

  private calculateExpiryDate(expiryDays?: number): Date | null {
    if (!expiryDays || expiryDays <= 0) return null;
    const date = new Date();
    date.setDate(date.getDate() + expiryDays);
    return date;
  }

  private mergePermissions(
    current: SharePermissions,
    updates: Partial<SharePermissions>
  ): SharePermissions {
    return produce(current, (draft) => {
      Object.assign(draft, updates);
    });
  }

  async createShareLink(options: CreateShareLinkOptions): Promise<ShareLink> {
    await this.ensureInitialized();

    const { configId, ownerId, permissions, expiryDays } = options;

    const config = await this.storage.getConfig(configId);
    if (!config) {
      throw new Error(`Configuration ${configId} not found`);
    }

    if (config.ownerId !== ownerId) {
      throw new Error('Only the configuration owner can create share links');
    }

    const token = this.generateToken();
    const now = new Date();
    const expiresAt = this.calculateExpiryDate(expiryDays);

    const shareLink: ShareLink = {
      token,
      configId,
      ownerId,
      permissions: this.mergePermissions(DEFAULT_PERMISSIONS, permissions ?? {}),
      collaborators: new Map(),
      createdAt: now,
      expiresAt,
      revokedAt: null,
      accessCount: 0,
      lastAccessedAt: null,
    };

    this.sharesCache.set(token, shareLink);
    await this.persistShares();

    this.telemetry.emit('config.share.created', {
      token,
      configId,
      ownerId,
      permissions: shareLink.permissions,
      expiresAt: shareLink.expiresAt?.toISOString() ?? null,
    });

    return shareLink;
  }

  async revokeShare(token: string): Promise<void> {
    await this.ensureInitialized();

    const share = this.sharesCache.get(token);
    if (!share) {
      throw new Error(`Share link ${token} not found`);
    }

    if (share.revokedAt) {
      throw new Error(`Share link ${token} is already revoked`);
    }

    const updatedShare = produce(share, (draft) => {
      draft.revokedAt = new Date();
    });

    this.sharesCache.set(token, updatedShare);
    await this.persistShares();

    this.telemetry.emit('config.share.revoked', {
      token,
      configId: share.configId,
      ownerId: share.ownerId,
    });
  }

  async getShareByToken(token: string): Promise<ShareLink | null> {
    await this.ensureInitialized();

    const share = this.sharesCache.get(token);
    if (!share) {
      return null;
    }

    if (share.revokedAt) {
      return null;
    }

    if (share.expiresAt && share.expiresAt < new Date()) {
      return null;
    }

    const accessedShare = produce(share, (draft) => {
      draft.accessCount += 1;
      draft.lastAccessedAt = new Date();
    });

    this.sharesCache.set(token, accessedShare);
    await this.persistShares();

    this.telemetry.emit('config.share.accessed', {
      token,
      configId: share.configId,
      accessCount: accessedShare.accessCount,
    });

    return accessedShare;
  }

  async updatePermissions(token: string, permissions: UpdatePermissionsOptions): Promise<ShareLink> {
    await this.ensureInitialized();

    const share = this.sharesCache.get(token);
    if (!share) {
      throw new Error(`Share link ${token} not found`);
    }

    if (share.revokedAt) {
      throw new Error(`Cannot update permissions for revoked share link`);
    }

    if (share.expiresAt && share.expiresAt < new Date()) {
      throw new Error(`Cannot update permissions for expired share link`);
    }

    const updatedShare = produce(share, (draft) => {
      draft.permissions = this.mergePermissions(draft.permissions, permissions);
    });

    this.sharesCache.set(token, updatedShare);
    await this.persistShares();

    this.telemetry.emit('config.share.permissions_updated', {
      token,
      configId: share.configId,
      permissions: updatedShare.permissions,
    });

    return updatedShare;
  }

  async addCollaborator(
    token: string,
    userId: string,
    permission: SharePermissions,
    addedBy: string
  ): Promise<Collaborator> {
    await this.ensureInitialized();

    const share = this.sharesCache.get(token);
    if (!share) {
      throw new Error(`Share link ${token} not found`);
    }

    if (share.revokedAt) {
      throw new Error(`Cannot add collaborator to revoked share link`);
    }

    if (share.expiresAt && share.expiresAt < new Date()) {
      throw new Error(`Cannot add collaborator to expired share link`);
    }

    if (share.collaborators.has(userId)) {
      throw new Error(`User ${userId} is already a collaborator`);
    }

    const collaborator: Collaborator = {
      userId,
      permission,
      addedAt: new Date(),
      addedBy,
    };

    const updatedShare = produce(share, (draft) => {
      draft.collaborators.set(userId, collaborator);
    });

    this.sharesCache.set(token, updatedShare);
    await this.persistShares();

    this.telemetry.emit('config.share.collaborator_added', {
      token,
      configId: share.configId,
      userId,
      permission,
      addedBy,
    });

    return collaborator;
  }

  async removeCollaborator(token: string, userId: string): Promise<void> {
    await this.ensureInitialized();

    const share = this.sharesCache.get(token);
    if (!share) {
      throw new Error(`Share link ${token} not found`);
    }

    if (!share.collaborators.has(userId)) {
      throw new Error(`User ${userId} is not a collaborator on this share`);
    }

    const updatedShare = produce(share, (draft) => {
      draft.collaborators.delete(userId);
    });

    this.sharesCache.set(token, updatedShare);
    await this.persistShares();

    this.telemetry.emit('config.share.collaborator_removed', {
      token,
      configId: share.configId,
      userId,
    });
  }

  async getCollaborators(token: string): Promise<Collaborator[]> {
    await this.ensureInitialized();

    const share = this.sharesCache.get(token);
    if (!share) {
      throw new Error(`Share link ${token} not found`);
    }

    return Array.from(share.collaborators.values());
  }

  async getSharesByConfig(configId: string): Promise<ShareLink[]> {
    await this.ensureInitialized();

    return Array.from(this.sharesCache.values()).filter(
      (share) => share.configId === configId && !share.revokedAt
    );
  }

  async getSharesByOwner(ownerId: string): Promise<ShareLink[]> {
    await this.ensureInitialized();

    return Array.from(this.sharesCache.values()).filter(
      (share) => share.ownerId === ownerId && !share.revokedAt
    );
  }

  async cleanupExpiredShares(): Promise<number> {
    await this.ensureInitialized();

    const now = new Date();
    let cleaned = 0;

    for (const [token, share] of this.sharesCache.entries()) {
      if (share.expiresAt && share.expiresAt < now && !share.revokedAt) {
        const updatedShare = produce(share, (draft) => {
          draft.revokedAt = now;
        });
        this.sharesCache.set(token, updatedShare);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      await this.persistShares();
    }

    return cleaned;
  }

  async deleteShare(token: string): Promise<void> {
    await this.ensureInitialized();

    const share = this.sharesCache.get(token);
    if (!share) {
      throw new Error(`Share link ${token} not found`);
    }

    this.sharesCache.delete(token);
    await this.persistShares();

    this.telemetry.emit('config.share.deleted', {
      token,
      configId: share.configId,
      ownerId: share.ownerId,
    });
  }
}