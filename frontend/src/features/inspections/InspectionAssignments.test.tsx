import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { InspectionsPage } from './InspectionsPage';
import { InspectorAssignment } from '../batches/InspectorAssignment';
import { ThemeProvider } from '../../hooks/useTheme';
import { ToastProvider } from '../../components/ui';
import * as AuthCtx from '../../auth/AuthContext';
import * as Endpoints from '../../api/endpoints';
import type { BatchDetailDto, BatchSummaryDto, UserSummaryDto } from '../../api/types';

const MANAGER: UserSummaryDto = {
  id: 'u-mgr',
  username: 'manager',
  name: 'Ops Manager',
  role: 'manager',
  superAdmin: false,
  active: true
};
const ASHA: UserSummaryDto = {
  id: 'u-asha',
  username: 'asha',
  name: 'Asha Rawat',
  role: 'quality-inspector',
  superAdmin: false,
  active: true
};

const MINE: BatchSummaryDto = {
  id: 'b-1',
  batchCode: 'TX-2026-10-001',
  productName: 'Organic Forest Honey',
  sku: 'OFH-500',
  expiryDate: '2026-12-10',
  lifecycleState: 'ACTIVE',
  status: 'READY',
  inspectorAssignment: {
    userId: 'u-asha',
    username: 'asha',
    name: 'Asha Rawat',
    assignedBy: 'manager',
    assignedAt: '2026-10-26T09:00:00Z'
  }
};
const RAVIS: BatchSummaryDto = {
  id: 'b-2',
  batchCode: 'TX-2026-10-002',
  productName: 'Apricot Jam',
  sku: 'APJ-250',
  expiryDate: '2026-12-20',
  lifecycleState: 'ACTIVE',
  status: 'READY',
  inspectorAssignment: {
    userId: 'u-ravi',
    username: 'ravi',
    name: 'Ravi Negi',
    assignedBy: 'manager',
    assignedAt: '2026-10-26T09:00:00Z'
  }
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
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={['/inspections?tab=assigned']}>{children}</MemoryRouter>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

describe('Inspection assignments (feature #6)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('a manager gives a batch to an inspector from the batch page', async () => {
    mockAuth(MANAGER);
    vi.spyOn(Endpoints, 'fetchInspectorOptions').mockResolvedValue([
      { id: 'u-asha', username: 'asha', name: 'Asha Rawat' },
      { id: 'u-ravi', username: 'ravi', name: 'Ravi Negi' }
    ]);
    const assign = vi.spyOn(Endpoints, 'assignBatchInspector').mockResolvedValue({
      ...MINE,
      inspectorAssignment: {
        ...MINE.inspectorAssignment,
        userId: 'u-ravi',
        name: 'Ravi Negi'
      }
    } as BatchDetailDto);

    const unassigned: BatchDetailDto = {
      ...MINE,
      inspectorAssignment: null
    };
    render(<InspectorAssignment batch={unassigned} />, { wrapper });

    expect(screen.getByTestId('batch-inspector-name')).toHaveTextContent('Not assigned');
    fireEvent.click(screen.getByTestId('open-assign-inspector-btn'));
    const select = screen.getByTestId('assign-inspector-select');
    await within(select).findByRole('option', { name: 'Ravi Negi (ravi)' });
    fireEvent.change(select, { target: { value: 'u-ravi' } });
    fireEvent.click(screen.getByTestId('assign-inspector-save-btn'));

    await waitFor(() => expect(assign).toHaveBeenCalledWith('b-1', 'u-ravi'));
    expect(await screen.findByText('TX-2026-10-001 is now assigned to Ravi Negi')).toBeInTheDocument();
  });

  it('an inspector without the right sees who has the batch but no Change button', () => {
    mockAuth(ASHA);
    render(<InspectorAssignment batch={MINE as BatchDetailDto} />, { wrapper });
    expect(screen.getByTestId('batch-inspector-name')).toHaveTextContent('Assigned to you');
    expect(screen.queryByTestId('open-assign-inspector-btn')).not.toBeInTheDocument();
  });

  it('an inspector sees their assigned batches and cannot pick one given to someone else', async () => {
    mockAuth(ASHA);
    vi.spyOn(Endpoints, 'fetchInspections').mockResolvedValue({
      data: [],
      total: 0,
      page: 1,
      limit: 20
    });
    vi.spyOn(Endpoints, 'fetchMyInspections').mockResolvedValue({
      data: [],
      total: 0,
      page: 1,
      limit: 20
    });
    vi.spyOn(Endpoints, 'fetchAiStatus').mockResolvedValue({
      enabled: false,
      providers: []
    });
    const fetchBatches = vi
      .spyOn(Endpoints, 'fetchBatches')
      .mockImplementation(async (params) =>
        params?.assignedTo === 'me'
          ? { data: [MINE], total: 1, page: 1, limit: 20 }
          : { data: [RAVIS, MINE], total: 2, page: 1, limit: 100 }
      );

    render(<InspectionsPage />, { wrapper });

    expect(await screen.findByTestId('tab-assigned-inspections')).toBeInTheDocument();
    expect(await screen.findByTestId('assigned-waiting-TX-2026-10-001')).toHaveTextContent('Waiting');
    expect(fetchBatches).toHaveBeenCalledWith(expect.objectContaining({ assignedTo: 'me' }));

    fireEvent.click(screen.getByTestId('assigned-inspect-btn-TX-2026-10-001'));
    const select = (await screen.findByTestId('inspection-batch-select')) as HTMLSelectElement;
    const other = await within(select).findByRole('option', {
      name: /TX-2026-10-002.*assigned to Ravi Negi/
    });
    expect(other).toBeDisabled();
    await waitFor(() => expect(select.value).toBe('b-1'));
  });

  it('opens the record dialog for the batch named in ?inspect= (the dashboard Inspect button)', async () => {
    mockAuth(ASHA);
    vi.spyOn(Endpoints, 'fetchInspections').mockResolvedValue({ data: [], total: 0, page: 1, limit: 20 });
    vi.spyOn(Endpoints, 'fetchMyInspections').mockResolvedValue({ data: [], total: 0, page: 1, limit: 20 });
    vi.spyOn(Endpoints, 'fetchAiStatus').mockResolvedValue({ enabled: false, providers: [] });
    vi.spyOn(Endpoints, 'fetchBatches').mockResolvedValue({ data: [MINE], total: 1, page: 1, limit: 100 });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <ToastProvider>
            <MemoryRouter initialEntries={['/inspections?inspect=b-1']}>
              <InspectionsPage />
            </MemoryRouter>
          </ToastProvider>
        </ThemeProvider>
      </QueryClientProvider>
    );

    const select = (await screen.findByTestId('inspection-batch-select')) as HTMLSelectElement;
    await waitFor(() => expect(select.value).toBe('b-1'));
  });
});
