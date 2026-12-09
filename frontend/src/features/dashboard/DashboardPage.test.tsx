import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { axe } from 'vitest-axe';
import { DashboardPage } from './DashboardPage';
import { ThemeProvider } from '../../hooks/useTheme';
import { ToastProvider } from '../../components/ui';
import * as AuthCtx from '../../auth/AuthContext';
import * as Endpoints from '../../api/endpoints';
import { ApiError } from '../../api/client';
import type { DashboardSummaryDto, UserSummaryDto } from '../../api/types';

function renderDashboard(user: UserSummaryDto) {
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

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={['/']}>
            <DashboardPage />
          </MemoryRouter>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

const SAMPLE_SUMMARY: DashboardSummaryDto = {
  businessDate: '2026-10-06',
  totalActive: 10,
  expired: 1,
  urgent: 2,
  warning: 3,
  ready: 3,
  exception: 1,
  dispatched: 2,
  dispatchedToday: 1,
  inspectionVerdicts: {
    PASSED: 5,
    FAILED: 1,
    FLAGGED: 2,
    none: 2
  },
  topExpiring: [
    {
      rank: 1,
      id: 'b-urg-1',
      batchCode: 'TX-2026-10-001',
      productName: 'Organic Forest Honey',
      sku: 'OFH-500',
      quantityProduced: 120,
      unit: 'Kg',
      packDate: '2026-04-01',
      expiryDate: '2026-10-10',
      status: 'URGENT',
      daysUntilExpiry: 4,
      qualityCheck: { status: 'PASSED' }
    }
  ],
  pendingAccessRequests: 3
};

describe('DashboardPage (Phase 6 Part D)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders loading skeleton while dashboard summary is pending', () => {
    vi.spyOn(Endpoints, 'fetchDashboardSummary').mockReturnValue(new Promise(() => {}));
    renderDashboard({
      id: 'u1',
      name: '[DEMO] Operations Manager',
      username: 'manager',
      email: 'manager@tracex.demo',
      role: 'manager',
      superAdmin: false,
      active: true
    });

    expect(screen.getByLabelText(/Loading dashboard summary/i)).toBeInTheDocument();
  });

  it('renders error state with requestId and retries on click', async () => {
    const spy = vi
      .spyOn(Endpoints, 'fetchDashboardSummary')
      .mockRejectedValueOnce(
        new ApiError({
          status: 503,
          code: 'SERVICE_UNAVAILABLE',
          message: 'Database unavailable',
          requestId: 'req-503-abc'
        })
      )
      .mockResolvedValueOnce(SAMPLE_SUMMARY);

    renderDashboard({
      id: 'u1',
      name: '[DEMO] Operations Manager',
      username: 'manager',
      email: 'manager@tracex.demo',
      role: 'manager',
      superAdmin: false,
      active: true
    });

    await waitFor(() => {
      expect(screen.getByText("Could not load today's summary")).toBeInTheDocument();
    });
    expect(screen.getByText(/req-503-abc/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Try again/i }));

    await waitFor(() => {
      expect(screen.getByTestId('dashboard-summary-ready')).toBeInTheDocument();
    });
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('renders empty state when totalActive and dispatched are both 0', async () => {
    vi.spyOn(Endpoints, 'fetchDashboardSummary').mockResolvedValue({
      ...SAMPLE_SUMMARY,
      totalActive: 0,
      expired: 0,
      urgent: 0,
      warning: 0,
      ready: 0,
      exception: 0,
      dispatched: 0,
      topExpiring: []
    });

    renderDashboard({
      id: 'u1',
      name: '[DEMO] Operations Manager',
      username: 'manager',
      email: 'manager@tracex.demo',
      role: 'manager',
      superAdmin: false,
      active: true
    });

    await waitFor(() => {
      expect(screen.getByText('No batches yet')).toBeInTheDocument();
    });
  });

  it('renders server-computed freshness tiers, inspection verdicts, FEFO top 5, and role-scoped pending access requests, and passes vitest-axe', async () => {
    vi.spyOn(Endpoints, 'fetchDashboardSummary').mockResolvedValue(SAMPLE_SUMMARY);

    const { container } = renderDashboard({
      id: 'u1',
      name: '[DEMO] Operations Manager',
      username: 'manager',
      email: 'manager@tracex.demo',
      role: 'manager',
      superAdmin: false,
      active: true
    });

    await waitFor(() => {
      expect(screen.getByTestId('dashboard-summary-ready')).toBeInTheDocument();
    });

    expect(screen.getByTestId('dashboard-count-EXPIRED')).toHaveTextContent('1');
    expect(screen.getByTestId('dashboard-count-URGENT')).toHaveTextContent('2');
    expect(screen.getByTestId('dashboard-count-WARNING')).toHaveTextContent('3');
    expect(screen.getByTestId('dashboard-count-READY')).toHaveTextContent('3');
    expect(screen.getByTestId('dashboard-count-EXCEPTION')).toHaveTextContent('1');
    expect(screen.getByTestId('dashboard-count-DISPATCHED')).toHaveTextContent('2');

    expect(screen.getByTestId('dashboard-metric-URGENT')).toHaveAttribute(
      'href',
      '/batches?status=URGENT'
    );

    expect(screen.getByTestId('verdict-count-PASSED')).toHaveTextContent('5');
    expect(screen.getByTestId('verdict-count-FAILED')).toHaveTextContent('1');
    expect(screen.getByTestId('verdict-count-FLAGGED')).toHaveTextContent('2');
    expect(screen.getByTestId('verdict-count-none')).toHaveTextContent('2');

    expect(screen.getByTestId('top-expiring-item-TX-2026-10-001')).toBeInTheDocument();
    expect(screen.getByTestId('dashboard-pending-requests')).toBeInTheDocument();
    expect(screen.getByTestId('pending-requests-count')).toHaveTextContent('3');
    expect(screen.getByTestId('dashboard-pending-requests')).toHaveAttribute('href', '/team?tab=requests');

    // Needs-action tiles (UI/UX redesign R2): real counts, linked to the filtered views
    expect(screen.getByTestId('action-expired')).toHaveAttribute('href', '/batches?status=EXPIRED');
    expect(screen.getByTestId('action-expired')).toHaveTextContent('1');
    expect(screen.getByTestId('action-hold')).toHaveAttribute('href', '/inspections?verdict=FAILED');
    expect(screen.getByTestId('action-hold')).toHaveTextContent('1');
    // Wave 4: dispatched today moved into the stock summary line
    expect(screen.queryByTestId('action-dispatched-today')).toBeNull();
    expect(screen.getByTestId('stock-dispatched-today')).toHaveTextContent('1 today');
    // Managers keep the overview: no role section, and the page does not repeat who is signed in
    expect(screen.queryByTestId('dashboard-role-requests')).toBeNull();
    expect(screen.queryByText(/Signed in as/)).toBeNull();
    expect(screen.getByRole('img', { name: '10 active batches by freshness' })).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('verify-session-btn'));

    const axeResults = await axe(container);
    expect(axeResults.violations).toEqual([]);
  });

  it('hides pendingAccessRequests card when pendingAccessRequests is null for lower roles', async () => {
    vi.spyOn(Endpoints, 'fetchDashboardSummary').mockResolvedValue({
      ...SAMPLE_SUMMARY,
      pendingAccessRequests: null
    });
    vi.spyOn(Endpoints, 'fetchFefoQueue').mockResolvedValue({ queue: [], expired: [], exceptions: [] });

    renderDashboard({
      id: 'u2',
      name: '[DEMO] Quality Inspector',
      username: 'inspector',
      email: 'inspector@tracex.demo',
      role: 'quality-inspector',
      superAdmin: false,
      active: true
    });

    await waitFor(() => {
      expect(screen.getByTestId('dashboard-summary-ready')).toBeInTheDocument();
    });

    expect(screen.queryByTestId('dashboard-pending-requests')).toBeNull();
  });

  it('shows administrators their access requests first', async () => {
    vi.spyOn(Endpoints, 'fetchDashboardSummary').mockResolvedValue(SAMPLE_SUMMARY);
    const { container } = renderDashboard({
      id: 'u-admin',
      name: '[DEMO] Administrator',
      username: 'admin',
      email: 'admin@tracex.demo',
      role: 'admin',
      superAdmin: false,
      active: true
    });

    const panel = await screen.findByTestId('dashboard-role-requests');
    expect(panel).toHaveTextContent('3 requests are waiting');
    expect(screen.getByTestId('dashboard-pending-requests')).toHaveAttribute('href', '/team?tab=requests');
    // The role section comes before the Needs action tiles, and the tile is not repeated
    const ready = screen.getByTestId('dashboard-summary-ready');
    expect(ready.firstElementChild).toBe(panel);
    expect(screen.getAllByTestId('dashboard-pending-requests')).toHaveLength(1);
    expect((await axe(container)).violations).toEqual([]);
  });

  it('shows quality inspectors the batches waiting for inspection, their own first', async () => {
    vi.spyOn(Endpoints, 'fetchDashboardSummary').mockResolvedValue({ ...SAMPLE_SUMMARY, pendingAccessRequests: null });
    vi.spyOn(Endpoints, 'fetchFefoQueue').mockResolvedValue({
      queue: [
        { rank: 1, id: 'b-open', batchCode: 'TX-OPEN', productName: 'Honey', sku: 'H', status: 'URGENT', daysUntilExpiry: 3 },
        {
          rank: 2,
          id: 'b-mine',
          batchCode: 'TX-MINE',
          productName: 'Jam',
          sku: 'J',
          status: 'READY',
          daysUntilExpiry: 40,
          inspectorAssignment: { userId: 'u-insp', assignedAt: '2026-10-05T08:00:00Z' }
        },
        {
          rank: 3,
          id: 'b-other',
          batchCode: 'TX-OTHER',
          productName: 'Jam',
          sku: 'J',
          status: 'READY',
          daysUntilExpiry: 41,
          inspectorAssignment: { userId: 'someone-else', assignedAt: '2026-10-05T08:00:00Z' }
        },
        {
          rank: 4,
          id: 'b-done',
          batchCode: 'TX-DONE',
          productName: 'Jam',
          sku: 'J',
          status: 'READY',
          daysUntilExpiry: 42,
          qualityCheck: { status: 'PASSED', inspectedAt: '2026-10-04T08:00:00Z' }
        }
      ],
      expired: [],
      exceptions: []
    });

    renderDashboard({
      id: 'u-insp',
      name: '[DEMO] Quality Inspector',
      username: 'inspector',
      email: 'inspector@tracex.demo',
      role: 'quality-inspector',
      superAdmin: false,
      active: true
    });

    expect(await screen.findByTestId('waiting-inspection-counts')).toHaveTextContent('1 assigned to you, 1 not assigned');
    const items = screen.getAllByTestId(/^waiting-inspection-TX-/);
    expect(items.map((el) => el.getAttribute('data-testid'))).toEqual(['waiting-inspection-TX-MINE', 'waiting-inspection-TX-OPEN']);
    expect(items[0]).toHaveTextContent('Assigned to you');
    expect(screen.getByRole('link', { name: 'Inspect TX-MINE' })).toHaveAttribute('href', '/inspections?inspect=b-mine');
    expect(screen.queryByTestId('waiting-inspection-TX-OTHER')).toBeNull();
    expect(screen.queryByTestId('waiting-inspection-TX-DONE')).toBeNull();
  });

  it('shows dispatch coordinators what is ready to ship first, and names held and recalled batches on one line', async () => {
    vi.spyOn(Endpoints, 'fetchDashboardSummary').mockResolvedValue({
      ...SAMPLE_SUMMARY,
      pendingAccessRequests: null,
      blockedFromQueue: [
        { id: 'b-held', batchCode: 'TX-HELD', qualityCheck: { status: 'FAILED' } },
        { id: 'b-rec', batchCode: 'TX-REC', recallHold: { recallCode: 'RC-1' } }
      ]
    });
    renderDashboard({
      id: 'u-coord',
      name: '[DEMO] Dispatch Coordinator',
      username: 'coordinator',
      email: 'coordinator@tracex.demo',
      role: 'dispatch-coordinator',
      superAdmin: false,
      active: true
    });

    const panel = await screen.findByTestId('dashboard-top-expiring');
    expect(screen.getByTestId('dashboard-summary-ready').firstElementChild).toBe(panel);
    expect(screen.getByRole('heading', { name: 'Ready to ship' })).toBeInTheDocument();
    expect(screen.getByTestId('dashboard-blocked')).toHaveTextContent('Blocked: TX-HELD on hold, TX-REC under recall');
    expect(screen.getByTestId('top-expiring-item-TX-2026-10-001')).toHaveTextContent('1');
  });
});
