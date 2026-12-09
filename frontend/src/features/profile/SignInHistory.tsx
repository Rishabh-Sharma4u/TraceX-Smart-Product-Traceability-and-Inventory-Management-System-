import { useQuery } from '@tanstack/react-query';
import coreStyles from '../core/core.module.css';
import { fetchMyLoginHistory } from '../../api/endpoints';
import type { LoginEventDto } from '../../api/types';
import { ErrorState, Skeleton, Table, type TableColumn } from '../../components/ui';
import { formatTimestamp } from '../../lib/dates';
import { EMPTY_VALUE } from '../../lib/format';
import { PROFILE_SIGN_IN_STRINGS as S } from '../../strings/profile';

/** The server records unparsed user agents as "Other"; say so plainly (AUDIT §3.10). */
function known(value: string | undefined, fallback: string): string {
  return !value || value === 'Other' ? fallback : value;
}

const columns: TableColumn<LoginEventDto>[] = [
  {
    key: 'createdAt',
    header: S.columns.when,
    nowrap: true,
    render: (row) => <span data-testid="login-history-time">{formatTimestamp(row.createdAt)}</span>
  },
  { key: 'browser', header: S.columns.browser, render: (row) => <span>{known(row.browser, S.unknownBrowser)}</span> },
  { key: 'os', header: S.columns.os, render: (row) => <span>{known(row.os, S.unknownSystem)}</span> },
  { key: 'device', header: S.columns.device, render: (row) => <span>{known(row.device, EMPTY_VALUE)}</span> }
];

/**
 * The person's own sign-ins from the last 30 days (Phase 9). Moved from Settings to Profile in UI fix
 * wave 6 so it sits next to Sign out everywhere; a table on wide screens and cards on phones.
 */
export function SignInHistory() {
  const query = useQuery({ queryKey: ['auth', 'login-history'], queryFn: fetchMyLoginHistory });
  const rows = query.data ?? [];

  if (query.isLoading) return <Skeleton label={S.loading} />;
  if (query.isError) {
    return (
      <ErrorState
        title={S.errorTitle}
        description={query.error instanceof Error ? query.error.message : S.errorBody}
        onRetry={() => void query.refetch()}
      />
    );
  }

  return (
    <div data-testid="profile-login-history">
      <div className={coreStyles.sectionHeader}>
        <div>
          <h3 className={coreStyles.sectionTitle}>{S.heading}</h3>
          <p className={coreStyles.sectionSubtitle}>{S.subtitle}</p>
        </div>
      </div>
      <div className={coreStyles.desktopTableWrap}>
        <Table caption={S.heading} columns={columns} data={rows} rowKey={(row) => row.id ?? `${row.createdAt}`} emptyTitle={S.empty} />
      </div>
      <div className={coreStyles.mobileCardList}>
        {rows.length === 0 ? (
          <p className={coreStyles.sectionSubtitle}>{S.empty}</p>
        ) : (
          rows.map((row) => (
            <article key={row.id ?? row.createdAt} className={coreStyles.itemCard}>
              <strong>{formatTimestamp(row.createdAt)}</strong>
              <span>
                {known(row.browser, S.unknownBrowser)}, {known(row.os, S.unknownSystem)}
              </span>
              <span className={coreStyles.metaLabel}>{known(row.device, EMPTY_VALUE)}</span>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
