import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import { ActivityLogPage, formatChangeValue } from './ActivityLogPage';
import { ThemeProvider } from '../../hooks/useTheme';
import { ToastProvider } from '../../components/ui';
import * as Endpoints from '../../api/endpoints';
import type { AuditLogPageDto, UserSummaryDto } from '../../api/types';
import { getEnabledNavRoutes } from '../../routes/navConfig';
import { humanizeCode } from '../../strings/activity';

const PAGE: AuditLogPageDto = {
  data: [
    {
      id: 'a1',
      action: 'BATCH_ARCHIVED',
      actorUsername: 'asha',
      targetType: 'BATCH',
      targetId: 'b1',
      summary: 'Archived batch TX-2026-12-001',
      reason: 'Damaged in storage',
      before: { lifecycleState: 'ACTIVE' },
      after: { lifecycleState: 'ARCHIVED' },
      createdAt: '2026-12-08T09:30:00Z'
    },
    {
      id: 'a2',
      action: 'USER_ROLE_CHANGED',
      actorUsername: '',
      targetType: 'USER',
      targetId: 'u9',
      summary: 'Changed role for ravi',
      createdAt: '2026-12-07T09:30:00Z'
    }
  ],
  total: 2,
  page: 1,
  limit: 20,
  actions: ['BATCH_ARCHIVED', 'USER_ROLE_CHANGED']
};

function renderPage(initialPath = '/activity') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrap = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialPath]}>
        <ThemeProvider>
          <ToastProvider>{children}</ToastProvider>
        </ThemeProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
  return render(<ActivityLogPage />, { wrapper: wrap });
}

describe('ActivityLogPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('lists entries with readable action names, the person and a link to the batch', async () => {
    vi.spyOn(Endpoints, 'fetchAuditLogs').mockResolvedValue(PAGE);
    renderPage();
    const table = await screen.findByRole('table', { name: 'Activity log entries' });
    expect(within(table).getByText('Batch archived')).toBeInTheDocument();
    expect(within(table).getByText('Archived batch TX-2026-12-001')).toBeInTheDocument();
    expect(within(table).getByText('asha')).toBeInTheDocument();
    // A blank actor is shown as the system, not as an empty cell
    expect(within(table).getByText('System')).toBeInTheDocument();
    expect(screen.getAllByTestId('activity-record-link-a1')[0]).toHaveAttribute('href', '/batches/b1');
    expect(screen.getByText('2 entries')).toBeInTheDocument();
  });

  it('opens the before and after values with the reason', async () => {
    vi.spyOn(Endpoints, 'fetchAuditLogs').mockResolvedValue(PAGE);
    renderPage();
    fireEvent.click((await screen.findAllByTestId('activity-details-btn-a1'))[0]!);
    const details = await screen.findByTestId('activity-details');
    expect(within(details).getByText('Damaged in storage')).toBeInTheDocument();
    expect(within(details).getByText('Lifecycle state')).toBeInTheDocument();
    expect(within(details).getByText('ACTIVE')).toBeInTheDocument();
    expect(within(details).getByText('ARCHIVED')).toBeInTheDocument();
    // An entry with nothing recorded has no details button
    expect(screen.queryByTestId('activity-details-btn-a2')).not.toBeInTheDocument();
  });

  it('sends the filters from the address bar and the person search to the API', async () => {
    const spy = vi.spyOn(Endpoints, 'fetchAuditLogs').mockResolvedValue(PAGE);
    renderPage('/activity?action=BATCH_ARCHIVED&record=BATCH&from=2026-12-01&to=2026-12-08');
    await screen.findByRole('table', { name: 'Activity log entries' });
    expect(spy).toHaveBeenLastCalledWith(
      expect.objectContaining({ action: 'BATCH_ARCHIVED', targetType: 'BATCH', from: '2026-12-01', to: '2026-12-08', page: 1 })
    );

    fireEvent.change(screen.getByTestId('activity-filter-person'), { target: { value: 'asha' } });
    await waitFor(() => expect(spy).toHaveBeenLastCalledWith(expect.objectContaining({ actor: 'asha' })));

    fireEvent.click(screen.getByTestId('activity-clear-filters'));
    await waitFor(() =>
      expect(spy).toHaveBeenLastCalledWith(expect.objectContaining({ action: '', targetType: '', actor: '', from: '', to: '' }))
    );
  });

  it('tells the admin when filters match nothing, and when there is no activity at all', async () => {
    vi.spyOn(Endpoints, 'fetchAuditLogs').mockResolvedValue({ data: [], total: 0, page: 1, limit: 20, actions: [] });
    const { unmount } = renderPage('/activity?action=BATCH_CREATED');
    expect(await screen.findByText('No entries match these filters')).toBeInTheDocument();
    unmount();
    renderPage();
    expect(await screen.findByText('No activity yet')).toBeInTheDocument();
  });

  it('shows the nav entry to admins only', () => {
    const admin: UserSummaryDto = { id: 'a', username: 'admin', name: 'Admin', role: 'admin', superAdmin: false, active: true };
    const manager: UserSummaryDto = { id: 'm', username: 'mgr', name: 'Manager', role: 'manager', superAdmin: false, active: true };
    expect(getEnabledNavRoutes(admin).some((r) => r.path === '/activity')).toBe(true);
    expect(getEnabledNavRoutes(manager).some((r) => r.path === '/activity')).toBe(false);
  });

  it('formats codes and stored values for people', () => {
    expect(humanizeCode('BATCH_INSPECTOR_ASSIGNED')).toBe('Batch inspector assigned');
    expect(humanizeCode('quantityProduced')).toBe('Quantity produced');
    expect(formatChangeValue(null)).toBe('Not set');
    expect(formatChangeValue(12)).toBe('12');
    expect(formatChangeValue({ a: 1 })).toBe('{"a":1}');
  });
});
