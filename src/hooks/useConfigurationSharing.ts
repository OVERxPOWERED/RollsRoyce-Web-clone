import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTelemetry } from './useTelemetry';

export interface ShareLink {
  token: string;
  url: string;
  expiresAt: string | null;
  createdAt: string;
  createdBy: string;
  permissions: 'view' | 'edit';
  maxUses: number | null;
  currentUses: number;
}

export interface Collaborator {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role: 'viewer' | 'editor' | 'owner';
  joinedAt: string;
  lastActiveAt: string | null;
  isOnline: boolean;
}

export interface CreateShareLinkInput {
  configId: string;
  expiresIn?: number;
  maxUses?: number;
  permissions?: 'view' | 'edit';
}

export interface RevokeShareInput {
  token: string;
}

const API_BASE = '/api/v1';

async function fetchCreateShareLinkApi(input: CreateShareLinkInput): Promise<ShareLink> {
  const response = await fetch(`${API_BASE}/configurations/${input.configId}/shares`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      expiresIn: input.expiresIn,
      maxUses: input.maxUses,
      permissions: input.permissions ?? 'view',
    }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Failed to create share link' }));
    throw new Error(error.message || 'Failed to create share link');
  }

  return response.json();
}

async function fetchRevokeShareApi(token: string): Promise<void> {
  const response = await fetch(`${API_BASE}/shares/${token}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Failed to revoke share link' }));
    throw new Error(error.message || 'Failed to revoke share link');
  }
}

async function fetchShareLinkApi(token: string): Promise<ShareLink> {
  const response = await fetch(`${API_BASE}/shares/${token}`);

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error('Share link not found');
    }
    const error = await response.json().catch(() => ({ message: 'Failed to fetch share link' }));
    throw new Error(error.message || 'Failed to fetch share link');
  }

  return response.json();
}

async function fetchCollaboratorsApi(token: string): Promise<Collaborator[]> {
  const response = await fetch(`${API_BASE}/shares/${token}/collaborators`);

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error('Share link not found');
    }
    const error = await response.json().catch(() => ({ message: 'Failed to fetch collaborators' }));
    throw new Error(error.message || 'Failed to fetch collaborators');
  }

  return response.json();
}

export function useCreateShareLink(configId: string, options?: {
  onSuccess?: (shareLink: ShareLink) => void;
  onError?: (error: Error) => void;
}) {
  const queryClient = useQueryClient();
  const { trackEvent } = useTelemetry();

  return useMutation({
    mutationFn: (input: Omit<CreateShareLinkInput, 'configId'>) => 
      fetchCreateShareLinkApi({ ...input, configId }),
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: ['configuration', configId, 'shares'] });
      const previousShares = queryClient.getQueryData<ShareLink[]>(['configuration', configId, 'shares']);
      
      const optimisticShare: ShareLink = {
        token: `temp-${Date.now()}`,
        url: `${window.location.origin}/shared/temp-${Date.now()}`,
        expiresAt: variables.expiresIn ? new Date(Date.now() + variables.expiresIn * 1000).toISOString() : null,
        createdAt: new Date().toISOString(),
        createdBy: 'current-user',
        permissions: variables.permissions ?? 'view',
        maxUses: variables.maxUses ?? null,
        currentUses: 0,
      };

      queryClient.setQueryData<ShareLink[]>(['configuration', configId, 'shares'], (old) => 
        old ? [...old, optimisticShare] : [optimisticShare]
      );

      return { previousShares };
    },
    onSuccess: (shareLink, variables, context) => {
      queryClient.setQueryData<ShareLink[]>(['configuration', configId, 'shares'], (old) => {
        if (!old) return [shareLink];
        return old.map((s) => s.token.startsWith('temp-') ? shareLink : s);
      });
      
      queryClient.invalidateQueries({ queryKey: ['configuration', configId, 'shares'] });
      
      trackEvent('share_link_created', {
        configId,
        permissions: variables.permissions ?? 'view',
        hasExpiration: !!variables.expiresIn,
        hasMaxUses: !!variables.maxUses,
      });
      
      options?.onSuccess?.(shareLink);
    },
    onError: (error, variables, context) => {
      if (context?.previousShares) {
        queryClient.setQueryData(['configuration', configId, 'shares'], context.previousShares);
      }
      
      trackEvent('share_link_create_failed', {
        configId,
        error: error.message,
      });
      
      options?.onError?.(error);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['configuration', configId, 'shares'] });
    },
  });
}

export function useRevokeShare(options?: {
  onSuccess?: () => void;
  onError?: (error: Error) => void;
}) {
  const queryClient = useQueryClient();
  const { trackEvent } = useTelemetry();

  return useMutation({
    mutationFn: (input: RevokeShareInput) => fetchRevokeShareApi(input.token),
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: ['shares'] });
      await queryClient.cancelQueries({ queryKey: ['configuration'] });
      
      const previousShares = queryClient.getQueryData<ShareLink[]>(['shares']);
      const previousConfigShares = new Map<string, ShareLink[]>();
      
      queryClient.getQueryCache().findAll({ queryKey: ['configuration'] }).forEach((query) => {
        const key = query.queryKey;
        if (key.length >= 3 && key[1] && key[2] === 'shares') {
          previousConfigShares.set(key[1] as string, queryClient.getQueryData(key) as ShareLink[]);
        }
      });

      queryClient.setQueryData<ShareLink[]>(['shares'], (old) => 
        old?.filter((s) => s.token !== variables.token) ?? []
      );

      previousConfigShares.forEach((shares, configId) => {
        queryClient.setQueryData<ShareLink[]>(['configuration', configId, 'shares'], 
          shares?.filter((s) => s.token !== variables.token) ?? []
        );
      });

      return { previousShares, previousConfigShares };
    },
    onSuccess: (_, variables) => {
      trackEvent('share_link_revoked', {
        token: variables.token,
      });
      options?.onSuccess?.();
    },
    onError: (error, variables, context) => {
      if (context?.previousShares) {
        queryClient.setQueryData(['shares'], context.previousShares);
      }
      if (context?.previousConfigShares) {
        context.previousConfigShares.forEach((shares, configId) => {
          queryClient.setQueryData(['configuration', configId, 'shares'], shares);
        });
      }
      
      trackEvent('share_link_revoke_failed', {
        token: variables.token,
        error: error.message,
      });
      
      options?.onError?.(error);
    },
    onSettled: (_, __, variables) => {
      queryClient.invalidateQueries({ queryKey: ['shares'] });
      queryClient.invalidateQueries({ queryKey: ['configuration'] });
      queryClient.invalidateQueries({ queryKey: ['share', variables.token] });
    },
  });
}

export function useShareLink(token: string | null | undefined, options?: {
  enabled?: boolean;
  onSuccess?: (shareLink: ShareLink) => void;
  onError?: (error: Error) => void;
}) {
  const { trackEvent } = useTelemetry();

  return useQuery({
    queryKey: ['share', token],
    queryFn: () => fetchShareLinkApi(token!),
    enabled: !!token && (options?.enabled ?? true),
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    retry: (failureCount, error) => {
      if (error.message === 'Share link not found') return false;
      return failureCount < 3;
    },
    onSuccess: (shareLink) => {
      trackEvent('share_link_fetched', {
        token: shareLink.token,
        permissions: shareLink.permissions,
      });
      options?.onSuccess?.(shareLink);
    },
    onError: (error) => {
      trackEvent('share_link_fetch_failed', {
        token: token ?? 'unknown',
        error: error.message,
      });
      options?.onError?.(error);
    },
  });
}

export function useCollaborators(token: string | null | undefined, options?: {
  enabled?: boolean;
  refetchInterval?: number;
  onSuccess?: (collaborators: Collaborator[]) => void;
  onError?: (error: Error) => void;
}) {
  const { trackEvent } = useTelemetry();

  return useQuery({
    queryKey: ['share', token, 'collaborators'],
    queryFn: () => fetchCollaboratorsApi(token!),
    enabled: !!token && (options?.enabled ?? true),
    staleTime: 30 * 1000,
    gcTime: 5 * 60 * 1000,
    refetchInterval: options?.refetchInterval ?? 30 * 1000,
    retry: (failureCount, error) => {
      if (error.message === 'Share link not found') return false;
      return failureCount < 3;
    },
    onSuccess: (collaborators) => {
      trackEvent('collaborators_fetched', {
        token: token ?? 'unknown',
        count: collaborators.length,
        onlineCount: collaborators.filter((c) => c.isOnline).length,
      });
      options?.onSuccess?.(collaborators);
    },
    onError: (error) => {
      trackEvent('collaborators_fetch_failed', {
        token: token ?? 'unknown',
        error: error.message,
      });
      options?.onError?.(error);
    },
  });
}