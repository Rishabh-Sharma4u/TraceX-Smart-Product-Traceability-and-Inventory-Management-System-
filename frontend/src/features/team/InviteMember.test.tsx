import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { TeamPage } from './TeamPage';
import { ToastProvider } from '../../components/ui';
import * as AuthCtx from '../../auth/AuthContext';
import { ThemeProvider } from '../../hooks/useTheme';
import * as Endpoints from '../../api/endpoints';
import { ApiError } from '../../api/client';
import type { AccessRequestSummaryDto, UserSummaryDto } from '../../api/types';

const ADMIN: UserSummaryDto = { id: 'u-admin', username: 'admin', name: 'Staff Admin', email: 'admin@tracex.demo', role: 'admin', superAdmin: false, active: true };
const MANAGER: UserSummaryDto = { id: 'u-mgr', username: 'manager', name: 'Ops Manager', email: 'mgr@tracex.demo', role: 'manager', superAdmin: false, active: true };

const INVITED: AccessRequestSummaryDto = {
  id: 'r-9',
  name: 'Asha Rawat',
  email: 'asha@example.com',
  role: 'quality-inspector',
  status: 'approved',
  inviteUsed: false,
  invited: true
};

function mockAuth(user: UserSummaryDto) {
  vi.spyOn(AuthCtx, 'useAuth').mockReturnValue({
    user,
    token: 'mock-token',
    isAuthenticated: true,
    isLoading: false,
    login: vi.fn(),
    setAuthenticatedSession: vi.fn(),
    logout: vi.fn(),
    logoutAll: vi.fn(),
    refreshSession: vi.fn().mockResolvedValue(undefined)
  });
}

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
          <MemoryRouter>{children}</MemoryRouter>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

describe('Invite member (feature #5b)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(Endpoints, 'fetchTeamUsers').mockResolvedValue([ADMIN, MANAGER]);
    vi.spyOn(Endpoints, 'fetchDeletedUsers').mockResolvedValue([]);
  });

  it('an admin invites someone; the request list then shows them as invited', async () => {
    mockAuth(ADMIN);
    const list = vi.spyOn(Endpoints, 'fetchAccessRequests').mockResolvedValue([]);
    const invite = vi.spyOn(Endpoints, 'inviteMember').mockImplementation(async () => {
      list.mockResolvedValue([INVITED]);
      return INVITED;
    });

    render(<TeamPage />, { wrapper });
    fireEvent.click(await screen.findByTestId('team-invite-btn'));

    // A plain admin cannot hand out the Administrator role
    const roleSelect = screen.getByTestId('invite-role');
    expect(within(roleSelect).queryByRole('option', { name: /administrator/i })).not.toBeInTheDocument();

    // Empty form is caught before any request
    fireEvent.click(screen.getByTestId('invite-send-btn'));
    expect(await screen.findByText('Enter their full name')).toBeInTheDocument();
    expect(invite).not.toHaveBeenCalled();

    fireEvent.change(screen.getByTestId('invite-name'), { target: { value: 'Asha Rawat' } });
    fireEvent.change(screen.getByTestId('invite-email'), { target: { value: 'asha@example.com' } });
    fireEvent.change(roleSelect, { target: { value: 'quality-inspector' } });
    fireEvent.click(screen.getByTestId('invite-send-btn'));

    await waitFor(() =>
      expect(invite).toHaveBeenCalledWith({ name: 'Asha Rawat', email: 'asha@example.com', role: 'quality-inspector' })
    );
    expect(await screen.findByText('Invitation sent')).toBeInTheDocument();
    expect(await screen.findByTestId('request-invited-asha@example.com')).toHaveTextContent('Invited');
  });

  it('shows the server message when the email is already taken', async () => {
    mockAuth(ADMIN);
    vi.spyOn(Endpoints, 'fetchAccessRequests').mockResolvedValue([]);
    vi.spyOn(Endpoints, 'inviteMember').mockRejectedValue(
      new ApiError({ status: 409, code: 'CONFLICT', message: 'Someone with this email already has an account' })
    );

    render(<TeamPage />, { wrapper });
    fireEvent.click(await screen.findByTestId('team-invite-btn'));
    fireEvent.change(screen.getByTestId('invite-name'), { target: { value: 'Asha Rawat' } });
    fireEvent.change(screen.getByTestId('invite-email'), { target: { value: 'admin@tracex.demo' } });
    fireEvent.change(screen.getByTestId('invite-role'), { target: { value: 'manager' } });
    fireEvent.click(screen.getByTestId('invite-send-btn'));

    expect(await screen.findByTestId('invite-error')).toHaveTextContent('already has an account');
  });

  it('a manager does not see the Invite button', async () => {
    mockAuth(MANAGER);
    vi.spyOn(Endpoints, 'fetchAccessRequests').mockResolvedValue([]);
    render(<TeamPage />, { wrapper });
    expect(await screen.findByTestId('team-page')).toBeInTheDocument();
    await waitFor(() => expect(Endpoints.fetchTeamUsers).toHaveBeenCalled());
    expect(screen.queryByTestId('team-invite-btn')).not.toBeInTheDocument();
  });
});
