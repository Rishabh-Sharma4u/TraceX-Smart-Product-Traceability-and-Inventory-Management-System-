import { EMPTY_VALUE } from '../lib/format';
/**
 * Status labels shown on badges (DESIGN.md §3.2). Sentence case; internal enum names
 * such as URGENT or WARNING never reach the screen.
 */
export const STATUS_STRINGS = {
  READY: 'Fresh',
  WARNING: 'Expiring',
  URGENT: 'Expiring soon',
  EXPIRED: 'Expired',
  DISPATCHED: 'Dispatched',
  EXCEPTION: 'Missing expiry',
  ON_HOLD: 'On hold',
  PASSED: 'Passed',
  FLAGGED: 'Flagged',
  FAILED: 'Failed',
  NOT_INSPECTED: 'Not inspected',
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
  active: 'Active',
  inactive: 'Inactive',
  deleted: 'Deleted',
  ARCHIVED: 'Archived'
} as const;

/**
 * Tooltip on a badge that says what the status means (UI fix wave 6), so "Expiring" and
 * "Expiring soon" are told apart by their window as well as their colour and icon.
 */
export const STATUS_HINTS: Partial<Record<keyof typeof STATUS_STRINGS, string>> = {
  READY: 'More than 30 days of shelf life left',
  WARNING: '8 to 30 days of shelf life left',
  URGENT: '7 days or fewer of shelf life left',
  EXPIRED: 'Past its best-before date. Do not ship.',
  ON_HOLD: 'The latest inspection failed. It cannot be dispatched.',
  FAILED: 'Failed inspection. The batch is on hold.',
  EXCEPTION: 'No best-before date recorded'
};

/** Shelf-life rail text (DESIGN.md §4, ShelfLifeRail). */
export const RAIL_STRINGS = {
  daysLeft: (days: number) => (days === 1 ? '1 day left' : `${days} days left`),
  expiresToday: 'Expires today',
  expiredAgo: (days: number) => (days === 1 ? 'Expired 1 day ago' : `Expired ${days} days ago`),
  dispatched: 'Dispatched',
  noExpiry: 'No expiry date',
  ariaLabel: (percentLeft: number, text: string) => `Shelf life ${percentLeft}% left, ${text}`
} as const;

/**
 * Days to the best-before date in plain words ("12 days left", "Expires today", "Expired 3 days ago").
 * The day count and status come from the server; this only picks the wording (UI fix wave 2).
 */
export function expiryInWords(days: number | null | undefined, status?: string | null): string {
  if (days === null || days === undefined) return EMPTY_VALUE;
  if (status === 'EXPIRED' || days < 0) return RAIL_STRINGS.expiredAgo(Math.abs(days));
  if (days === 0) return RAIL_STRINGS.expiresToday;
  return RAIL_STRINGS.daysLeft(days);
}
