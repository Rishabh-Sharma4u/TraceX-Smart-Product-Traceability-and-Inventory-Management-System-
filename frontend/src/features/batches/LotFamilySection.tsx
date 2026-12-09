import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import coreStyles from '../core/core.module.css';
import { fetchLotFamily } from '../../api/endpoints';
import type { BatchSummaryDto, ShipmentDto } from '../../api/types';
import { EmptySection, ErrorState, Skeleton, StatusBadge, Table, type TableColumn } from '../../components/ui';
import { formatBusinessDate } from '../../lib/dates';
import { EMPTY_VALUE, formatQuantity } from '../../lib/format';
import { LOT_STRINGS as L } from '../../strings/activity';

/**
 * Batches packed from the same source lot and where each one went (pick-list #22).
 * If one batch has a problem, this is the list of everything else that may share it.
 */
export function LotFamilySection({ batchId }: { batchId: string }) {
  const lotQuery = useQuery({
    queryKey: ['batch', batchId, 'lot'],
    queryFn: () => fetchLotFamily(batchId)
  });

  const family = lotQuery.data;
  const lotCode = family?.sourceLotCode?.trim() ?? '';
  const batches = family?.batches ?? [];
  const shipments = family?.shipments ?? [];

  const batchColumns: TableColumn<BatchSummaryDto>[] = [
    {
      key: 'code',
      header: L.columns.code,
      nowrap: true,
      render: (row) =>
        row.id === batchId ? (
          <span className={coreStyles.monoCode} data-testid="lot-current-batch">
            {row.batchCode} ({L.thisBatch})
          </span>
        ) : (
          <Link to={`/batches/${encodeURIComponent(row.id ?? '')}`} className={coreStyles.codeLink} data-testid={`lot-batch-link-${row.batchCode}`}>
            {row.batchCode}
          </Link>
        )
    },
    { key: 'product', header: L.columns.product, render: (row) => <span>{row.productName}</span> },
    { key: 'packed', header: L.columns.packed, nowrap: true, render: (row) => <span>{formatBusinessDate(row.packDate)}</span> },
    {
      key: 'status',
      header: L.columns.status,
      nowrap: true,
      render: (row) => (row.status ? <StatusBadge status={row.status} /> : <span>{EMPTY_VALUE}</span>)
    }
  ];

  const shipmentColumns: TableColumn<ShipmentDto>[] = [
    { key: 'date', header: L.columns.date, nowrap: true, render: (row) => <span>{formatBusinessDate(row.dispatchDate)}</span> },
    { key: 'batch', header: L.columns.code, nowrap: true, render: (row) => <span className={coreStyles.monoCode}>{row.batchCode}</span> },
    { key: 'buyer', header: L.columns.buyer, render: (row) => <span>{row.buyerName || EMPTY_VALUE}</span> },
    {
      key: 'quantity',
      header: L.columns.quantity,
      numeric: true,
      render: (row) => <span>{row.quantity !== undefined ? formatQuantity(row.quantity, row.unit) : EMPTY_VALUE}</span>
    }
  ];

  // Wave 5: a batch with no source lot gets a one-line section
  if (lotQuery.isSuccess && !lotCode) {
    return <EmptySection title={L.heading} message={L.noLot} testId="batch-lot-section" />;
  }

  return (
    <section className={coreStyles.sectionCard} data-testid="batch-lot-section">
      <div className={coreStyles.sectionHeader}>
        <div>
          <h2 className={coreStyles.sectionTitle}>{L.heading}</h2>
          {lotCode ? <p className={coreStyles.sectionSubtitle}>{L.subtitle(lotCode)}</p> : null}
        </div>
        {lotCode && family ? (
          <span className={coreStyles.metaLabel} data-testid="lot-totals">
            {L.totals(family.totalProduced ?? 0, family.totalDispatched ?? 0)}
          </span>
        ) : null}
      </div>

      {lotQuery.isPending ? (
        <Skeleton label={L.loading} />
      ) : lotQuery.isError ? (
        <ErrorState
          title={L.loadFailed}
          description={lotQuery.error instanceof Error ? lotQuery.error.message : L.loadFailed}
          onRetry={() => void lotQuery.refetch()}
        />
      ) : (
        <>
          <h3 className={coreStyles.metaLabel}>{L.batchesHeading(batches.length)}</h3>
          <Table caption={L.batchesCaption} columns={batchColumns} data={batches} rowKey={(row) => row.id ?? row.batchCode ?? ''} />
          <h3 className={coreStyles.metaLabel}>{L.shipmentsHeading}</h3>
          {shipments.length === 0 ? (
            <p className={coreStyles.metaLabel} data-testid="lot-no-shipments">
              {L.noShipments}
            </p>
          ) : (
            <Table
              caption={L.shipmentsCaption}
              columns={shipmentColumns}
              data={shipments}
              rowKey={(row) => `${row.batchId}-${row.dispatchDate}-${row.buyerName}-${row.quantity}`}
            />
          )}
        </>
      )}
    </section>
  );
}
