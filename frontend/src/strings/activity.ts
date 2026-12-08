/** Copy for the admin activity log (pick-list #31) and the lot family panel (pick-list #22). */
export const ACTIVITY_STRINGS = {
  title: 'Activity log',
  subtitle: 'Who changed what, newest first. Entries cannot be edited or removed.',
  count: (n: number) => (n === 1 ? '1 entry' : `${n} entries`),
  filtersLabel: 'Activity filters',
  personLabel: 'Filter by person',
  personPlaceholder: 'Search by username',
  actionFilter: 'Action',
  recordFilter: 'Record type',
  dateFilter: 'Date',
  dateFrom: 'From',
  dateTo: 'To',
  clearFilters: 'Clear filters',
  loading: 'Loading activity',
  errorTitle: 'Could not load the activity log',
  errorBody: 'Try again in a moment.',
  emptyTitle: 'No activity yet',
  emptyBody: 'Changes to batches, products and accounts are listed here as they happen.',
  noMatchTitle: 'No entries match these filters',
  noMatchBody: 'Clear a filter or pick a wider date range.',
  caption: 'Activity log entries',
  columns: {
    when: 'When',
    who: 'Who',
    what: 'What happened',
    record: 'Record',
    details: 'Details'
  },
  system: 'System',
  showDetails: 'View changes',
  detailsTitle: 'Change details',
  close: 'Close',
  reason: 'Reason',
  before: 'Before',
  after: 'After',
  field: 'Field',
  noValue: 'Not set',
  noDetails: 'None',
  noChanges: 'This entry has no recorded field changes.',
  openRecord: 'Open batch',
  recordTypes: [
    { value: 'BATCH', label: 'Batch' },
    { value: 'PRODUCT', label: 'Product' },
    { value: 'USER', label: 'User' },
    { value: 'ACCESS_REQUEST', label: 'Access request' }
  ],
  recordTypeLabel: (value: string | undefined): string =>
    ACTIVITY_RECORD_LABELS[value ?? ''] ?? humanizeCode(value ?? ''),
  actionLabel: (value: string | undefined): string => humanizeCode(value ?? '')
} as const;

const ACTIVITY_RECORD_LABELS: Record<string, string> = {
  BATCH: 'Batch',
  PRODUCT: 'Product',
  USER: 'User',
  ACCESS_REQUEST: 'Access request'
};

/** BATCH_CREATED becomes "Batch created"; camelCase field names become "Quantity produced". */
export function humanizeCode(code: string): string {
  const words = code
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
    .toLowerCase();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : '';
}

export const LOT_STRINGS = {
  heading: 'Same source lot',
  subtitle: (lot: string) => `Every active batch packed from lot ${lot}, and where each one was sent.`,
  noLotTitle: 'No source lot recorded',
  noLotBody: 'Add the source lot code when creating batches to link batches packed from the same harvest.',
  loading: 'Loading batches from this lot',
  loadFailed: 'Could not load the lot',
  batchesHeading: (n: number) => (n === 1 ? '1 batch from this lot' : `${n} batches from this lot`),
  shipmentsHeading: 'Shipments',
  noShipments: 'Nothing from this lot has been dispatched yet.',
  thisBatch: 'This batch',
  totals: (produced: number, dispatched: number) => `${produced} produced, ${dispatched} dispatched`,
  columns: {
    code: 'Batch',
    product: 'Product',
    packed: 'Packed',
    status: 'Status',
    date: 'Dispatched',
    buyer: 'Buyer',
    quantity: 'Quantity'
  },
  batchesCaption: 'Batches from the same source lot',
  shipmentsCaption: 'Shipments from the same source lot'
} as const;
