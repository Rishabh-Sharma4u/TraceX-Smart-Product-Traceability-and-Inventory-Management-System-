import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import { LotFamilySection } from './LotFamilySection';
import { ThemeProvider } from '../../hooks/useTheme';
import * as Endpoints from '../../api/endpoints';
import type { LotFamilyDto } from '../../api/types';

const FAMILY: LotFamilyDto = {
  sourceLotCode: 'LOT-77',
  village: 'Rampur',
  totalProduced: 300,
  totalDispatched: 120,
  batches: [
    { id: 'b1', batchCode: 'TX-2026-12-001', productName: 'Turmeric powder', packDate: '2026-12-01', status: 'READY' },
    { id: 'b2', batchCode: 'TX-2026-12-002', productName: 'Turmeric powder', packDate: '2026-12-02', status: 'DISPATCHED' }
  ],
  shipments: [
    { batchId: 'b2', batchCode: 'TX-2026-12-002', productName: 'Turmeric powder', dispatchDate: '2026-12-05', buyerName: 'Shree Stores', quantity: 120, unit: 'Kg' }
  ]
};

function renderSection() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrap = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ThemeProvider>{children}</ThemeProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
  return render(<LotFamilySection batchId="b1" />, { wrapper: wrap });
}

describe('LotFamilySection', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('lists the batches from the lot, marks this batch and links the others', async () => {
    vi.spyOn(Endpoints, 'fetchLotFamily').mockResolvedValue(FAMILY);
    renderSection();
    expect(await screen.findByText(/packed from lot LOT-77/)).toBeInTheDocument();
    expect(screen.getByText('2 batches from this lot')).toBeInTheDocument();
    expect(screen.getByTestId('lot-current-batch')).toHaveTextContent('TX-2026-12-001 (This batch)');
    expect(screen.getByTestId('lot-batch-link-TX-2026-12-002')).toHaveAttribute('href', '/batches/b2');
    expect(screen.getByTestId('lot-totals')).toHaveTextContent('300 produced, 120 dispatched');
  });

  it('shows where the lot was shipped', async () => {
    vi.spyOn(Endpoints, 'fetchLotFamily').mockResolvedValue(FAMILY);
    renderSection();
    const shipments = await screen.findByRole('table', { name: 'Shipments from the same source lot' });
    expect(within(shipments).getByText('Shree Stores')).toBeInTheDocument();
    expect(within(shipments).getByText('120 kg')).toBeInTheDocument();
  });

  it('says so when nothing has shipped yet', async () => {
    vi.spyOn(Endpoints, 'fetchLotFamily').mockResolvedValue({ ...FAMILY, shipments: [], totalDispatched: 0 });
    renderSection();
    expect(await screen.findByTestId('lot-no-shipments')).toBeInTheDocument();
  });

  it('explains a batch with no source lot code', async () => {
    vi.spyOn(Endpoints, 'fetchLotFamily').mockResolvedValue({ sourceLotCode: '', batches: [], shipments: [] });
    renderSection();
    expect(await screen.findByText(/No source lot recorded/)).toBeInTheDocument();
    expect(screen.queryByTestId('lot-totals')).not.toBeInTheDocument();
  });
});
