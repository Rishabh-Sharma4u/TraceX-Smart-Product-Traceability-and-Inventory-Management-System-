import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ShieldAlert } from 'lucide-react';
import coreStyles from '../core/core.module.css';
import { ApiError } from '../../api/client';
import { fetchRecalls } from '../../api/endpoints';
import type { BatchSummaryDto, RecallSummaryDto } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { canStartRecall } from '../../auth/permissions.generated';
import { Button, EmptyState, ErrorState, PageHeader, Skeleton, StatusBadge, Table, Tabs, type TableColumn } from '../../components/ui';
import { formatTimestamp } from '../../lib/dates';
import { RECALL_STRINGS as R } from '../../strings/recalls';
import { PickRecallBatchDialog } from './PickRecallBatchDialog';
import { StartRecallDialog } from './StartRecallDialog';

/** Recall centre list (pick-list #7): open recalls first tab, closed ones kept as a record. */
export function RecallsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const mayStart = canStartRecall(user);
  const [pickOpen, setPickOpen] = useState(false);
  const [chosen, setChosen] = useState<BatchSummaryDto | null>(null);
  const tab: 'OPEN' | 'CLOSED' = searchParams.get('status') === 'closed' ? 'CLOSED' : 'OPEN';

  const openQuery = useQuery({ queryKey: ['recalls', 'OPEN'], queryFn: () => fetchRecalls('OPEN') });
  const closedQuery = useQuery({ queryKey: ['recalls', 'CLOSED'], queryFn: () => fetchRecalls('CLOSED') });
  const query = tab === 'OPEN' ? openQuery : closedQuery;
  const rows = query.data ?? [];

  const columns: TableColumn<RecallSummaryDto>[] = [
    {
      key: 'code',
      header: R.columns.code,
      nowrap: true,
      render: (row) => (
        <Link to={`/recalls/${encodeURIComponent(row.id ?? '')}`} className={coreStyles.codeLink} data-testid={`recall-link-${row.recallCode}`}>
          {row.recallCode}
        </Link>
      )
    },
    {
      key: 'product',
      header: R.columns.product,
      render: (row) => (
        <div>
          <div>
            <strong>{row.productName}</strong>
          </div>
          <div className={coreStyles.metaLabel}>{row.sku}</div>
        </div>
      )
    },
    { key: 'reason', header: R.columns.reason, render: (row) => <span>{row.reasonLabel}</span> },
    { key: 'batches', header: R.columns.batches, nowrap: true, render: (row) => <span>{R.batchCount(row.batchCount ?? 0)}</span> },
    {
      key: 'buyers',
      header: R.columns.buyers,
      nowrap: true,
      render: (row) => <span data-testid={`recall-contacted-${row.recallCode}`}>{R.contacted(row.contactedCount ?? 0, row.shipmentCount ?? 0)}</span>
    },
    {
      key: 'started',
      header: R.columns.started,
      render: (row) => (
        <div>
          <div>{formatTimestamp(row.startedAt)}</div>
          <div className={coreStyles.metaLabel}>{row.startedBy}</div>
        </div>
      )
    }
  ];

  return (
    <div className={coreStyles.pageStack} data-testid="recalls-page">
      <PageHeader
        title={R.title}
        subtitle={R.subtitle}
        backdropKey="inspections"
        priority
        actions={
          mayStart ? (
            <Button variant="danger" leftIcon={<ShieldAlert size={16} />} onClick={() => setPickOpen(true)} data-testid="recalls-start-btn">
              {R.start}
            </Button>
          ) : undefined
        }
      />

      <Tabs
        label={R.tabsLabel}
        idPrefix="recalls"
        selectedId={tab === 'OPEN' ? 'open' : 'closed'}
        onSelect={(id) => setSearchParams(id === 'closed' ? { status: 'closed' } : {}, { replace: true })}
        tabs={[
          { id: 'open', label: R.tabs.open, count: openQuery.data?.length, testId: 'recalls-tab-open' },
          { id: 'closed', label: R.tabs.closed, count: closedQuery.data?.length, testId: 'recalls-tab-closed' }
        ]}
      />

      <div id={`recalls-panel-${tab === 'OPEN' ? 'open' : 'closed'}`} role="tabpanel" aria-labelledby={`recalls-tab-${tab === 'OPEN' ? 'open' : 'closed'}`}>
        {query.isPending ? (
          <div className={coreStyles.sectionCard} aria-busy="true">
            <Skeleton label={R.loading} />
          </div>
        ) : query.isError ? (
          <ErrorState
            title={R.errorTitle}
            description={query.error instanceof Error ? query.error.message : R.errorTitle}
            requestId={query.error instanceof ApiError ? query.error.requestId : undefined}
            onRetry={() => void query.refetch()}
          />
        ) : rows.length === 0 ? (
          tab === 'OPEN' ? (
            <EmptyState title={R.emptyOpenTitle} description={mayStart ? R.emptyOpenBody : R.emptyOpenBodyViewOnly} />
          ) : (
            <EmptyState title={R.emptyClosedTitle} description={R.emptyClosedBody} />
          )
        ) : (
          <>
            <div className={coreStyles.desktopTableWrap}>
              <Table caption={R.caption} columns={columns} data={rows} rowKey={(row) => row.id ?? ''} />
            </div>
            <div className={coreStyles.mobileCardList}>
              {rows.map((row) => (
                <article key={row.id} className={coreStyles.itemCard} data-testid={`recall-mobile-card-${row.recallCode}`}>
                  <div className={coreStyles.itemCardHeader}>
                    <Link to={`/recalls/${encodeURIComponent(row.id ?? '')}`} className={coreStyles.codeLink}>
                      {row.recallCode}
                    </Link>
                    <StatusBadge status={row.status === 'OPEN' ? 'pending' : 'approved'} labelOverride={R.status[row.status ?? ''] ?? ''} />
                  </div>
                  <div>
                    <strong>{row.productName}</strong> ({row.sku})
                  </div>
                  <div className={coreStyles.metaLabel}>{row.reasonLabel}</div>
                  <div className={coreStyles.metaItem}>
                    <span className={coreStyles.metaLabel}>{R.columns.buyers}</span>
                    <span className={coreStyles.metaValue}>{R.contacted(row.contactedCount ?? 0, row.shipmentCount ?? 0)}</span>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </div>

      {mayStart ? (
        <PickRecallBatchDialog
          open={pickOpen}
          onClose={() => setPickOpen(false)}
          onPick={(batch) => {
            setPickOpen(false);
            setChosen(batch);
          }}
        />
      ) : null}
      {mayStart && chosen ? <StartRecallDialog key={chosen.id} open onClose={() => setChosen(null)} batch={chosen} /> : null}
    </div>
  );
}
