import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { FixedSizeList as List } from 'react-window';
import { Button, Select, Dialog, Input, Label, RadioGroup, Radio, Checkbox, Toast, Tooltip } from '@/components/ui';
import { useConfigurationSharing } from '@/hooks/useConfigurationSharing';
import { useTelemetry } from '@/hooks/useTelemetry';
import { formatDistanceToNow, addDays, isPast } from 'date-fns';
import { CopyIcon, LinkIcon, UserIcon, ClockIcon, TrashIcon, EyeIcon, EditIcon, CommentIcon } from '@/components/icons';

interface ConfigurationSharePanelProps {
  configId: string;
  onClose: () => void;
}

type PermissionLevel = 'VIEW' | 'COMMENT' | 'EDIT';

interface ShareLink {
  id: string;
  token: string;
  permission: PermissionLevel;
  expiresAt: Date | null;
  accessCount: number;
  createdAt: Date;
  createdBy: string;
}

interface Collaborator {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  permission: PermissionLevel;
  addedAt: Date;
}

const PERMISSION_OPTIONS: { value: PermissionLevel; label: string; description: string; icon: React.ReactNode }[] = [
  { value: 'VIEW', label: 'View only', description: 'Can view configuration but cannot make changes', icon: <EyeIcon size={16} /> },
  { value: 'COMMENT', label: 'Comment', description: 'Can view and add comments', icon: <CommentIcon size={16} /> },
  { value: 'EDIT', label: 'Edit', description: 'Can view, comment, and modify configuration', icon: <EditIcon size={16} /> },
];

const EXPIRY_OPTIONS = [
  { value: '1d', label: '1 day', days: 1 },
  { value: '7d', label: '7 days', days: 7 },
  { value: '30d', label: '30 days', days: 30 },
  { value: '90d', label: '90 days', days: 90 },
  { value: 'never', label: 'Never expires', days: null },
];

function ShareLinkGenerator({ configId, onShareCreated }: { configId: string; onShareCreated: () => void }) {
  const [permission, setPermission] = useState<PermissionLevel>('VIEW');
  const [expiry, setExpiry] = useState<string>('7d');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { createShareLink } = useConfigurationSharing();
  const { track } = useTelemetry();
  const liveRegionRef = useRef<HTMLDivElement>(null);

  const announce = useCallback((message: string) => {
    if (liveRegionRef.current) {
      liveRegionRef.current.textContent = message;
    }
  }, []);

  const handleGenerate = async () => {
    setError(null);
    setIsGenerating(true);

    try {
      const expiryDays = EXPIRY_OPTIONS.find(opt => opt.value === expiry)?.days ?? 7;
      const expiresAt = expiryDays ? addDays(new Date(), expiryDays) : null;

      const shareLink = await createShareLink(configId, {
        permission,
        expiresAt,
      });

      track('share_created', {
        configId,
        permission,
        expiresAt: expiresAt?.toISOString() ?? null,
        shareId: shareLink.id,
      });

      announce(`Share link created with ${permission.toLowerCase()} permission`);
      onShareCreated();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create share link';
      setError(message);
      announce(`Error: ${message}`);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <section aria-labelledby="share-link-generator-heading" className="space-y-6 p-6 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
      <div aria-live="polite" aria-atomic="true" ref={liveRegionRef} className="sr-only" />
      
      <h2 id="share-link-generator-heading" className="text-lg font-semibold text-gray-900 dark:text-white">
        Generate Share Link
      </h2>

      <div className="space-y-4">
        <fieldset>
          <legend className="text-sm font-medium text-gray-900 dark:text-white mb-3">
            Permission Level
          </legend>
          <RadioGroup
            value={permission}
            onChange={setPermission}
            className="space-y-3"
            aria-describedby="permission-help"
          >
            {PERMISSION_OPTIONS.map(({ value, label, description, icon }) => (
              <label key={value} className="flex items-center gap-3 p-3 border rounded-lg cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                <Radio value={value} />
                <span className="flex items-center gap-2">{icon}</span>
                <div className="flex flex-col">
                  <span className="font-medium text-gray-900 dark:text-white">{label}</span>
                  <span className="text-sm text-gray-500 dark:text-gray-400">{description}</span>
                </div>
              </label>
            ))}
          </RadioGroup>
          <p id="permission-help" className="text-sm text-gray-500 dark:text-gray-400">
            Choose what recipients can do with the shared configuration.
          </p>
        </fieldset>

        <div>
          <Label htmlFor="expiry-select" className="block text-sm font-medium text-gray-900 dark:text-white mb-2">
            Link Expiry
          </Label>
          <Select
            id="expiry-select"
            value={expiry}
            onChange={setExpiry}
            options={EXPIRY_OPTIONS.map(opt => ({ value: opt.value, label: opt.label }))}
            className="w-full max-w-xs"
            aria-describedby="expiry-help"
          />
          <p id="expiry-help" className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            After expiry, the link will no longer grant access.
          </p>
        </div>

        {error && (
          <div role="alert" className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-700 dark:text-red-300 text-sm">
            {error}
          </div>
        )}

        <Button
          onClick={handleGenerate}
          disabled={isGenerating}
          className="w-full max-w-xs"
          aria-busy={isGenerating}
        >
          {isGenerating ? (
            <>
              <svg className="animate-spin -ml-1 mr-2 h-4 w-4" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              Generating...
            </>
          ) : (
            <>
              <LinkIcon size={16} className="mr-2" />
              Generate Share Link
            </>
          )}
        </Button>
      </div>
    </section>
  );
}

interface ShareLinkRowProps {
  index: number;
  style: React.CSSProperties;
  data: { shares: ShareLink[]; onRevoke: (id: string) => void; onCopy: (token: string) => void };
}

function ShareLinkRow({ index, style, data }: ShareLinkRowProps) {
  const { shares, onRevoke, onCopy } = data;
  const share = shares[index];
  const isExpired = share.expiresAt && isPast(share.expiresAt);
  const [copied, setCopied] = useState(false);
  const { track } = useTelemetry();

  const handleCopy = () => {
    onCopy(share.token);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRevoke = () => {
    if (window.confirm('Are you sure you want to revoke this share link? This action cannot be undone.')) {
      onRevoke(share.id);
      track('share_revoked', { shareId: share.id, configId: share.id });
    }
  };

  const maskedToken = `${share.token.slice(0, 8)}••••${share.token.slice(-4)}`;

  return (
    <div style={style} className="flex items-center gap-4 p-4 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 last:border-b-0">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-3 flex-wrap">
          <code className="font-mono text-sm text-gray-900 dark:text-white bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded">
            {maskedToken}
          </code>
          <Tooltip content="Copy full token to clipboard">
            <Button variant="ghost" size="sm" onClick={handleCopy} aria-label={copied ? 'Copied' : 'Copy token'}>
              {copied ? <span className="text-green-600">Copied!</span> : <CopyIcon size={16} />}
            </Button>
          </Tooltip>
        </div>
        <div className="flex items-center gap-4 mt-2 text-sm text-gray-500 dark:text-gray-400 flex-wrap">
          <span className="flex items-center gap-1 px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded-full text-xs font-medium">
            {PERMISSION_OPTIONS.find(p => p.value === share.permission)?.icon}
            {share.permission}
          </span>
          <span className="flex items-center gap-1">
            <ClockIcon size={14} />
            {share.expiresAt 
              ? (isExpired ? 'Expired' : `Expires in ${formatDistanceToNow(share.expiresAt, { addSuffix: true })}`)
              : 'Never expires'}
          </span>
          <span className="flex items-center gap-1">
            <UserIcon size={14} />
            {share.accessCount} access{share.accessCount !== 1 ? 'es' : ''}
          </span>
          <span className="flex items-center gap-1">
            Created {formatDistanceToNow(share.createdAt, { addSuffix: true })}
          </span>
        </div>
      </div>
      <Button
        variant="ghost"
        size="sm"
        onClick={handleRevoke}
        disabled={isExpired}
        aria-label={`Revoke share link ${maskedToken}`}
        className="text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
      >
        <TrashIcon size={16} />
      </Button>
    </div>
  );
}

function ActiveSharesList({ shares, onRevoke, onCopy }: { shares: ShareLink[]; onRevoke: (id: string) => void; onCopy: (token: string) => void }) {
  const Item = useMemo(() => React.memo(ShareLinkRow), []);

  if (shares.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500 dark:text-gray-400">
        <LinkIcon size={48} className="mx-auto mb-4 opacity-50" />
        <p>No active share links</p>
        <p className="text-sm mt-1">Generate a share link to get started</p>
      </div>
    );
  }

  return (
    <div className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden" role="list" aria-label="Active share links">
      <div className="px-4 py-3 bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 font-medium text-gray-900 dark:text-white">
        Active Share Links ({shares.length})
      </div>
      <List
        height={Math.min(shares.length * 100, 400)}
        itemCount={shares.length}
        itemSize={100}
        width="100%"
        itemData={{ shares, onRevoke, onCopy }}
      >
        {Item}
      </List>
    </div>
  );
}

function CollaboratorList({ 
  collaborators, 
  onAdd, 
  onRemove, 
  onPermissionChange 
}: { 
  collaborators: Collaborator[];
  onAdd: (email: string, permission: PermissionLevel) => void;
  onRemove: (userId: string) => void;
  onPermissionChange: (userId: string, permission: PermissionLevel) => void;
}) {
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [newCollaboratorEmail, setNewCollaboratorEmail] = useState('');
  const [newCollaboratorPermission, setNewCollaboratorPermission] = useState<PermissionLevel>('VIEW');
  const [addError, setAddError] = useState<string | null>(null);
  const { track } = useTelemetry();
  const emailInputRef = useRef<HTMLInputElement>(null);

  const handleAddSubmit = () => {
    if (!newCollaboratorEmail.trim()) {
      setAddError('Email is required');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newCollaboratorEmail)) {
      setAddError('Please enter a valid email address');
      return;
    }
    onAdd(newCollaboratorEmail.trim(), newCollaboratorPermission);
    track('collaborator_added', { email: newCollaboratorEmail, permission: newCollaboratorPermission });
    setNewCollaboratorEmail('');
    setAddError(null);
    setShowAddDialog(false);
  };

  const handleRemove = (userId: string, userName: string) => {
    if (window.confirm(`Remove ${userName} as a collaborator?`)) {
      onRemove(userId);
    }
  };

  useEffect(() => {
    if (showAddDialog) {
      setTimeout(() => emailInputRef.current?.focus(), 0);
    }
  }, [showAddDialog]);

  return (
    <section aria-labelledby="collaborators-heading" className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 id="collaborators-heading" className="text-lg font-semibold text-gray-900 dark:text-white">
          Collaborators ({collaborators.length})
        </h2>
        <Button onClick={() => setShowAddDialog(true)} className="gap-2">
          <UserIcon size={16} />
          Add Collaborator
        </Button>
      </div>

      {collaborators.length === 0 ? (
        <div className="text-center py-8 text-gray-500 dark:text-gray-400 border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-lg">
          <UserIcon size={32} className="mx-auto mb-2 opacity-50" />
          <p>No collaborators yet</p>
          <p className="text-sm mt-1">Add team members to collaborate on this configuration</p>
        </div>
      ) : (
        <div className="space-y-2" role="list" aria-label="Collaborators">
          {collaborators.map((collab) => (
            <div key={collab.id} className="flex items-center gap-4 p-4 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg" role="listitem">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-gray-900 dark:text-white truncate">{collab.userName}</span>
                  <span className="text-sm text-gray