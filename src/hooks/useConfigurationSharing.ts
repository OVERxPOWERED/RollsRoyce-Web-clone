import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTelemetry } from './useTelemetry';
import { ConfigurationSharingTelemetryService } from '../services/ConfigurationSharingTelemetryService';
import type {
  ShareCreatedEvent,
  ShareRevokedEvent,
  ShareViewedEvent,
  LinkCopiedEvent,
  CollaboratorAddedEvent,
  CollaboratorRemovedEvent,
  CollaboratorPermissionsUpdatedEvent,
  ShareErrorEvent,
} from '../telemetry/events/configurationSharingEvents';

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

export interface AddCollaboratorInput {
  token: string;
  email: string;
  role: 'viewer' | 'editor';
}

export interface UpdateCollaboratorInput {
  token: string;
  collaboratorId: string;
  role: 'viewer' | 'editor';
}

export interface RemoveCollaboratorInput {
  token: string;
  collaboratorId: string;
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

async function fetchAddCollaboratorApi(input: AddCollaboratorInput): Promise<Collaborator> {
  const response = await fetch(`${API_BASE}/shares/${input.token}/collaborators`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: input.email,
      role: input.role,
    }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Failed to add collaborator' }));
    throw new Error(error.message || 'Failed to add collaborator');
  }

  return response.json();
}

async function fetchUpdateCollaboratorApi(input: UpdateCollaboratorInput): Promise<Collaborator> {
  const response = await fetch(`${API_BASE}/shares/${input.token}/collaborators/${input.collaboratorId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      role: input.role,
    }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Failed to update collaborator' }));
    throw new Error(error.message || 'Failed to update collaborator');
  }

  return response.json();
}

async function fetchRemoveCollaboratorApi(input: RemoveCollaboratorInput): Promise<void> {
  const response = await fetch(`${API_BASE}/shares/${input.token}/collaborators/${input.collaboratorId}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Failed to remove collaborator' }));
    throw new Error(error.message || 'Failed to remove collaborator');
  }
}

export function useCreateShareLink(configId: string, options?: {
  onSuccess?: (shareLink: ShareLink) => void;
  onError?: (error: Error) => void;
}) {
  const queryClient = useQueryClient();
  const { trackEvent } = useTelemetry();
  const telemetryService = ConfigurationSharingTelemetryService.getInstance();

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
      const event: ShareCreatedEvent = {
        type: 'SHARE_CREATED',
        timestamp: Date.now(),
        shareId: shareLink.token,
        configurationId: configId,
        permissions: shareLink.permissions,
        expiresIn: variables.expiresIn ?? null,
        maxUses: variables.maxUses ?? null,
        createdBy: shareLink.createdBy,
      };
      telemetryService.recordEvent(event);
      trackEvent('share_created', {
        shareId: shareLink.token,
        configurationId: configId,
        permissions: shareLink.permissions,
      });
      options?.onSuccess?.(shareLink);
    },
    onError: (error, variables, context) => {
      const event: ShareErrorEvent = {
        type: 'SHARE_ERROR',
        timestamp: Date.now(),
        shareId: `temp-${Date.now()}`,
        configurationId: configId,
        operation: 'create',
        errorCode: 'CREATE_SHARE_FAILED',
        errorMessage: error.message,
        samplingRate: 1.0,
      };
      telemetryService.recordEvent(event);
      trackEvent('share_error', {
        operation: 'create',
        configurationId: configId,
        error: error.message,
      });
      if (context?.previousShares) {
        queryClient.setQueryData(['configuration', configId, 'shares'], context.previousShares);
      }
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
  const telemetryService = ConfigurationSharingTelemetryService.getInstance();

  return useMutation({
    mutationFn: (input: RevokeShareInput) => fetchRevokeShareApi(input.token),
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: ['share', variables.token] });
      const previousShare = queryClient.getQueryData<ShareLink>(['share', variables.token]);
      queryClient.removeQueries({ queryKey: ['share', variables.token] });
      queryClient.removeQueries({ queryKey: ['share', variables.token, 'collaborators'] });
      return { previousShare, token: variables.token };
    },
    onSuccess: (_data, variables, context) => {
      const event: ShareRevokedEvent = {
        type: 'SHARE_REVOKED',
        timestamp: Date.now(),
        shareId: variables.token,
        configurationId: context?.previousShare?.createdBy ? 'unknown' : 'unknown',
        revokedBy: 'current-user',
      };
      telemetryService.recordEvent(event);
      trackEvent('share_revoked', {
        shareId: variables.token,
      });
      options?.onSuccess?.();
    },
    onError: (error, variables, context) => {
      const event: ShareErrorEvent = {
        type: 'SHARE_ERROR',
        timestamp: Date.now(),
        shareId: variables.token,
        configurationId: 'unknown',
        operation: 'revoke',
        errorCode: 'REVOKE_SHARE_FAILED',
        errorMessage: error.message,
        samplingRate: 1.0,
      };
      telemetryService.recordEvent(event);
      trackEvent('share_error', {
        operation: 'revoke',
        shareId: variables.token,
        error: error.message,
      });
      if (context?.previousShare) {
        queryClient.setQueryData(['share', variables.token], context.previousShare);
      }
      options?.onError?.(error);
    },
    onSettled: (_data, _error, variables) => {
      queryClient.invalidateQueries({ queryKey: ['configuration', 'shares'] });
    },
  });
}

export function useShareLink(token: string, options?: {
  enabled?: boolean;
  onSuccess?: (shareLink: ShareLink) => void;
  onError?: (error: Error) => void;
}) {
  const { trackEvent } = useTelemetry();
  const telemetryService = ConfigurationSharingTelemetryService.getInstance();

  const query = useQuery({
    queryKey: ['share', token],
    queryFn: () => fetchShareLinkApi(token),
    enabled: options?.enabled ?? !!token,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });

  if (query.isSuccess && query.data) {
    const event: ShareViewedEvent = {
      type: 'SHARE_VIEWED',
      timestamp: Date.now(),
      shareId: token,
      configurationId: query.data.createdBy,
      viewerId: 'current-user',
    };
    telemetryService.recordEvent(event);
    trackEvent('share_viewed', {
      shareId: token,
    });
  }

  if (query.isError) {
    const event: ShareErrorEvent = {
      type: 'SHARE_ERROR',
      timestamp: Date.now(),
      shareId: token,
      configurationId: 'unknown',
      operation: 'view',
      errorCode: 'FETCH_SHARE_FAILED',
      errorMessage: query.error?.message || 'Unknown error',
      samplingRate: 1.0,
    };
    telemetryService.recordEvent(event);
    trackEvent('share_error', {
      operation: 'view',
      shareId: token,
      error: query.error?.message,
    });
  }

  return query;
}

export function useCollaborators(token: string, options?: {
  enabled?: boolean;
}) {
  const queryClient = useQueryClient();
  const { trackEvent } = useTelemetry();
  const telemetryService = ConfigurationSharingTelemetryService.getInstance();

  const query = useQuery({
    queryKey: ['share', token, 'collaborators'],
    queryFn: () => fetchCollaboratorsApi(token),
    enabled: options?.enabled ?? !!token,
    staleTime: 2 * 60 * 1000,
    gcTime: 5 * 60 * 1000,
  });

  const addCollaborator = useMutation({
    mutationFn: (input: AddCollaboratorInput) => fetchAddCollaboratorApi(input),
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: ['share', token, 'collaborators'] });
      const previousCollaborators = queryClient.getQueryData<Collaborator[]>(['share', token, 'collaborators']);
      
      const optimisticCollaborator: Collaborator = {
        id: `temp-${Date.now()}`,
        name: variables.email.split('@')[0],
        email: variables.email,
        role: variables.role,
        joinedAt: new Date().toISOString(),
        lastActiveAt: null,
        isOnline: false,
      };

      queryClient.setQueryData<Collaborator[]>(['share', token, 'collaborators'], (old) => 
        old ? [...old, optimisticCollaborator] : [optimisticCollaborator]
      );

      return { previousCollaborators };
    },
    onSuccess: (collaborator, variables) => {
      const event: CollaboratorAddedEvent = {
        type: 'COLLABORATOR_ADDED',
        timestamp: Date.now(),
        shareId: token,
        collaboratorId: collaborator.id,
        collaboratorEmail: variables.email,
        role: variables.role,
        addedBy: 'current-user',
      };
      telemetryService.recordEvent(event);
      trackEvent('collaborator_added', {
        shareId: token,
        collaboratorId: collaborator.id,
        role: variables.role,
      });
    },
    onError: (error, variables, context) => {
      const event: ShareErrorEvent = {
        type: 'SHARE_ERROR',
        timestamp: Date.now(),
        shareId: token,
        configurationId: 'unknown',
        operation: 'add_collaborator',
        errorCode: 'ADD_COLLABORATOR_FAILED',
        errorMessage: error.message,
        samplingRate: 1.0,
      };
      telemetryService.recordEvent(event);
      trackEvent('share_error', {
        operation: 'add_collaborator',
        shareId: token,
        error: error.message,
      });
      if (context?.previousCollaborators) {
        queryClient.setQueryData(['share', token, 'collaborators'], context.previousCollaborators);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['share', token, 'collaborators'] });
    },
  });

  const updateCollaborator = useMutation({
    mutationFn: (input: UpdateCollaboratorInput) => fetchUpdateCollaboratorApi(input),
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: ['share', token, 'collaborators'] });
      const previousCollaborators = queryClient.getQueryData<Collaborator[]>(['share', token, 'collaborators']);
      
      queryClient.setQueryData<Collaborator[]>(['share', token, 'collaborators'], (old) =>
        old?.map((c) => (c.id === variables.collaboratorId ? { ...c, role: variables.role } : c)) ?? []
      );

      return { previousCollaborators };
    },
    onSuccess: (collaborator, variables) => {
      const event: CollaboratorPermissionsUpdatedEvent = {
        type: 'COLLABORATOR_PERMISSIONS_UPDATED',
        timestamp: Date.now(),
        shareId: token,
        collaboratorId: variables.collaboratorId,
        previousRole: collaborator.role === 'editor' ? 'viewer' : 'editor',
        newRole: variables.role,
        updatedBy: 'current-user',
      };
      telemetryService.recordEvent(event);
      trackEvent('collaborator_permissions_updated', {
        shareId: token,
        collaboratorId: variables.collaboratorId,
        newRole: variables.role,
      });
    },
    onError: (error,