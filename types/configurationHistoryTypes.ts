import { z } from 'zod';
import { Configuration } from '../services/vehicleConfigurationService';

const positiveInt = z.number().int().positive();
const nonEmptyString = z.string().min(1);
const reasonString = nonEmptyString.max(500);

const ConfigurationVersionSchema = z.object({
  version: positiveInt,
  configurationId: z.string().uuid(),
  snapshot: z.custom<Configuration>(),
  changedFields: z.array(z.string()),
  changedBy: nonEmptyString,
  changedAt: z.date(),
  changeReason: reasonString,
});

export type ConfigurationVersion = z.infer<typeof ConfigurationVersionSchema>;

export type ConfigurationHistory = ConfigurationVersion[];

const RollbackRequestSchema = z.object({
  targetVersion: positiveInt,
  reason: reasonString,
});

export type RollbackRequest = z.infer<typeof RollbackRequestSchema>;

const RollbackResultSchema = z.object({
  success: z.boolean(),
  newVersion: positiveInt.optional(),
  restoredConfig: z.custom<Configuration>().optional(),
  error: z.string().optional(),
});

export type RollbackResult = z.infer<typeof RollbackResultSchema>;