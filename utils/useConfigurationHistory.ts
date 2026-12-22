import { useQuery, useMutation, useQueryClient, QueryKey } from '@tanstack/react-query';
import { useCallback } from 'react';
import { ConfigurationHistoryService } from '../services/configurationHistoryService';
import {
  ConfigurationVersion,
  ConfigurationSnapshot,
  ConfigurationDiff,
  CreateSnapshotRequest,
  RollbackRequest,
  CompareVersionsRequest,
} from '../types/configurationHistory';
import { useTelemetry } from './useTelemetry';

export const configurationHistoryKeys = {
  all: ['configurationHistory'] as QueryKey,
  lists: () => [...configurationHistoryKeys.all, 'list'] as QueryKey,
  list: (configId: string) => [...configurationHistoryKeys.lists(), configId] as QueryKey,
  details: () => [...configurationHistoryKeys.all, 'detail'] as QueryKey,
  detail: (configId: string, version: number) => [...configurationHistoryKeys.details(), configId, version] as QueryKey,
  diff: (configId: string, v1: number, v2: number) => [...configurationHistoryKeys.all, 'diff', configId, v1, v2] as QueryKey,
};

interface UseConfigurationHistoryOptions {
  enabled?: boolean;
  staleTime?: number;
  gcTime?: number;
}

interface UseConfigurationHistoryReturn {
  history: ConfigurationVersion[];
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
  refetch: () => void;
  createSnapshot: (request: CreateSnapshotRequest) => Promise<ConfigurationSnapshot>;
  rollback: (request: RollbackRequest) => Promise<ConfigurationVersion>;
  compare: (request: CompareVersionsRequest) => Promise<ConfigurationDiff>;
  isCreatingSnapshot: boolean;
  isRollingBack: boolean;
  isComparing: boolean;
}

export function useConfigurationHistory(
  configId: string,
  options: UseConfigurationHistoryOptions = {}
): UseConfigurationHistoryReturn {
  const { enabled = true, staleTime = 5 * 60 * 1000, gcTime = 10 * 60 * 1000 } = options;
  const queryClient = useQueryClient();
  const { trackEvent, trackError, trackTiming } = useTelemetry();

  const historyQuery = useQuery({
    queryKey: configurationHistoryKeys.list(configId),
    queryFn: async () => {
      const startTime = performance.now();
      try {
        const result = await ConfigurationHistoryService.getHistory(configId);
        trackTiming('configuration_history_fetch', performance.now() - startTime, { configId, count: result.length });
        trackEvent('configuration_history_fetched', { configId, versionCount: result.length });
        return result;
      } catch (error) {
        trackError(error as Error, { configId, operation: 'fetch_history' });
        throw error;
      }
    },
    enabled: enabled && !!configId,
    staleTime,
    gcTime,
    retry: 2,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });

  const createSnapshotMutation = useMutation({
    mutationFn: async (request: CreateSnapshotRequest) => {
      const startTime = performance.now();
      try {
        const result = await ConfigurationHistoryService.createSnapshot(configId, request);
        trackTiming('configuration_snapshot_create', performance.now() - startTime, { configId });
        trackEvent('configuration_snapshot_created', { configId, version: result.version, reason: request.reason });
        return result;
      } catch (error) {
        trackError(error as Error, { configId, operation: 'create_snapshot', reason: request.reason });
        throw error;
      }
    },
    onSuccess: (newSnapshot) => {
      queryClient.setQueryData<ConfigurationVersion[]>(
        configurationHistoryKeys.list(configId),
        (old) => old ? [newSnapshot, ...old] : [newSnapshot]
      );
      queryClient.invalidateQueries({ queryKey: configurationHistoryKeys.list(configId) });
    },
    onError: (error) => {
      trackError(error as Error, { configId, operation: 'create_snapshot_mutation' });
    },
  });

  const rollbackMutation = useMutation({
    mutationFn: async (request: RollbackRequest) => {
      const startTime = performance.now();
      try {
        const result = await ConfigurationHistoryService.rollback(configId, request);
        trackTiming('configuration_rollback', performance.now() - startTime, { configId, targetVersion: request.targetVersion });
        trackEvent('configuration_rolled_back', { configId, targetVersion: request.targetVersion, reason: request.reason });
        return result;
      } catch (error) {
        trackError(error as Error, { configId, operation: 'rollback', targetVersion: request.targetVersion });
        throw error;
      }
    },
    onSuccess: (rolledBackVersion) => {
      queryClient.setQueryData<ConfigurationVersion[]>(
        configurationHistoryKeys.list(configId),
        (old) => old ? [rolledBackVersion, ...old] : [rolledBackVersion]
      );
      queryClient.invalidateQueries({ queryKey: configurationHistoryKeys.list(configId) });
    },
    onError: (error) => {
      trackError(error as Error, { configId, operation: 'rollback_mutation' });
    },
  });

  const compareMutation = useMutation({
    mutationFn: async (request: CompareVersionsRequest) => {
      const startTime = performance.now();
      try {
        const result = await ConfigurationHistoryService.compareVersions(configId, request);
        trackTiming('configuration_compare', performance.now() - startTime, { configId, v1: request.version1, v2: request.version2 });
        trackEvent('configuration_compared', { configId, version1: request.version1, version2: request.version2 });
        return result;
      } catch (error) {
        trackError(error as Error, { configId, operation: 'compare', version1: request.version1, version2: request.version2 });
        throw error;
      }
    },
    onError: (error) => {
      trackError(error as Error, { configId, operation: 'compare_mutation' });
    },
  });

  const createSnapshot = useCallback(
    async (request: CreateSnapshotRequest): Promise<ConfigurationSnapshot> => {
      return createSnapshotMutation.mutateAsync(request);
    },
    [createSnapshotMutation]
  );

  const rollback = useCallback(
    async (request: RollbackRequest): Promise<ConfigurationVersion> => {
      return rollbackMutation.mutateAsync(request);
    },
    [rollbackMutation]
  );

  const compare = useCallback(
    async (request: CompareVersionsRequest): Promise<ConfigurationDiff> => {
      return compareMutation.mutateAsync(request);
    },
    [compareMutation]
  );

  return {
    history: historyQuery.data ?? [],
    isLoading: historyQuery.isLoading,
    isError: historyQuery.isError,
    error: historyQuery.error,
    refetch: historyQuery.refetch,
    createSnapshot,
    rollback,
    compare,
    isCreatingSnapshot: createSnapshotMutation.isPending,
    isRollingBack: rollbackMutation.isPending,
    isComparing: compareMutation.isPending,
  };
}

export function useConfigurationVersion(configId: string, version: number, enabled = true) {
  const { trackEvent, trackError, trackTiming } = useTelemetry();

  return useQuery({
    queryKey: configurationHistoryKeys.detail(configId, version),
    queryFn: async () => {
      const startTime = performance.now();
      try {
        const result = await ConfigurationHistoryService.getVersion(configId, version);
        trackTiming('configuration_version_fetch', performance.now() - startTime, { configId, version });
        trackEvent('configuration_version_fetched', { configId, version });
        return result;
      } catch (error) {
        trackError(error as Error, { configId, version, operation: 'fetch_version' });
        throw error;
      }
    },
    enabled: enabled && !!configId && version > 0,
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
}

export function useConfigurationDiff(configId: string, version1: number, version2: number, enabled = true) {
  const { trackEvent, trackError, trackTiming } = useTelemetry();

  return useQuery({
    queryKey: configurationHistoryKeys.diff(configId, version1, version2),
    queryFn: async () => {
      const startTime = performance.now();
      try {
        const result = await ConfigurationHistoryService.compareVersions(configId, { version1, version2 });
        trackTiming('configuration_diff_fetch', performance.now() - startTime, { configId, version1, version2 });
        trackEvent('configuration_diff_fetched', { configId, version1, version2, changeCount: result.changes.length });
        return result;
      } catch (error) {
        trackError(error as Error, { configId, version1, version2, operation: 'fetch_diff' });
        throw error;
      }
    },
    enabled: enabled && !!configId && version1 > 0 && version2 > 0 && version1 !== version2,
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
  });
}

export function useInvalidateConfigurationHistory(configId: string) {
  const queryClient = useQueryClient();

  return useCallback(() => {
    queryClient.invalidateQueries({ queryKey: configurationHistoryKeys.list(configId) });
  }, [queryClient, configId]);
}

export function usePrefetchConfigurationHistory(configId: string) {
  const queryClient = useQueryClient();

  return useCallback(() => {
    queryClient.prefetchQuery({
      queryKey: configurationHistoryKeys.list(configId),
      queryFn: () => ConfigurationHistoryService.getHistory(configId),
      staleTime: 5 * 60 * 1000,
    });
  }, [queryClient, configId]);
}