import { z } from 'zod';
import type { Configuration } from '../types';

export enum SharePermission {
  VIEW = 'VIEW',
  COMMENT = 'COMMENT',
  EDIT = 'EDIT',
}

export const sharePermissionSchema = z.nativeEnum(SharePermission);

export const collaboratorSchema = z.object({
  userId: z.string().uuid(),
  email: z.string().email(),
  name: z.string().min(1).max(255),
  avatarUrl: z.string().url().optional(),
  permission: sharePermissionSchema,
  addedAt: z.date(),
  addedBy: z.string().uuid(),
  lastAccessedAt: z.date().optional(),
});

export type Collaborator = z.infer<typeof collaboratorSchema>;

export const shareLinkSchema = z.object({
  id: z.string().uuid(),
  configurationId: z.string().uuid(),
  token: z.string().min(32).max(64),
  name: z.string().min(1).max(255).optional(),
  permission: sharePermissionSchema,
  expiry: z.date().nullable(),
  accessCount: z.number().int().nonnegative().default(0),
  maxAccess: z.number().int().positive().nullable(),
  passwordHash: z.string().optional(),
  createdAt: z.date(),
  createdBy: z.string().uuid(),
  lastAccessedAt: z.date().nullable(),
  isActive: z.boolean().default(true),
  allowedDomains: z.array(z.string()).default([]),
  allowedIps: z.array(z.string().ip()).default([]),
});

export type ShareLink = z.infer<typeof shareLinkSchema>;

export const configurationShareSchema = z.object({
  id: z.string().uuid(),
  configurationId: z.string().uuid(),
  configurationVersion: z.number().int().positive(),
  name: z.string().min(1).max(255),
  description: z.string().max(2000).optional(),
  ownerId: z.string().uuid(),
  collaborators: z.array(collaboratorSchema).default([]),
  shareLinks: z.array(shareLinkSchema).default([]),
  isPublic: z.boolean().default(false),
  publicPermission: sharePermissionSchema.nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
  sharedAt: z.date().nullable(),
  revokedAt: z.date().nullable(),
});

export type ConfigurationShare = z.infer<typeof configurationShareSchema>;

export const createShareLinkInputSchema = z.object({
  configurationId: z.string().uuid(),
  name: z.string().min(1).max(255).optional(),
  permission: sharePermissionSchema.default(SharePermission.VIEW),
  expiry: z.date().nullable().optional(),
  maxAccess: z.number().int().positive().nullable().optional(),
  password: z.string().min(8).max(128).optional(),
  allowedDomains: z.array(z.string()).default([]),
  allowedIps: z.array(z.string().ip()).default([]),
});

export type CreateShareLinkInput = z.infer<typeof createShareLinkInputSchema>;

export const updateShareLinkInputSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  permission: sharePermissionSchema.optional(),
  expiry: z.date().nullable().optional(),
  maxAccess: z.number().int().positive().nullable().optional(),
  password: z.string().min(8).max(128).optional(),
  allowedDomains: z.array(z.string()).optional(),
  allowedIps: z.array(z.string().ip()).optional(),
  isActive: z.boolean().optional(),
});

export type UpdateShareLinkInput = z.infer<typeof updateShareLinkInputSchema>;

export const addCollaboratorInputSchema = z.object({
  configurationId: z.string().uuid(),
  email: z.string().email(),
  permission: sharePermissionSchema.default(SharePermission.VIEW),
});

export type AddCollaboratorInput = z.infer<typeof addCollaboratorInputSchema>;

export const updateCollaboratorPermissionInputSchema = z.object({
  configurationId: z.string().uuid(),
  userId: z.string().uuid(),
  permission: sharePermissionSchema,
});

export type UpdateCollaboratorPermissionInput = z.infer<typeof updateCollaboratorPermissionInputSchema>;

export const removeCollaboratorInputSchema = z.object({
  configurationId: z.string().uuid(),
  userId: z.string().uuid(),
});

export type RemoveCollaboratorInput = z.infer<typeof removeCollaboratorInputSchema>;

export const shareConfigurationInputSchema = z.object({
  configurationId: z.string().uuid(),
  name: z.string().min(1).max(255),
  description: z.string().max(2000).optional(),
  isPublic: z.boolean().default(false),
  publicPermission: sharePermissionSchema.nullable().optional(),
  collaboratorEmails: z.array(z.string().email()).default([]),
  defaultCollaboratorPermission: sharePermissionSchema.default(SharePermission.VIEW),
});

export type ShareConfigurationInput = z.infer<typeof shareConfigurationInputSchema>;

export const accessShareLinkInputSchema = z.object({
  token: z.string().min(32).max(64),
  password: z.string().optional(),
});

export type AccessShareLinkInput = z.infer<typeof accessShareLinkInputSchema>;

export const shareAccessResultSchema = z.object({
  configuration: z.custom<Configuration>(),
  permission: sharePermissionSchema,
  shareLink: shareLinkSchema.optional(),
  collaborator: collaboratorSchema.optional(),
  isOwner: z.boolean(),
});

export type ShareAccessResult = z.infer<typeof shareAccessResultSchema>;

export const shareAnalyticsSchema = z.object({
  configurationId: z.string().uuid(),
  totalViews: z.number().int().nonnegative(),
  totalEdits: z.number().int().nonnegative(),
  totalComments: z.number().int().nonnegative(),
  uniqueVisitors: z.number().int().nonnegative(),
  shareLinkStats: z.array(
    z.object({
      shareLinkId: z.string().uuid(),
      name: z.string().optional(),
      accessCount: z.number().int().nonnegative(),
      uniqueVisitors: z.number().int().nonnegative(),
      lastAccessedAt: z.date().nullable(),
    })
  ),
  collaboratorStats: z.array(
    z.object({
      userId: z.string().uuid(),
      name: z.string(),
      permission: sharePermissionSchema,
      lastAccessedAt: z.date().nullable(),
      accessCount: z.number().int().nonnegative(),
    })
  ),
  periodStart: z.date(),
  periodEnd: z.date(),
});

export type ShareAnalytics = z.infer<typeof shareAnalyticsSchema>;