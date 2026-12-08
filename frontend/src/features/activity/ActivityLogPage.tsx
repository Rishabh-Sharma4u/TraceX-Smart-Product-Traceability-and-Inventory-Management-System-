import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import coreStyles from '../core/core.module.css';
import batchStyles from '../batches/batches.module.css';
import styles from './activity.module.css';
import { ApiError } from '../../api/client';
import { fetchAuditLogs } from '../../api/endpoints';
import type { AuditLogEntryDto } from '../../api/types';
import {
  Button,
  DateRangeChip,
  Dialog,
  EmptyState,
  ErrorState,
  FilterChip,
  PageHeader,
  Pagination,
  Skeleton,
  Table,
  type TableColumn
} from '../../components/ui';
import { formatTimestamp } from '../../lib/dates';
import { EMPTY_VALUE } from '../../lib/format';
import { ACTIVITY_STRINGS as S, humanizeCode } from '../../strings/activity';

const PAGE_SIZES = [20, 50, 100];
const SEARCH_DELAY_MS = 300;

/** Formats one stored before/after value for display. */
export function formatChangeValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return S.noValue;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value);
}

function hasDetails(entry: AuditLogEntryDto): boolean {
  return Boolean(
    entry.reason || Object.keys(entry.before ?? {}).length > 0 || Object.keys(entry.after ?? {}).length > 0
  );
}

function RecordCell({ entry }: { entry: AuditLogEntryDto }) {
  const label = S.recordTypeLabel(entry.targetType);
  if (entry.targetType === 'BATCH' && entry.targetId) {
    return (
      <div className={styles.summary}>
        <span>{label}</span>
        <Link
          to={`/batches/${encodeURIComponent(entry.targetId)}`}
          className={coreStyles.codeLink}
          data-testid={`activity-record-link-${entry.id}`}
        >
          {S.openRecord}
        </Link>
      </div>
    );
  }
  return <span>{entry.targetType ? label : EMPTY_VALUE}</span>;
}

function ChangeDetails({ entry }: { entry: AuditLogEntryDto }) {
  const before = entry.before ?? {};
  const after = entry.after ?? {};
  const fields = Array.from(new Set([...Object.keys(before), ...Object.keys(after)]));
  return (
    <div data-testid="activity-details">
      {entry.reason ? (
        <div className={styles.reasonBlock}>
          <div className={coreStyles.metaLabel}>{S.reason}</div>
          <div className={coreStyles.metaValue}>{entry.reason}</div>
        </div>
      ) : null}
      {fields.length === 0 ? (
        <p className={coreStyles.metaLabel}>{S.noChanges}</p>
      ) : (
        <table className={styles.changeTable}>
          <thead>
            <tr>
              <th scope="col">{S.field}</th>
              <th scope="col">{S.before}</th>
              <th scope="col">{S.after}</th>
            </tr>
          </thead>
          <tbody>
            {fields.map((f) => (
              <tr key={f}>
                <th scope="row">{humanizeCode(f)}</th>
                <td>{f in before ? formatChangeValue(before[f]) : S.noValue}</td>
                <td>{f in after ? formatChangeValue(after[f]) : S.noValue}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

/** Admin-only, read-only view of the audit_logs collection (pick-list #31). */
export function ActivityLogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const action = searchParams.get('action') ?? '';
  const targetType = searchParams.get('record') ?? '';
  const actor = searchParams.get('person') ?? '';
  const from = searchParams.get('from') ?? '';
  const to = searchParams.get('to') ?? '';
  const [personDraft, setPersonDraft] = useState(actor);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(PAGE_SIZES[0]!);
  const [selected, setSelected] = useState<AuditLogEntryDto | null>(null);

  const updateParams = (changes: Record<string, string>) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setSearchParams(next, { replace: true });
    setPage(1);
  };

  // The person box searches after a short pause so each keystroke is not a request
  useEffect(() => {
    if (personDraft.trim() === actor) return undefined;
    const timer = window.setTimeout(() => updateParams({ person: personDraft.trim() }), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [personDraft]);

  const logsQuery = useQuery({
    queryKey: ['audit-logs', { page, limit, action, targetType, actor, from, to }],
    queryFn: () => fetchAuditLogs({ page, limit, action, targetType, actor, from, to }),
    placeholderData: keepPreviousData
  });

  const entries = logsQuery.data?.data ?? [];
  const total = logsQuery.data?.total ?? 0;
  const anyFilter = Boolean(action || targetType || actor || from || to);
  const actionOptions = (logsQuery.data?.actions ?? []).map((a) => ({ value: a, label: S.actionLabel(a) }));
  if (action && !actionOptions.some((o) => o.value === action)) {
    actionOptions.push({ value: action, label: S.actionLabel(action) });
  }

  const detailsButton = (entry: AuditLogEntryDto) =>
    hasDetails(entry) ? (
      <Button variant="secondary" size="sm" onClick={() => setSelected(entry)} data-testid={`activity-details-btn-${entry.id}`}>
        {S.showDetails}
      </Button>
    ) : (
      <span className={coreStyles.metaLabel}>{S.noDetails}</span>
    );

  const columns: TableColumn<AuditLogEntryDto>[] = [
    {
      key: 'createdAt',
      header: S.columns.when,
      nowrap: true,
      render: (row) => <span>{formatTimestamp(row.createdAt)}</span>
    },
    {
      key: 'actor',
      header: S.columns.who,
      nowrap: true,
      render: (row) => <span className={coreStyles.monoCode}>{row.actorUsername || S.system}</span>
    },
    {
      key: 'what',
      header: S.columns.what,
      render: (row) => (
        <div className={styles.summary}>
          <strong>{S.actionLabel(row.action)}</strong>
          {row.summary ? <span className={coreStyles.metaLabel}>{row.summary}</span> : null}
        </div>
      )
    },
    { key: 'record', header: S.columns.record, render: (row) => <RecordCell entry={row} /> },
    { key: 'details', header: S.columns.details, render: detailsButton }
  ];

  return (
    <div className={coreStyles.pageStack} data-testid="activity-log-page">
      <PageHeader
        title={S.title}
        subtitle={S.subtitle}
        meta={logsQuery.isSuccess ? <span className={batchStyles.countChip}>{S.count(total)}</span> : undefined}
        backdropKey="team"
        priority
      />

      <section className={batchStyles.toolbar} aria-label={S.filtersLabel}>
        <label className={batchStyles.searchBox}>
          <Search size={16} aria-hidden="true" />
          <span className="sr-only">{S.personLabel}</span>
          <input
            type="search"
            value={personDraft}
            onChange={(e) => setPersonDraft(e.target.value)}
            placeholder={S.personPlaceholder}
            data-testid="activity-filter-person"
          />
        </label>
        <FilterChip
          label={S.actionFilter}
          value={action}
          options={actionOptions}
          onChange={(v) => updateParams({ action: v })}
          testId="activity-filter-action"
        />
        <FilterChip
          label={S.recordFilter}
          value={targetType}
          options={S.recordTypes}
          onChange={(v) => updateParams({ record: v })}
          testId="activity-filter-record"
        />
        <DateRangeChip
          label={S.dateFilter}
          fromLabel={S.dateFrom}
          toLabel={S.dateTo}
          from={from}
          to={to}
          onApply={(f, t) => updateParams({ from: f, to: t })}
          testId="activity-filter-date"
        />
        {anyFilter ? (
          <button
            type="button"
            className={batchStyles.clearLink}
            onClick={() => {
              setPersonDraft('');
              updateParams({ action: '', record: '', person: '', from: '', to: '' });
            }}
            data-testid="activity-clear-filters"
          >
            {S.clearFilters}
          </button>
        ) : null}
      </section>

      {logsQuery.isPending ? (
        <div className={coreStyles.sectionCard} aria-busy="true">
          <Skeleton label={S.loading} />
        </div>
      ) : logsQuery.isError ? (
        <ErrorState
          title={S.errorTitle}
          description={logsQuery.error instanceof Error ? logsQuery.error.message : S.errorBody}
          requestId={logsQuery.error instanceof ApiError ? logsQuery.error.requestId : undefined}
          onRetry={() => void logsQuery.refetch()}
        />
      ) : entries.length === 0 ? (
        anyFilter ? (
          <EmptyState title={S.noMatchTitle} description={S.noMatchBody} />
        ) : (
          <EmptyState title={S.emptyTitle} description={S.emptyBody} />
        )
      ) : (
        <>
          <div className={coreStyles.desktopTableWrap}>
            <Table caption={S.caption} columns={columns} data={entries} rowKey={(row) => row.id ?? ''} />
          </div>
          <div className={coreStyles.mobileCardList}>
            {entries.map((row) => (
              <article key={row.id} className={coreStyles.itemCard} data-testid={`activity-mobile-card-${row.id}`}>
                <div className={coreStyles.itemCardHeader}>
                  <strong>{S.actionLabel(row.action)}</strong>
                  <span className={coreStyles.metaLabel}>{formatTimestamp(row.createdAt)}</span>
                </div>
                {row.summary ? <div>{row.summary}</div> : null}
                <div className={coreStyles.metaItem}>
                  <span className={coreStyles.metaLabel}>{S.columns.who}</span>
                  <span className={coreStyles.metaValue}>{row.actorUsername || S.system}</span>
                </div>
                <RecordCell entry={row} />
                {hasDetails(row) ? <div>{detailsButton(row)}</div> : null}
              </article>
            ))}
          </div>
          <Pagination
            page={page}
            pageSize={limit}
            totalItems={total}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setLimit(size);
              setPage(1);
            }}
            pageSizeOptions={PAGE_SIZES}
          />
        </>
      )}

      <Dialog
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={S.detailsTitle}
        description={selected ? `${S.actionLabel(selected.action)}, ${formatTimestamp(selected.createdAt)}` : ''}
        actions={
          <Button variant="secondary" onClick={() => setSelected(null)}>
            {S.close}
          </Button>
        }
      >
        {selected ? <ChangeDetails entry={selected} /> : null}
      </Dialog>
    </div>
  );
}
