import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ConfigurationSharePanel } from '../ConfigurationSharePanel';
import { useConfigurationSharing } from '../../hooks/useConfigurationSharing';
import { configurationSharingService } from '../../services/configurationSharingService';

expect.extend(toHaveNoViolations);

jest.mock('../../services/configurationSharingService');
jest.mock('../../hooks/useConfigurationSharing');

const mockConfigurationSharingService = configurationSharingService as jest.Mocked<typeof configurationSharingService>;
const mockUseConfigurationSharing = useConfigurationSharing as jest.MockedFunction<typeof useConfigurationSharing>;

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

describe('ConfigurationSharePanel - Accessibility', () => {
  const mockShareLinks = [
    {
      id: 'share-1',
      configurationId: 'config-1',
      permission: 'view' as const,
      expiresAt: new Date(Date.now() + 86400000).toISOString(),
      createdAt: new Date().toISOString(),
      accessCount: 0,
      shareToken: 'abc123',
      shareUrl: 'https://app.example.com/shared/abc123',
    },
    {
      id: 'share-2',
      configurationId: 'config-1',
      permission: 'edit' as const,
      expiresAt: null,
      createdAt: new Date().toISOString(),
      accessCount: 5,
      shareToken: 'def456',
      shareUrl: 'https://app.example.com/shared/def456',
    },
  ];

  const mockMutations = {
    createShareLink: {
      mutate: jest.fn(),
      mutateAsync: jest.fn(),
      isPending: false,
      isError: false,
      error: null,
    },
    revokeShare: {
      mutate: jest.fn(),
      mutateAsync: jest.fn(),
      isPending: false,
      isError: false,
      error: null,
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseConfigurationSharing.mockReturnValue({
      shareLinks: mockShareLinks,
      isLoading: false,
      error: null,
      createShareLink: mockMutations.createShareLink,
      revokeShare: mockMutations.revokeShare,
      copyShareLink: jest.fn().mockResolvedValue(undefined),
    } as any);
  });

  it('should have no accessibility violations on initial render', async () => {
    const { container } = render(<ConfigurationSharePanel configurationId="config-1" />, {
      wrapper: createWrapper(),
    });

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('should have no accessibility violations when share links exist', async () => {
    const { container } = render(<ConfigurationSharePanel configurationId="config-1" />, {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(screen.getByText('Share Links')).toBeInTheDocument();
    });

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('should have no accessibility violations when creating a share link', async () => {
    render(<ConfigurationSharePanel configurationId="config-1" />, {
      wrapper: createWrapper(),
    });

    const permissionRadios = screen.getAllByRole('radio', { name: /permission/i });
    expect(permissionRadios).toHaveLength(2);

    fireEvent.click(permissionRadios[1]);

    const expiryInput = screen.getByLabelText(/expiry/i);
    fireEvent.change(expiryInput, { target: { value: '7' } });

    const generateButton = screen.getByRole('button', { name: /generate share link/i });
    fireEvent.click(generateButton);

    await waitFor(() => {
      expect(mockMutations.createShareLink.mutate).toHaveBeenCalled();
    });

    const { container } = render(<ConfigurationSharePanel configurationId="config-1" />, {
      wrapper: createWrapper(),
    });
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('should have no accessibility violations in loading state', async () => {
    mockUseConfigurationSharing.mockReturnValue({
      shareLinks: [],
      isLoading: true,
      error: null,
      createShareLink: mockMutations.createShareLink,
      revokeShare: mockMutations.revokeShare,
      copyShareLink: jest.fn(),
    } as any);

    const { container } = render(<ConfigurationSharePanel configurationId="config-1" />, {
      wrapper: createWrapper(),
    });

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('should have no accessibility violations in error state', async () => {
    mockUseConfigurationSharing.mockReturnValue({
      shareLinks: [],
      isLoading: false,
      error: new Error('Failed to load share links'),
      createShareLink: mockMutations.createShareLink,
      revokeShare: mockMutations.revokeShare,
      copyShareLink: jest.fn(),
    } as any);

    const { container } = render(<ConfigurationSharePanel configurationId="config-1" />, {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(screen.getByText(/failed to load share links/i)).toBeInTheDocument();
    });

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});

describe('ConfigurationSharePanel - Keyboard Navigation', () => {
  const mockShareLinks = [
    {
      id: 'share-1',
      configurationId: 'config-1',
      permission: 'view' as const,
      expiresAt: new Date(Date.now() + 86400000).toISOString(),
      createdAt: new Date().toISOString(),
      accessCount: 0,
      shareToken: 'abc123',
      shareUrl: 'https://app.example.com/shared/abc123',
    },
  ];

  const mockMutations = {
    createShareLink: {
      mutate: jest.fn(),
      mutateAsync: jest.fn(),
      isPending: false,
      isError: false,
      error: null,
    },
    revokeShare: {
      mutate: jest.fn(),
      mutateAsync: jest.fn(),
      isPending: false,
      isError: false,
      error: null,
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseConfigurationSharing.mockReturnValue({
      shareLinks: mockShareLinks,
      isLoading: false,
      error: null,
      createShareLink: mockMutations.createShareLink,
      revokeShare: mockMutations.revokeShare,
      copyShareLink: jest.fn().mockResolvedValue(undefined),
    } as any);
  });

  it('should navigate through permission radios with Tab and Arrow keys', async () => {
    render(<ConfigurationSharePanel configurationId="config-1" />, {
      wrapper: createWrapper(),
    });

    const viewRadio = screen.getByRole('radio', { name: /view only/i });
    const editRadio = screen.getByRole('radio', { name: /can edit/i });

    expect(viewRadio).toHaveFocus();

    fireEvent.keyDown(viewRadio, { key: 'ArrowRight', code: 'ArrowRight' });
    expect(editRadio).toHaveFocus();

    fireEvent.keyDown(editRadio, { key: 'ArrowLeft', code: 'ArrowLeft' });
    expect(viewRadio).toHaveFocus();
  });

  it('should navigate to expiry input with Tab', async () => {
    render(<ConfigurationSharePanel configurationId="config-1" />, {
      wrapper: createWrapper(),
    });

    const viewRadio = screen.getByRole('radio', { name: /view only/i });
    const expiryInput = screen.getByLabelText(/expiry/i);

    fireEvent.keyDown(viewRadio, { key: 'Tab', code: 'Tab' });
    expect(expiryInput).toHaveFocus();
  });

  it('should navigate to generate button with Tab', async () => {
    render(<ConfigurationSharePanel configurationId="config-1" />, {
      wrapper: createWrapper(),
    });

    const expiryInput = screen.getByLabelText(/expiry/i);
    const generateButton = screen.getByRole('button', { name: /generate share link/i });

    fireEvent.keyDown(expiryInput, { key: 'Tab', code: 'Tab' });
    expect(generateButton).toHaveFocus();
  });

  it('should navigate through share list items with Tab', async () => {
    render(<ConfigurationSharePanel configurationId="config-1" />, {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(screen.getByText('Share Links')).toBeInTheDocument();
    });

    const generateButton = screen.getByRole('button', { name: /generate share link/i });
    const copyButton = screen.getByRole('button', { name: /copy link/i });
    const revokeButton = screen.getByRole('button', { name: /revoke/i });

    fireEvent.keyDown(generateButton, { key: 'Tab', code: 'Tab' });
    expect(copyButton).toHaveFocus();

    fireEvent.keyDown(copyButton, { key: 'Tab', code: 'Tab' });
    expect(revokeButton).toHaveFocus();
  });

  it('should activate generate button with Enter key', async () => {
    render(<ConfigurationSharePanel configurationId="config-1" />, {
      wrapper: createWrapper(),
    });

    const generateButton = screen.getByRole('button', { name: /generate share link/i });
    fireEvent.keyDown(generateButton, { key: 'Enter', code: 'Enter' });

    await waitFor(() => {
      expect(mockMutations.createShareLink.mutate).toHaveBeenCalled();
    });
  });

  it('should activate revoke button with Enter key', async () => {
    render(<ConfigurationSharePanel configurationId="config-1" />, {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(screen.getByText('Share Links')).toBeInTheDocument();
    });

    const revokeButton = screen.getByRole('button', { name: /revoke/i });
    fireEvent.keyDown(revokeButton, { key: 'Enter', code: 'Enter' });

    await waitFor(() => {
      expect(mockMutations.revokeShare.mutate).toHaveBeenCalledWith('share-1');
    });
  });

  it('should activate copy button with Enter key', async () => {
    const mockCopy = jest.fn().mockResolvedValue(undefined);
    mockUseConfigurationSharing.mockReturnValue({
      shareLinks: mockShareLinks,
      isLoading: false,
      error: null,
      createShareLink: mockMutations.createShareLink,
      revokeShare: mockMutations.revokeShare,
      copyShareLink: mockCopy,
    } as any);

    render(<ConfigurationSharePanel configurationId="config-1" />, {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(screen.getByText('Share Links')).toBeInTheDocument();
    });

    const copyButton = screen.getByRole('button', { name: /copy link/i });
    fireEvent.keyDown(copyButton, { key: 'Enter', code: 'Enter' });

    await waitFor(() => {
      expect(mockCopy).toHaveBeenCalledWith('https://app.example.com/shared/abc123');
    });
  });

  it('should close share created dialog with Escape key', async () => {
    mockMutations.createShareLink.mutate.mockImplementation((_, options) => {
      options?.onSuccess?.({ shareUrl: 'https://app.example.com/shared/new123' } as any);
    });

    render(<ConfigurationSharePanel configurationId="config-1" />, {
      wrapper: createWrapper(),
    });

    const generateButton = screen.getByRole('button', { name: /generate share link/i });
    fireEvent.click(generateButton);

    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: /share link created/i })).toBeInTheDocument();
    });

    fireEvent.keyDown(document.body, { key: 'Escape', code: 'Escape' });

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /share link created/i })).not.toBeInTheDocument();
    });
  });
});

describe('ConfigurationSharePanel - Screen Reader Announcements', () => {
  const mockShareLinks = [
    {
      id: 'share-1',
      configurationId: 'config-1',
      permission: 'view' as const,
      expiresAt: new Date(Date.now() + 86400000).toISOString(),
      createdAt: new Date().toISOString(),
      accessCount: 0,
      shareToken: 'abc123',
      shareUrl: 'https://app.example.com/shared/abc123',
    },
  ];

  const mockMutations = {
    createShareLink: {
      mutate: jest.fn(),
      mutateAsync: jest.fn(),
      isPending: false,
      isError: false,
      error: null,
    },
    revokeShare: {
      mutate: jest.fn(),
      mutateAsync: jest.fn(),
      isPending: false,
      isError: false,
      error: null,
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseConfigurationSharing.mockReturnValue({
      shareLinks: mockShareLinks,
      isLoading: false,
      error: null,
      createShareLink: mockMutations.createShareLink,
      revokeShare: mockMutations.revokeShare,
      copyShareLink: jest.fn().mockResolvedValue(undefined),
    } as any);
  });

  it('should announce share link copied to clipboard', async () => {
    const mockCopy = jest.fn().mockResolvedValue(undefined);
    mockUseConfigurationSharing.mockReturnValue({
      shareLinks: mockShareLinks,
      isLoading: false,
      error: null,
      createShareLink: mockMutations.createShareLink,
      revokeShare: mockMutations.revokeShare,
      copyShareLink: mockCopy,
    } as any);

    render(<ConfigurationSharePanel configurationId="config-1" />, {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(screen.getByText('Share Links')).toBeInTheDocument();
    });

    const copyButton = screen.getByRole('button', { name: /copy link/i });
    fireEvent.click(copyButton);

    await waitFor(() => {
      expect(mockCopy).toHaveBeenCalled();
    });

    const liveRegion = screen.getByRole('status', { name: /clipboard/i });
    expect(liveRegion).toHaveTextContent(/copied to clipboard/i);
  });

  it('should announce share revoked', async () => {
    mockMutations.revokeShare.mutate.mockImplementation((id, options) => {
      options?.onSuccess?.();
    });

    render(<ConfigurationSharePanel configurationId="config-1" />, {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(screen.getByText('Share Links')).toBeInTheDocument();
    });

    const revokeButton = screen.getByRole('button', { name: /revoke/i });
    fireEvent.click(revokeButton);

    await waitFor(() => {
      expect(mockMutations.revokeShare.mutate).toHaveBeenCalledWith('share-1');
    });

    const liveRegion = screen.getByRole('status', { name: /share revoked/i });
    expect(liveRegion).toHaveTextContent(/share link revoked/i);
  });

  it('should announce share link created', async () => {
    mockMutations.createShareLink.mutate.mockImplementation((_, options) => {
      options?.onSuccess?.({ shareUrl: 'https://app.example.com/shared/new123' } as any);
    });

    render(<ConfigurationSharePanel configurationId="config-1" />, {
      wrapper: createWrapper(),
    });

    const generateButton = screen.getByRole('button', { name: /generate share link/i });
    fireEvent.click(generateButton);

    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: /share link created/i })).toBeInTheDocument();
    });

    const dialog = screen.getByRole('dialog', { name: /share link created/i });
    expect(dialog).toHaveTextContent(/share link created/i);
    expect(dialog).toHaveTextContent(/https:\/\/app\.example\.com\/shared\/new123/i);
  });

  it('should announce error when copy fails', async () => {
    const mockCopy = jest.fn().mockRejectedValue(new Error('Copy failed'));
    mockUseConfigurationSharing.mockReturnValue({
      shareLinks: mockShareLinks,
      isLoading: false,
      error: null,
      createShareLink: mockMutations.createShareLink,
      revokeShare: mockMutations.revokeShare,
      copyShareLink: mockCopy,
    } as any);

    render(<ConfigurationSharePanel configurationId="config-1" />, {
      wrapper: createWrapper(),