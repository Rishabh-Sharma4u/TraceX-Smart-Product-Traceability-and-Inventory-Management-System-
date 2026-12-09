import type { CSSProperties } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlarmClock, CircleX, ClipboardCheck, Lock, Plus, RefreshCw, Truck, UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import styles from './dashboard.module.css';
import { ApiError } from '../../api/client';
import { fetchDashboardSummary, fetchFefoQueue } from '../../api/endpoints';
import type { BatchSummaryDto, DashboardSummaryDto } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { canCreateBatch, canCreateInspection, canViewFefoQueue, canViewInspections } from '../../auth/permissions.generated';
import {
  Button,
  ButtonLink,
  EmptyState,
  ErrorState,
  PageHeader,
  ShelfLifeRail,
  Skeleton,
  StatCard,
  StatusBadge,
  type StatusBadgeValue
} from '../../components/ui';
import { formatBusinessDate } from '../../lib/dates';
import { STATUS_STRINGS, expiryInWords } from '../../strings/status';
import { DASHBOARD_STRINGS as S } from '../../strings/dashboard';
import { waitingForInspection } from '../inspections/assignment';

type TierField = 'ready' | 'warning' | 'urgent' | 'expired' | 'exception';

/** Freshest to oldest, so the bar reads left to right like shelf life running out. */
const STOCK_SEGMENTS: readonly { tier: StatusBadgeValue; field: TierField; tone: string }[] = [
  { tier: 'READY', field: 'ready', tone: styles.segSuccess ?? '' },
  { tier: 'WARNING', field: 'warning', tone: styles.segWarning ?? '' },
  { tier: 'URGENT', field: 'urgent', tone: styles.segUrgent ?? '' },
  { tier: 'EXPIRED', field: 'expired', tone: styles.segDanger ?? '' },
  { tier: 'EXCEPTION', field: 'exception', tone: styles.segNeutral ?? '' }
];

const VERDICTS = ['PASSED', 'FLAGGED', 'FAILED', 'none'] as const;
const BLOCKED_CAP = 5;
const WAITING_CAP = 5;

/** Whose work goes first on the page. Managers keep the overview, so they get no role section. */
type RoleFocus = 'requests' | 'inspect' | 'ship' | null;

function roleFocusOf(role: string | undefined, superAdmin: boolean | undefined): RoleFocus {
  if (superAdmin || role === 'admin') return 'requests';
  if (role === 'quality-inspector') return 'inspect';
  if (role === 'dispatch-coordinator') return 'ship';
  return null;
}

/** "Next to dispatch": only batches that can ship, with a short line naming the held and recalled ones. */
function NextToDispatchPanel({
  summary,
  heading,
  mayViewQueue
}: {
  summary: DashboardSummaryDto | undefined;
  heading: string;
  mayViewQueue: boolean;
}) {
  const next = summary?.topExpiring ?? [];
  const blocked = summary?.blockedFromQueue ?? [];
  return (
    <section className={styles.panel} aria-labelledby="next-heading" data-testid="dashboard-top-expiring">
      <div className={styles.panelHead}>
        <div>
          <h2 id="next-heading" className={styles.panelTitle}>
            {heading}
          </h2>
          <p className={styles.panelSubtitle}>{S.nextSubtitle}</p>
        </div>
        {mayViewQueue ? (
          <Link to="/fefo" className={styles.textLink}>
            {S.openQueueShort}
          </Link>
        ) : null}
      </div>
      {next.length === 0 ? (
        <p className={styles.panelEmpty}>{S.nextEmpty}</p>
      ) : (
        <ol className={styles.nextList} data-testid="top-expiring-list">
          {next.map((item) => (
            <li key={item.id ?? item.batchCode} className={styles.nextItem} data-testid={`top-expiring-item-${item.batchCode}`}>
              <span className={styles.rank} aria-label={S.rankLabel(item.rank ?? 0)}>
                {item.rank}
              </span>
              <div className={styles.nextMain}>
                <div className={styles.nextTop}>
                  <Link to={`/batches/${item.id}`} className={styles.code}>
                    {item.batchCode}
                  </Link>
                  {item.status ? <StatusBadge status={item.status} /> : null}
                </div>
                <div className={styles.nextProduct}>
                  {item.productName} <span className={styles.muted}>{item.sku}</span>
                </div>
              </div>
              <ShelfLifeRail packDate={item.packDate} expiryDate={item.expiryDate} daysUntilExpiry={item.daysUntilExpiry} status={item.status} />
              <span className={styles.qty}>{S.quantity(item.quantityProduced, item.unit)}</span>
            </li>
          ))}
        </ol>
      )}
      {blocked.length > 0 ? (
        <p className={styles.blocked} data-testid="dashboard-blocked">
          <Lock size={14} aria-hidden="true" className={styles.blockedIcon} />
          <span>
            <strong>{S.blockedLabel}:</strong>{' '}
            {blocked.slice(0, BLOCKED_CAP).map((b, i, shown) => (
              <span key={b.id ?? b.batchCode} data-testid={`dashboard-blocked-${b.batchCode}`}>
                <Link to={`/batches/${b.id}`} className={styles.code}>
                  {b.batchCode}
                </Link>{' '}
                {b.recallHold ? S.blockedRecall : S.blockedOnHold}
                {i < shown.length - 1 ? ', ' : ''}
              </span>
            ))}
            {blocked.length > BLOCKED_CAP ? ` ${S.blockedMore(blocked.length - BLOCKED_CAP)}` : null}
          </span>
        </p>
      ) : null}
    </section>
  );
}

/** Quality inspectors: what they should inspect next, from the dispatch queue order. */
function WaitingForInspectionPanel({ userId, mayInspect }: { userId: string | undefined; mayInspect: boolean }) {
  // Same key as the dispatch queue page with no filters, so both share one cached copy
  const fefoQuery = useQuery({
    queryKey: ['fefo', { sku: '', category: '' }],
    queryFn: () => fetchFefoQueue({})
  });
  const { mine, open } = waitingForInspection(fefoQuery.data?.queue ?? [], userId);
  const rows: { batch: BatchSummaryDto; assigned: boolean }[] = [
    ...mine.map((batch) => ({ batch, assigned: true })),
    ...open.map((batch) => ({ batch, assigned: false }))
  ];
  const hidden = rows.length - WAITING_CAP;

  return (
    <section className={styles.panel} aria-labelledby="role-heading" data-testid="dashboard-waiting-inspection">
      <div className={styles.panelHead}>
        <div>
          <h2 id="role-heading" className={styles.panelTitle}>
            {S.inspector.heading}
          </h2>
          <p className={styles.panelSubtitle}>{S.inspector.subtitle}</p>
        </div>
        <Link to="/inspections" className={styles.textLink}>
          <ClipboardCheck size={14} aria-hidden="true" /> {S.inspector.open}
        </Link>
      </div>
      {fefoQuery.isPending ? (
        <Skeleton label={S.inspector.loading} />
      ) : fefoQuery.isError ? (
        <p className={styles.panelEmpty} role="status">
          {S.inspector.error}
        </p>
      ) : rows.length === 0 ? (
        <p className={styles.panelEmpty}>{S.inspector.empty}</p>
      ) : (
        <>
          <p className={styles.panelEmpty} data-testid="waiting-inspection-counts">
            {S.inspector.counts(mine.length, open.length)}
          </p>
          <ul className={styles.waitList}>
            {rows.slice(0, WAITING_CAP).map(({ batch, assigned }) => (
              <li key={batch.id ?? batch.batchCode} className={styles.waitItem} data-testid={`waiting-inspection-${batch.batchCode}`}>
                <div className={styles.nextMain}>
                  <div className={styles.nextTop}>
                    <Link to={`/batches/${batch.id}`} className={styles.code}>
                      {batch.batchCode}
                    </Link>
                    <span className={assigned ? styles.tagMine : styles.tagOpen}>
                      {assigned ? S.inspector.assignedToYou : S.inspector.notAssigned}
                    </span>
                  </div>
                  <div className={styles.nextProduct}>
                    {batch.productName} <span className={styles.muted}>{expiryInWords(batch.daysUntilExpiry, batch.status)}</span>
                  </div>
                </div>
                {mayInspect && batch.id ? (
                  <ButtonLink
                    to={`/inspections?inspect=${encodeURIComponent(batch.id)}`}
                    variant={assigned ? 'primary' : 'secondary'}
                    size="sm"
                    leftIcon={<ClipboardCheck size={14} aria-hidden="true" />}
                    aria-label={S.inspector.inspectLabel(batch.batchCode ?? '')}
                  >
                    {S.inspector.inspect}
                  </ButtonLink>
                ) : null}
              </li>
            ))}
          </ul>
          {hidden > 0 ? <p className={styles.muted}>{S.inspector.more(hidden)}</p> : null}
        </>
      )}
    </section>
  );
}

/** Administrators: people waiting for an account. */
function AccessRequestsPanel({ count }: { count: number }) {
  return (
    <section className={styles.panel} aria-labelledby="role-heading" data-testid="dashboard-role-requests">
      <div className={styles.panelHead}>
        <div>
          <h2 id="role-heading" className={styles.panelTitle}>
            {S.admin.heading}
          </h2>
          <p className={styles.panelSubtitle}>{S.admin.subtitle}</p>
        </div>
      </div>
      <div className={styles.requestRow}>
        <UserPlus size={18} aria-hidden="true" className={styles.requestIcon} />
        <p className={styles.requestText}>
          <span className={styles.requestCount} data-testid="pending-requests-count">
            {count}
          </span>{' '}
          {S.admin.waiting(count)}
        </p>
        <ButtonLink
          to="/team?tab=requests"
          variant={count > 0 ? 'primary' : 'secondary'}
          size="sm"
          data-testid="dashboard-pending-requests"
        >
          {S.admin.review}
        </ButtonLink>
      </div>
    </section>
  );
}

export function DashboardPage() {
  const { user, refreshSession } = useAuth();
  const summaryQuery = useQuery({
    queryKey: ['dashboard', 'summary'],
    queryFn: fetchDashboardSummary
  });

  const summary = summaryQuery.data;
  const totalActive = summary?.totalActive ?? 0;
  const totalAll = totalActive + (summary?.dispatched ?? 0);
  const mayCreate = canCreateBatch(user);
  const mayViewQueue = canViewFefoQueue(user);
  const focus = roleFocusOf(user?.role, user?.superAdmin);
  const pendingRequests = summary?.pendingAccessRequests;
  const showRequestsPanel = focus === 'requests' && pendingRequests !== null && pendingRequests !== undefined;

  const roleSection =
    focus === 'inspect' ? (
      <WaitingForInspectionPanel userId={user?.id} mayInspect={canCreateInspection(user)} />
    ) : focus === 'ship' ? (
      <NextToDispatchPanel summary={summary} heading={S.readyHeading} mayViewQueue={mayViewQueue} />
    ) : showRequestsPanel ? (
      <AccessRequestsPanel count={pendingRequests} />
    ) : null;

  const sidePanels = (
    <>
      <section className={styles.panel} aria-labelledby="stock-heading">
        <div className={styles.panelHead}>
          <div>
            <h2 id="stock-heading" className={styles.panelTitle}>
              {S.stockHeading}
            </h2>
            <p className={styles.panelSubtitle}>
              {S.stockActive(totalActive)}, {S.stockDispatched(summary?.dispatched ?? 0)} (
              <span data-testid="stock-dispatched-today">{S.stockDispatchedToday(summary?.dispatchedToday ?? 0)}</span>)
            </p>
          </div>
        </div>
        <div className={styles.stockBar} role="img" aria-label={S.stockLabel(totalActive)}>
          {STOCK_SEGMENTS.map((seg) => {
            const count = summary?.[seg.field] ?? 0;
            if (count === 0 || totalActive === 0) return null;
            const segStyle = { '--seg': `${(count / totalActive) * 100}%` } as CSSProperties;
            return <span key={seg.tier} className={`${styles.stockSeg} ${seg.tone}`} style={segStyle} />;
          })}
        </div>
        <ul className={styles.legend}>
          {[...STOCK_SEGMENTS, { tier: 'DISPATCHED' as StatusBadgeValue, field: 'dispatched' as const, tone: styles.segInfo ?? '' }].map((seg) => (
            <li key={seg.tier}>
              <Link to={`/batches?status=${encodeURIComponent(seg.tier)}`} className={styles.legendItem} data-testid={`dashboard-metric-${seg.tier}`}>
                <span className={`${styles.legendSwatch} ${seg.tone}`} aria-hidden="true" />
                <span className={styles.legendLabel}>{STATUS_STRINGS[seg.tier as keyof typeof STATUS_STRINGS]}</span>
                <span className={styles.legendCount} data-testid={`dashboard-count-${seg.tier}`}>
                  {summary?.[seg.field] ?? 0}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.panel} aria-labelledby="inspections-heading" data-testid="dashboard-verdict-summary">
        <div className={styles.panelHead}>
          <div>
            <h2 id="inspections-heading" className={styles.panelTitle}>
              {S.inspectionsHeading}
            </h2>
            <p className={styles.panelSubtitle}>{S.inspectionsSubtitle}</p>
          </div>
          {canViewInspections(user) ? (
            <Link to="/inspections" className={styles.textLink}>
              <ClipboardCheck size={14} aria-hidden="true" /> {S.openInspections}
            </Link>
          ) : null}
        </div>
        <dl className={styles.verdicts}>
          {VERDICTS.map((v) => (
            <div key={v} className={styles.verdict}>
              <dt>{S.verdicts[v]}</dt>
              <dd data-testid={`verdict-count-${v}`}>{summary?.inspectionVerdicts?.[v] ?? 0}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );

  return (
    <div className={styles.page} data-testid="dashboard-page">
      <PageHeader
        title={S.title}
        subtitle={summary?.businessDate ? S.asOf(formatBusinessDate(summary.businessDate)) : S.asOfPending}
        backdropKey="dashboard"
        bannerSize="full"
        priority
        actions={
          <>
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<RefreshCw size={15} />}
              onClick={() => {
                void refreshSession();
                void summaryQuery.refetch();
              }}
              data-testid="verify-session-btn"
            >
              {S.refresh}
            </Button>
            {mayViewQueue ? (
              <ButtonLink to="/fefo" variant={mayCreate ? 'secondary' : 'primary'} size="sm" leftIcon={<Truck size={15} aria-hidden="true" />}>
                {S.openQueue}
              </ButtonLink>
            ) : null}
            {mayCreate ? (
              <ButtonLink to="/batches/new" variant="primary" size="sm" leftIcon={<Plus size={15} aria-hidden="true" />}>
                {S.createBatch}
              </ButtonLink>
            ) : null}
          </>
        }
      />

      {summaryQuery.isPending ? (
        <div className={styles.loadingGrid} aria-busy="true">
          <Skeleton label={S.loading} className={styles.skeletonTile} />
          {[1, 2, 3].map((n) => (
            <span key={n} aria-hidden="true" className={styles.skeletonTile} />
          ))}
        </div>
      ) : summaryQuery.isError ? (
        <ErrorState
          title={S.errorTitle}
          description={summaryQuery.error instanceof ApiError ? summaryQuery.error.message : S.errorBody}
          requestId={summaryQuery.error instanceof ApiError ? summaryQuery.error.requestId : undefined}
          onRetry={() => void summaryQuery.refetch()}
        />
      ) : totalAll === 0 ? (
        <EmptyState
          title={S.emptyTitle}
          description={mayCreate ? S.emptyCanCreate : S.emptyCannotCreate}
          action={
            mayCreate ? (
              <ButtonLink to="/batches/new" variant="primary" leftIcon={<Plus size={15} aria-hidden="true" />}>
                {S.createBatch}
              </ButtonLink>
            ) : undefined
          }
        />
      ) : (
        <div className={styles.page} data-testid="dashboard-summary-ready">
          {roleSection}

          <section aria-labelledby="needs-action-heading">
            <h2 id="needs-action-heading" className={styles.sectionHeading}>
              {S.needsActionHeading}
            </h2>
            <div className={styles.actionGrid}>
              <StatCard
                label={S.tiles.expired.label}
                icon={<CircleX size={16} aria-hidden="true" />}
                value={summary?.expired}
                context={S.tiles.expired.context}
                tone="danger"
                to="/batches?status=EXPIRED"
                testId="action-expired"
              />
              <StatCard
                label={S.tiles.urgent.label}
                icon={<AlarmClock size={16} aria-hidden="true" />}
                value={summary?.urgent}
                context={S.tiles.urgent.context}
                tone="urgent"
                to="/batches?status=URGENT"
                testId="action-urgent"
              />
              <StatCard
                label={S.tiles.hold.label}
                icon={<Lock size={16} aria-hidden="true" />}
                value={summary?.inspectionVerdicts?.FAILED}
                context={S.tiles.hold.context}
                tone="hold"
                to={canViewInspections(user) ? '/inspections?verdict=FAILED' : undefined}
                testId="action-hold"
              />
              {pendingRequests !== null && pendingRequests !== undefined && !showRequestsPanel ? (
                <StatCard
                  label={S.tiles.requests.label}
                  icon={<UserPlus size={16} aria-hidden="true" />}
                  value={pendingRequests}
                  context={S.tiles.requests.context}
                  tone="info"
                  to="/team?tab=requests"
                  testId="dashboard-pending-requests"
                  valueTestId="pending-requests-count"
                />
              ) : null}
            </div>
          </section>

          {focus === 'ship' ? (
            <div className={styles.sideRow}>{sidePanels}</div>
          ) : (
            <div className={styles.columns}>
              <NextToDispatchPanel summary={summary} heading={S.nextHeading} mayViewQueue={mayViewQueue} />
              <div className={styles.sideColumn}>{sidePanels}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
