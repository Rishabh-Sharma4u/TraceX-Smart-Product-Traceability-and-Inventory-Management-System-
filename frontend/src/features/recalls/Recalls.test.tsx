import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { StartRecallDialog } from './StartRecallDialog';
import { RecallDetailPage } from './RecallDetailPage';
import { RecallsPage } from './RecallsPage';
import { DispatchDialog } from '../batches/DispatchDialog';
import { ThemeProvider } from '../../hooks/useTheme';
import { ToastProvider } from '../../components/ui';
import * as AuthCtx from '../../auth/AuthContext';
import * as Endpoints from '../../api/endpoints';
import { ApiError } from '../../api/client';
import type { BatchDetailDto, RecallDto, RecallPreviewDto, UserSummaryDto } from '../../api/types';
import { getEnabledNavRoutes } from '../../routes/navConfig';

const MANAGER: UserSummaryDto = { id: 'u-m', username: 'mgr', name: 'Manager', role: 'manager', superAdmin: false, active: true };
const DISPATCHER: UserSummaryDto = { id: 'u-d', username: 'disp', name: 'Dispatch', role: 'dispatch-coordinator', superAdmin: false, active: true };
const FACTORY: UserSummaryDto = { id: 'u-f', username: 'fm', name: 'Factory', role: 'factory-manager', superAdmin: false, active: true };

const BATCH: BatchDetailDto = {
  id: 'b1',
  batchCode: 'TX-2026-12-001',
  productName: 'Turmeric powder',
  sku: 'TUR-250',
  sourceLotCode: 'LOT-77',
  quantityProduced: 100,
  unit: 'Kg',
  status: 'READY',
  lifecycleState: 'ACTIVE',
  expiryDate: '2027-02-01'
};

const PREVIEW: RecallPreviewDto = {
  scope: 'LOT',
  sourceLotCode: 'LOT-77',
  productName: 'Turmeric powder',
  sku: 'TUR-250',
  reasonLabel: 'Something in the product',
  batches: [
    { batchId: 'b1', batchCode: 'TX-2026-12-001' },
    { batchId: 'b2', batchCode: 'TX-2026-12-002' }
  ],
  shipments: [{ id: 's1', batchId: 'b2', batchCode: 'TX-2026-12-002', buyerName: 'Shree Stores' }],
  totalProduced: 200,
  totalDispatched: 100,
  buyerNotice: 'We are recalling Turmeric powder batches TX-2026-12-001 and TX-2026-12-002. Please stop selling them.',
  shopperMessage: 'This product is recalled. Do not eat it.',
  noticeDraftedBy: 'gemini',
  aiNote: null
};

const RECALL: RecallDto = {
  id: 'r1',
  recallCode: 'RC-2026-12-001',
  status: 'OPEN',
  scope: 'LOT',
  startingBatchId: 'b1',
  startingBatchCode: 'TX-2026-12-001',
  sourceLotCode: 'LOT-77',
  productName: 'Turmeric powder',
  sku: 'TUR-250',
  reasonCategory: 'FOREIGN_OBJECT',
  reasonLabel: 'Something in the product',
  reasonDetail: 'Small stones found in two packs.',
  buyerNotice: 'We are recalling Turmeric powder batches TX-2026-12-001 and TX-2026-12-002.',
  shopperMessage: 'This product is recalled. Do not eat it.',
  noticeDraftedBy: 'gemini',
  batches: [
    { batchId: 'b1', batchCode: 'TX-2026-12-001', quantityProduced: 100, quantityDispatched: 0, unit: 'Kg', heldByThisRecall: true },
    { batchId: 'b2', batchCode: 'TX-2026-12-002', quantityProduced: 100, quantityDispatched: 100, unit: 'Kg', heldByThisRecall: true }
  ],
  shipments: [
    { id: 's1', batchId: 'b2', batchCode: 'TX-2026-12-002', buyerName: 'Shree Stores', dispatchDate: '2026-12-05', quantity: 100, unit: 'Kg', contacted: false },
    { id: 's2', batchId: 'b2', batchCode: 'TX-2026-12-002', buyerName: 'Corner Mart', dispatchDate: '2026-12-04', quantity: 20, unit: 'Kg', contacted: true, contactedBy: 'disp' }
  ],
  totalProduced: 200,
  totalDispatched: 100,
  contactedCount: 1,
  startedBy: 'mgr',
  startedAt: '2026-12-08T10:00:00Z'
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

function renderAt(path: string, routes: ReactNode) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={[path]}>
            <Routes>{routes}</Routes>
          </MemoryRouter>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

describe('StartRecallDialog', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockAuth(MANAGER);
  });

  it('checks the scope, shows the AI draft for review and starts the recall with the edited text', async () => {
    const previewSpy = vi.spyOn(Endpoints, 'previewRecall').mockResolvedValue(PREVIEW);
    const startSpy = vi.spyOn(Endpoints, 'startRecall').mockResolvedValue(RECALL);
    renderAt(
      '/batches/b1',
      <>
        <Route path="/batches/b1" element={<StartRecallDialog open onClose={vi.fn()} batch={BATCH} />} />
        <Route path="/recalls/:id" element={<div data-testid="landed-on-recall" />} />
      </>
    );

    fireEvent.change(screen.getByTestId('recall-reason'), { target: { value: 'FOREIGN_OBJECT' } });
    fireEvent.change(screen.getByTestId('recall-reason-detail'), { target: { value: 'Small stones found in two packs.' } });
    fireEvent.click(screen.getByTestId('recall-check-btn'));

    expect(await screen.findByTestId('recall-preview-summary')).toHaveTextContent('2 batches will be put on hold. 1 shipment went out to buyers.');
    expect(previewSpy).toHaveBeenCalledWith({
      batchId: 'b1',
      scope: 'LOT',
      reasonCategory: 'FOREIGN_OBJECT',
      reasonDetail: 'Small stones found in two packs.',
      ai: true
    });
    expect(screen.getByTestId('recall-drafted-by')).toHaveTextContent('Drafted by AI (gemini)');

    fireEvent.change(screen.getByTestId('recall-shopper-message'), { target: { value: 'Recalled. Please return it to the shop.' } });
    fireEvent.click(screen.getByTestId('recall-confirm-btn'));

    await waitFor(() =>
      expect(startSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          batchId: 'b1',
          scope: 'LOT',
          shopperMessage: 'Recalled. Please return it to the shop.',
          buyerNotice: PREVIEW.buyerNotice,
          noticeDraftedBy: 'gemini'
        })
      )
    );
    expect(await screen.findByTestId('landed-on-recall')).toBeInTheDocument();
  });

  it('shows the template note when the AI was not used, and field errors from the server', async () => {
    vi.spyOn(Endpoints, 'previewRecall')
      .mockRejectedValueOnce(
        new ApiError({
          status: 422,
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
          fieldErrors: [{ field: 'reasonDetail', message: 'Describe the problem in 10 to 1000 characters' }]
        })
      )
      .mockResolvedValueOnce({ ...PREVIEW, noticeDraftedBy: 'template', aiNote: 'The AI did not answer, so a standard notice was filled in.' });
    renderAt('/', <Route path="/" element={<StartRecallDialog open onClose={vi.fn()} batch={{ ...BATCH, sourceLotCode: '' }} />} />);

    // Without a lot code only this batch can be recalled
    expect(screen.getByTestId('recall-scope')).toBeDisabled();
    expect(screen.getByTestId('recall-scope')).toHaveValue('BATCH');

    fireEvent.click(screen.getByTestId('recall-check-btn'));
    expect(await screen.findByText('Describe the problem in 10 to 1000 characters')).toBeInTheDocument();

    fireEvent.change(screen.getByTestId('recall-reason-detail'), { target: { value: 'Label shows the wrong date.' } });
    fireEvent.click(screen.getByTestId('recall-check-btn'));
    expect(await screen.findByTestId('recall-ai-note')).toHaveTextContent('standard notice');
    expect(screen.getByTestId('recall-drafted-by')).toHaveTextContent('standard template');
  });
});

describe('RecallDetailPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('lists the buyers to contact and lets a dispatch coordinator tick them off, without closing', async () => {
    mockAuth(DISPATCHER);
    vi.spyOn(Endpoints, 'fetchRecall').mockResolvedValue(RECALL);
    const markSpy = vi
      .spyOn(Endpoints, 'markRecallContact')
      .mockResolvedValue({ ...RECALL, contactedCount: 2, shipments: RECALL.shipments!.map((s) => ({ ...s, contacted: true })) });
    renderAt('/recalls/r1', <Route path="/recalls/:id" element={<RecallDetailPage />} />);

    const shipments = await screen.findByRole('table', { name: 'Shipments covered by this recall' });
    expect(within(shipments).getByText('Shree Stores')).toBeInTheDocument();
    expect(screen.getByTestId('recall-progress')).toHaveTextContent('1 of 2 contacted');
    expect(screen.getByTestId('recall-buyer-notice-text')).toHaveTextContent('We are recalling Turmeric powder');
    expect(screen.queryByTestId('recall-close-btn')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('recall-contact-s1'));
    await waitFor(() => expect(markSpy).toHaveBeenCalledWith('r1', 's1', true));
    await waitFor(() => expect(screen.getByTestId('recall-progress')).toHaveTextContent('2 of 2 contacted'));
  });

  it('lets a manager close the recall with a note', async () => {
    mockAuth(MANAGER);
    vi.spyOn(Endpoints, 'fetchRecall').mockResolvedValue(RECALL);
    const closeSpy = vi
      .spyOn(Endpoints, 'closeRecall')
      .mockResolvedValue({ ...RECALL, status: 'CLOSED', closedBy: 'mgr', closedAt: '2026-12-09T10:00:00Z', closeNote: 'All stock destroyed' });
    renderAt('/recalls/r1', <Route path="/recalls/:id" element={<RecallDetailPage />} />);

    fireEvent.click(await screen.findByTestId('recall-close-btn'));
    fireEvent.change(screen.getByTestId('recall-close-note-input'), { target: { value: 'All stock destroyed' } });
    fireEvent.click(screen.getByTestId('recall-close-confirm'));
    await waitFor(() => expect(closeSpy).toHaveBeenCalledWith('r1', 'All stock destroyed'));
    expect(await screen.findByTestId('recall-close-note')).toHaveTextContent('All stock destroyed');
    expect(screen.queryByTestId('recall-close-btn')).not.toBeInTheDocument();
    expect(screen.getByTestId('recall-contact-s1')).toBeDisabled();
  });
});

describe('RecallsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockAuth(FACTORY);
  });

  it('lists open recalls with buyer progress and keeps closed ones on their own tab', async () => {
    vi.spyOn(Endpoints, 'fetchRecalls').mockImplementation(async (status) =>
      status === 'OPEN'
        ? [
            {
              id: 'r1',
              recallCode: 'RC-2026-12-001',
              status: 'OPEN',
              productName: 'Turmeric powder',
              sku: 'TUR-250',
              reasonLabel: 'Something in the product',
              batchCount: 2,
              shipmentCount: 2,
              contactedCount: 1,
              startedBy: 'mgr',
              startedAt: '2026-12-08T10:00:00Z'
            }
          ]
        : []
    );
    renderAt('/recalls', <Route path="/recalls" element={<RecallsPage />} />);

    expect((await screen.findAllByTestId('recall-link-RC-2026-12-001'))[0]).toHaveAttribute('href', '/recalls/r1');
    expect(screen.getByTestId('recall-contacted-RC-2026-12-001')).toHaveTextContent('1 of 2');

    fireEvent.click(screen.getByTestId('recalls-tab-closed'));
    expect(await screen.findByText('No closed recalls')).toBeInTheDocument();
  });

  it('hides Start recall from roles that cannot start one and says who can', async () => {
    vi.spyOn(Endpoints, 'fetchRecalls').mockResolvedValue([]);
    renderAt('/recalls', <Route path="/recalls" element={<RecallsPage />} />);

    expect(await screen.findByText('No open recalls')).toBeInTheDocument();
    expect(screen.getByText(/Managers, administrators and quality inspectors start a recall/)).toBeInTheDocument();
    expect(screen.queryByTestId('recalls-start-btn')).not.toBeInTheDocument();
  });

  it('lets a manager find a batch by lot code and start a recall from the Recalls page', async () => {
    mockAuth(MANAGER);
    vi.spyOn(Endpoints, 'fetchRecalls').mockResolvedValue([]);
    const searchSpy = vi.spyOn(Endpoints, 'fetchBatches').mockResolvedValue({
      data: [
        { id: 'b1', batchCode: 'TX-2026-12-001', productName: 'Turmeric powder', sku: 'TUR-250', sourceLotCode: 'LOT-77', status: 'READY' },
        {
          id: 'b9',
          batchCode: 'TX-2026-12-009',
          productName: 'Turmeric powder',
          sku: 'TUR-250',
          sourceLotCode: 'LOT-77',
          status: 'READY',
          recallHold: { recallId: 'r0', recallCode: 'RC-2026-12-000' }
        }
      ],
      total: 2,
      page: 1,
      limit: 8
    });
    const previewSpy = vi.spyOn(Endpoints, 'previewRecall').mockResolvedValue(PREVIEW);
    renderAt('/recalls', <Route path="/recalls" element={<RecallsPage />} />);

    expect(await screen.findByText('Use Start recall when a batch must come off the market.')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('recalls-start-btn'));
    expect(screen.getByText('Matching batches show here as you type.')).toBeInTheDocument();

    fireEvent.change(screen.getByTestId('recall-pick-search'), { target: { value: 'LOT-77' } });
    const results = await screen.findByTestId('recall-pick-results');
    expect(searchSpy).toHaveBeenCalledWith({ search: 'LOT-77', limit: 8, page: 1 });
    expect(within(results).getByText(/Already on hold by a recall/)).toBeInTheDocument();
    expect(screen.getByTestId('recall-pick-TX-2026-12-009')).toBeDisabled();

    fireEvent.click(screen.getByTestId('recall-pick-TX-2026-12-001'));
    // The normal recall dialog opens for the chosen batch, offering its whole lot
    expect(await screen.findByRole('option', { name: 'Every active batch from lot LOT-77' })).toBeInTheDocument();
    fireEvent.change(screen.getByTestId('recall-reason-detail'), { target: { value: 'Small stones found in two packs.' } });
    fireEvent.click(screen.getByTestId('recall-check-btn'));
    await waitFor(() => expect(previewSpy).toHaveBeenCalledWith(expect.objectContaining({ batchId: 'b1', scope: 'LOT' })));
  });

  it('says when no batch matches the search', async () => {
    mockAuth(MANAGER);
    vi.spyOn(Endpoints, 'fetchRecalls').mockResolvedValue([]);
    vi.spyOn(Endpoints, 'fetchBatches').mockResolvedValue({ data: [], total: 0, page: 1, limit: 8 });
    renderAt('/recalls', <Route path="/recalls" element={<RecallsPage />} />);

    fireEvent.click(await screen.findByTestId('recalls-start-btn'));
    fireEvent.change(screen.getByTestId('recall-pick-search'), { target: { value: 'TX-9999' } });
    expect(await screen.findByTestId('recall-pick-none')).toHaveTextContent('No batch matches "TX-9999".');
  });

  it('shows the Recalls page in the sidebar for every signed-in role', () => {
    for (const u of [MANAGER, DISPATCHER, FACTORY]) {
      expect(getEnabledNavRoutes(u).some((r) => r.path === '/recalls')).toBe(true);
    }
  });
});

describe('DispatchDialog on a recalled batch', () => {
  it('explains the recall and will not submit', async () => {
    vi.restoreAllMocks();
    mockAuth(DISPATCHER);
    renderAt(
      '/',
      <Route
        path="/"
        element={
          <DispatchDialog
            open
            onClose={vi.fn()}
            batch={{ ...BATCH, recallHold: { recallId: 'r1', recallCode: 'RC-2026-12-001', startedAt: '2026-12-08T10:00:00Z' } }}
          />
        }
      />
    );
    const banner = await screen.findByTestId('dispatch-error-banner');
    expect(banner).toHaveAttribute('data-error-code', 'RECALL_HOLD');
    expect(banner).toHaveTextContent('until the recall is closed');
    expect(screen.getByTestId('dispatch-submit-btn')).toBeDisabled();
  });
});
