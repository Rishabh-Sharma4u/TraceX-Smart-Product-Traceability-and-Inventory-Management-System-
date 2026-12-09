import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import styles from './notifications.module.css';
import { fetchDashboardSummary } from '../../api/endpoints';
import type { DashboardSummaryDto, UserSummaryDto } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { canViewAccessRequests, canViewBatches, canViewFefoQueue, canViewRecalls } from '../../auth/permissions.generated';
import { NOTIFICATION_STRINGS } from '../../strings/inbox';

const S = NOTIFICATION_STRINGS.openItems;

export interface OpenItem {
  id: 'requests' | 'expired' | 'held' | 'recalled';
  title: string;
  hint: string;
  link: string | null;
  /** Link text that says where it goes, so a list of links is not "Open, Open, Open" */
  linkLabel: string;
}

/**
 * Open work for the signed-in person, from the dashboard summary they can already read: pending access
 * requests (administrators only; the server sends no count to anyone else), expired batches, batches on
 * quality hold and batches held by a recall. Links only point to pages the role can open.
 */
export function openItemsOf(summary: DashboardSummaryDto | undefined, user: UserSummaryDto | null | undefined): OpenItem[] {
  if (!summary) return [];
  const items: OpenItem[] = [];
  const requests = summary.pendingAccessRequests ?? 0;
  if (requests > 0) {
    items.push({
      id: 'requests',
      title: S.requests(requests),
      hint: S.requestsHint(requests),
      link: canViewAccessRequests(user) ? '/team?tab=requests' : null,
      linkLabel: S.requestsLink
    });
  }
  const expired = summary.expired ?? 0;
  if (expired > 0) {
    items.push({
      id: 'expired',
      title: S.expired(expired),
      hint: S.expiredHint,
      link: canViewBatches(user) ? '/batches?status=EXPIRED' : null,
      linkLabel: S.expiredLink
    });
  }
  const blocked = summary.blockedFromQueue ?? [];
  const held = blocked.filter((b) => !b.recallHold);
  if (held.length > 0) {
    const first = held[0];
    const only = held.length === 1 && first?.id ? `/batches/${first.id}` : null;
    items.push({
      id: 'held',
      title: S.held(held.length),
      hint: S.heldHint,
      link: only ?? (canViewFefoQueue(user) ? '/fefo' : null),
      linkLabel: only ? S.heldLinkOne : S.heldLinkMany
    });
  }
  const recalled = blocked.length - held.length;
  if (recalled > 0) {
    items.push({
      id: 'recalled',
      title: S.recalled(recalled),
      hint: S.recalledHint,
      link: canViewRecalls(user) ? '/recalls' : null,
      linkLabel: S.recalledLink
    });
  }
  return items;
}

/** Open items for the signed-in person. Uses the dashboard's query, so the two pages share one answer. */
export function useOpenItems(): OpenItem[] {
  const { user } = useAuth();
  const summaryQuery = useQuery({ queryKey: ['dashboard', 'summary'], queryFn: fetchDashboardSummary });
  return openItemsOf(summaryQuery.data, user);
}

/** "Needs action" list above the 7-day notification feed (UI fix wave 6). Hidden when nothing is open. */
export function OpenItems({ items }: { items: OpenItem[] }) {
  if (items.length === 0) return null;

  return (
    <section aria-labelledby="open-items-heading" className={styles.group} data-testid="notifications-open-items">
      <h2 id="open-items-heading" className={styles.groupHeading}>
        {S.heading}
      </h2>
      <p className={styles.groupSubtitle}>{S.subtitle}</p>
      <ul className={styles.list}>
        {items.map((item) => (
          <li key={item.id} className={`${styles.item} ${styles.openItem}`} data-testid={`open-item-${item.id}`}>
            <span className={styles.openMark} aria-hidden="true" />
            <div className={styles.body}>
              <span className={styles.itemTitle}>{item.title}</span>
              <p className={styles.message}>{item.hint}</p>
              {item.link ? (
                <div className={styles.actions}>
                  <Link to={item.link} className={styles.open}>
                    {item.linkLabel}
                  </Link>
                </div>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
