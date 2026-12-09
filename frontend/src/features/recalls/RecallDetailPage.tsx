import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy } from 'lucide-react';
import coreStyles from '../core/core.module.css';
import styles from './recalls.module.css';
import { ApiError } from '../../api/client';
import { closeRecall, fetchRecall, markRecallContact } from '../../api/endpoints';
import type { RecallBatchDto, RecallDto, RecallShipmentDto } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { canCloseRecall, canMarkRecallContact } from '../../auth/permissions.generated';
import {
  Button,
  Dialog,
  ErrorState,
  Field,
  PageHeader,
  Skeleton,
  StatusBadge,
  Table,
  Textarea,
  useToast,
  type TableColumn
} from '../../components/ui';
import { formatBusinessDate, formatTimestamp } from '../../lib/dates';
import { EMPTY_VALUE, formatQuantity } from '../../lib/format';
import { RECALL_STRINGS as R } from '../../strings/recalls';

/** One recall: why, what is on hold, which buyers still need the notice, and the notice itself. */
export function RecallDetailPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();
  const [closeOpen, setCloseOpen] = useState(false);
  const [closeNote, setCloseNote] = useState('');
  const [savingShipment, setSavingShipment] = useState<string | null>(null);

  const recallQuery = useQuery({ queryKey: ['recall', id], queryFn: () => fetchRecall(id), enabled: Boolean(id) });
  const recall = recallQuery.data;
  const isOpen = recall?.status === 'OPEN';
  const allowContact = isOpen && canMarkRecallContact(user);
  const allowClose = isOpen && canCloseRecall(user);

  const refresh = async (updated: RecallDto) => {
    queryClient.setQueryData(['recall', id], updated);
    await queryClient.invalidateQueries({ queryKey: ['recalls'] });
  };

  const contactMutation = useMutation({
    mutationFn: ({ shipmentId, contacted }: { shipmentId: string; contacted: boolean }) => {
      setSavingShipment(shipmentId);
      return markRecallContact(id, shipmentId, contacted);
    },
    onSuccess: async (updated) => {
      setSavingShipment(null);
      await refresh(updated);
    },
    onError: (err) => {
      setSavingShipment(null);
      pushToast({ title: R.contactFailed, description: err instanceof Error ? err.message : undefined, variant: 'error' });
    }
  });

  const closeMutation = useMutation({
    mutationFn: () => closeRecall(id, closeNote.trim()),
    onSuccess: async (updated) => {
      await refresh(updated);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['batch'] }),
        queryClient.invalidateQueries({ queryKey: ['batches'] }),
        queryClient.invalidateQueries({ queryKey: ['fefo'] })
      ]);
      setCloseOpen(false);
      pushToast({ title: R.closedToast, variant: 'success' });
    },
    onError: (err) => {
      pushToast({ title: R.closeFailed, description: err instanceof Error ? err.message : undefined, variant: 'error' });
    }
  });

  const copyNotice = async () => {
    try {
      await navigator.clipboard.writeText(recall?.buyerNotice ?? '');
      pushToast({ title: R.copied, variant: 'success' });
    } catch {
      pushToast({ title: R.copyFailed, variant: 'error' });
    }
  };

  const batchColumns: TableColumn<RecallBatchDto>[] = [
    {
      key: 'code',
      header: R.batchColumns.code,
      nowrap: true,
      render: (row) => (
        <Link to={`/batches/${encodeURIComponent(row.batchId ?? '')}`} className={coreStyles.codeLink}>
          {row.batchCode}
        </Link>
      )
    },
    { key: 'packed', header: R.batchColumns.packed, nowrap: true, render: (row) => <span>{formatBusinessDate(row.packDate)}</span> },
    { key: 'expiry', header: R.batchColumns.expiry, nowrap: true, render: (row) => <span>{formatBusinessDate(row.expiryDate)}</span> },
    {
      key: 'quantity',
      header: R.batchColumns.shipped,
      numeric: true,
      render: (row) => (
        <span>
          {row.quantityDispatched ?? 0} / {formatQuantity(row.quantityProduced, row.unit)}
        </span>
      )
    },
    {
      key: 'hold',
      header: R.batchColumns.hold,
      render: (row) =>
        row.heldByThisRecall ? (
          <span>{recall?.status === 'OPEN' ? R.holdActive : R.holdReleased}</span>
        ) : (
          <span className={coreStyles.metaLabel}>{R.heldElsewhere}</span>
        )
    }
  ];

  const shipmentColumns: TableColumn<RecallShipmentDto>[] = [
    { key: 'buyer', header: R.shipmentColumns.buyer, render: (row) => <strong>{row.buyerName || EMPTY_VALUE}</strong> },
    { key: 'batch', header: R.shipmentColumns.batch, nowrap: true, render: (row) => <span className={coreStyles.monoCode}>{row.batchCode}</span> },
    { key: 'date', header: R.shipmentColumns.date, nowrap: true, render: (row) => <span>{formatBusinessDate(row.dispatchDate)}</span> },
    {
      key: 'quantity',
      header: R.shipmentColumns.quantity,
      numeric: true,
      render: (row) => <span>{row.quantity !== undefined ? formatQuantity(row.quantity, row.unit) : EMPTY_VALUE}</span>
    },
    {
      key: 'contacted',
      header: R.shipmentColumns.contacted,
      render: (row) => (
        <div className={styles.contactCell}>
          <label className={coreStyles.inlineRow}>
            <input
              type="checkbox"
              checked={Boolean(row.contacted)}
              disabled={!allowContact || savingShipment === row.id}
              onChange={(e) => contactMutation.mutate({ shipmentId: row.id ?? '', contacted: e.target.checked })}
              aria-label={R.markContacted(row.buyerName ?? '')}
              data-testid={`recall-contact-${row.id}`}
            />
            <span>{row.contacted ? R.yes : R.no}</span>
          </label>
          {row.contacted && row.contactedBy ? (
            <span className={coreStyles.metaLabel}>
              {R.contactedBy(row.contactedBy)}
              {row.contactedAt ? `, ${formatTimestamp(row.contactedAt)}` : ''}
            </span>
          ) : null}
        </div>
      )
    }
  ];

  if (recallQuery.isPending) {
    return (
      <div className={coreStyles.pageStack}>
        <div className={coreStyles.sectionCard} aria-busy="true">
          <Skeleton label={R.detailLoading} />
        </div>
      </div>
    );
  }
  if (recallQuery.isError || !recall) {
    return (
      <div className={coreStyles.pageStack}>
        <ErrorState
          title={R.detailError}
          description={recallQuery.error instanceof Error ? recallQuery.error.message : R.detailError}
          requestId={recallQuery.error instanceof ApiError ? recallQuery.error.requestId : undefined}
          onRetry={() => void recallQuery.refetch()}
        />
      </div>
    );
  }

  const shipments = recall.shipments ?? [];
  const provider = recall.noticeDraftedBy;

  return (
    <div className={coreStyles.pageStack} data-testid="recall-detail-page">
      <PageHeader
        title={recall.recallCode ?? ''}
        subtitle={`${recall.productName ?? ''} (${recall.sku ?? ''})`}
        breadcrumbs={[{ label: R.backToList, href: '/recalls' }, { label: recall.recallCode ?? id }]}
        meta={
          <span data-testid="recall-status">
            <StatusBadge status={isOpen ? 'pending' : 'approved'} labelOverride={R.status[recall.status ?? ''] ?? ''} />
          </span>
        }
        backdropKey="inspections"
        priority
        actions={
          allowClose ? (
            <Button variant="secondary" size="sm" onClick={() => setCloseOpen(true)} data-testid="recall-close-btn">
              {R.close}
            </Button>
          ) : null
        }
      />

      <section className={coreStyles.sectionCard}>
        <div className={styles.factGrid}>
          <div className={coreStyles.metaItem}>
            <span className={coreStyles.metaLabel}>{R.reasonHeading}</span>
            <span className={coreStyles.metaValue}>{recall.reasonLabel}</span>
            <span>{recall.reasonDetail}</span>
          </div>
          <div className={coreStyles.metaItem}>
            <span className={coreStyles.metaLabel}>{R.scopeLabel}</span>
            <span className={coreStyles.metaValue}>
              {recall.scope === 'LOT' ? R.scopeLot(recall.sourceLotCode ?? '') : R.scopeBatch(recall.startingBatchCode ?? '')}
            </span>
            <span className={coreStyles.metaLabel}>{R.totals(recall.totalProduced ?? 0, recall.totalDispatched ?? 0)}</span>
          </div>
          <div className={coreStyles.metaItem}>
            <span className={coreStyles.metaLabel}>{R.progressHeading}</span>
            <span className={coreStyles.metaValue} data-testid="recall-progress">
              {R.progress(recall.contactedCount ?? 0, shipments.length)}
            </span>
          </div>
          <div className={coreStyles.metaItem}>
            <span className={coreStyles.metaLabel}>{R.columns.started}</span>
            <span className={coreStyles.metaValue}>{R.startedBy(recall.startedBy ?? '', formatTimestamp(recall.startedAt))}</span>
            {recall.closedAt ? (
              <span className={coreStyles.metaLabel}>{R.closedBy(recall.closedBy ?? '', formatTimestamp(recall.closedAt))}</span>
            ) : null}
            {recall.closeNote ? <span data-testid="recall-close-note">{recall.closeNote}</span> : null}
          </div>
        </div>
      </section>

      <section className={coreStyles.sectionCard} data-testid="recall-shipments-section">
        <div className={coreStyles.sectionHeader}>
          <div>
            <h2 className={coreStyles.sectionTitle}>{R.shipmentsHeading}</h2>
            <p className={coreStyles.sectionSubtitle}>{R.shipmentsSubtitle}</p>
          </div>
        </div>
        {shipments.length === 0 ? (
          <p className={coreStyles.metaLabel}>{R.noShipments}</p>
        ) : (
          <Table caption={R.shipmentsCaption} columns={shipmentColumns} data={shipments} rowKey={(row) => row.id ?? ''} />
        )}
      </section>

      <section className={coreStyles.sectionCard} data-testid="recall-notice-section">
        <div className={coreStyles.sectionHeader}>
          <div>
            <h2 className={coreStyles.sectionTitle}>{R.noticeHeading}</h2>
            <p className={coreStyles.sectionSubtitle}>{provider && provider !== 'template' ? R.noticeAi(provider) : R.noticeTemplate}</p>
          </div>
          <Button variant="secondary" size="sm" leftIcon={<Copy size={14} />} onClick={() => void copyNotice()} data-testid="recall-copy-notice">
            {R.copyNotice}
          </Button>
        </div>
        <pre className={styles.notice} data-testid="recall-buyer-notice-text">
          {recall.buyerNotice}
        </pre>
        <h3 className={coreStyles.metaLabel}>{R.shopperHeading}</h3>
        <p className={styles.notice}>{recall.shopperMessage}</p>
        {!isOpen ? <p className={coreStyles.metaLabel}>{R.shopperClosed}</p> : null}
      </section>

      <section className={coreStyles.sectionCard} data-testid="recall-batches-section">
        <div className={coreStyles.sectionHeader}>
          <div>
            <h2 className={coreStyles.sectionTitle}>{R.batchesHeading}</h2>
            <p className={coreStyles.sectionSubtitle}>{R.batchesSubtitle}</p>
          </div>
        </div>
        <Table caption={R.batchesCaption} columns={batchColumns} data={recall.batches ?? []} rowKey={(row) => row.batchId ?? ''} />
      </section>

      <Dialog
        open={closeOpen}
        onClose={() => setCloseOpen(false)}
        title={R.closeTitle}
        description={R.closeDescription}
        actions={
          <>
            <Button variant="secondary" onClick={() => setCloseOpen(false)} disabled={closeMutation.isPending}>
              {R.cancel}
            </Button>
            <Button variant="primary" onClick={() => closeMutation.mutate()} isLoading={closeMutation.isPending} data-testid="recall-close-confirm">
              {R.closeConfirm}
            </Button>
          </>
        }
      >
        <Field label={R.closeNote}>
          <Textarea
            value={closeNote}
            onChange={(e) => setCloseNote(e.target.value)}
            placeholder={R.closeNotePlaceholder}
            rows={3}
            maxLength={1000}
            data-testid="recall-close-note-input"
          />
        </Field>
      </Dialog>
    </div>
  );
}
