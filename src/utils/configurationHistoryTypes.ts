import { z } from 'zod';
import { Configuration } from '../services/vehicleConfigurationService';

export const ConfigurationVersionSchema = z.object({
  version: z.number().int().positive(),
  configurationId: z.string().uuid(),
  snapshot: z.custom<Configuration>(),
  changedFields: z.array(z.string()),
  changedBy: z.string().min(1),
  changedAt: z.date(),
  changeReason: z.string().min(1).max(500),
});

export type ConfigurationVersion = z.infer<typeof ConfigurationVersionSchema>;

export type ConfigurationHistory = ConfigurationVersion[];

export const RollbackRequestSchema = z.object({
  targetVersion: z.number().int().positive(),
  reason: z.string().min(1).max(500),
});

export type RollbackRequest = z.infer<typeof RollbackRequestSchema>;

export const RollbackResultSchema = z.object({
  success: z.boolean(),
  newVersion: z.number().int().positive().optional(),
  restoredConfig: z.custom<Configuration>().optional(),
  error: z.string().optional(),
});

export type RollbackResult = z.infer<typeof RollbackResultSchema>;