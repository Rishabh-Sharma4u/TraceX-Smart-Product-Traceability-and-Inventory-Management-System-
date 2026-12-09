import { formatQuantity } from '../lib/format';
/** Dashboard copy (DESIGN.md §5, §6.2). The page answers: what needs action today, and what ships next. */
export const DASHBOARD_STRINGS = {
  title: 'Today',
  asOf: (date: string) => `Stock as of ${date}`,
  asOfPending: 'Stock, inspections and the dispatch queue',
  refresh: 'Refresh',
  createBatch: 'Create batch',
  openQueue: 'Open dispatch queue',
  needsActionHeading: 'Needs action',
  tiles: {
    expired: { label: 'Expired', context: 'Cannot be dispatched. Archive or correct them.' },
    urgent: { label: 'Expiring in 7 days', context: 'Dispatch these first.' },
    hold: { label: 'On hold', context: 'Latest inspection failed. Re-inspect to release.' },
    requests: { label: 'Access requests', context: 'Waiting for an administrator.' }
  },
  /** The first section is the signed-in person's own work (audit row "role-blind dashboard"). */
  admin: {
    heading: 'Access requests',
    subtitle: 'People waiting for an account. Approve or reject each request on the Team page.',
    waiting: (n: number) => (n === 1 ? 'request is waiting' : 'requests are waiting'),
    review: 'Review requests'
  },
  inspector: {
    heading: 'Waiting for inspection',
    subtitle: 'Batches assigned to you come first, then batches nobody has inspected yet. Soonest expiry first.',
    counts: (mine: number, open: number) => `${mine} assigned to you, ${open} not assigned`,
    assignedToYou: 'Assigned to you',
    notAssigned: 'Not assigned',
    inspect: 'Inspect',
    inspectLabel: (code: string) => `Inspect ${code}`,
    empty: 'Nothing is waiting for inspection.',
    more: (n: number) => `${n} more on the Inspections page`,
    open: 'Open inspections',
    loading: 'Loading batches waiting for inspection',
    error: 'Could not load the batches waiting for inspection. Refresh to try again.'
  },
  readyHeading: 'Ready to ship',
  blockedLabel: 'Blocked',
  blockedOnHold: 'on hold',
  blockedRecall: 'under recall',
  blockedMore: (n: number) => `and ${n} more`,
  stockHeading: 'Stock by freshness',
  stockLabel: (active: number) => `${active} active ${active === 1 ? 'batch' : 'batches'} by freshness`,
  stockActive: (active: number) => `${active} active ${active === 1 ? 'batch' : 'batches'}`,
  stockDispatched: (n: number) => `${n} dispatched`,
  stockDispatchedToday: (n: number) => `${n} today`,
  nextHeading: 'Next to dispatch',
  nextSubtitle: 'The five batches the dispatch queue will ship first. Held and recalled batches are left out.',
  nextEmpty: 'Nothing to dispatch. Every active batch is expired, held, recalled or already shipped.',
  rankLabel: (rank: number) => `Position ${rank}`,
  openQueueShort: 'Open queue',
  quantity: (qty: number | undefined, unit: string | undefined) => formatQuantity(qty, unit),
  inspectionsHeading: 'Latest inspections',
  inspectionsSubtitle: 'Verdict of the latest inspection on each batch.',
  openInspections: 'Open inspections',
  verdicts: {
    PASSED: 'Passed',
    FLAGGED: 'Flagged',
    FAILED: 'Failed (on hold)',
    none: 'Not inspected'
  },
  emptyTitle: 'No batches yet',
  emptyCanCreate: 'Create the first batch to start tracking freshness and the dispatch queue.',
  emptyCannotCreate: 'A factory manager or an administrator creates batches. They will show up here.',
  errorTitle: "Could not load today's summary",
  errorBody: 'Check your connection and try again.',
  loading: 'Loading dashboard summary'
} as const;
