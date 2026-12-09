import { formatQuantity } from '../lib/format';
/** Batch detail copy (DESIGN.md §5, §6.4). */
export const DETAIL_STRINGS = {
  titleLoading: 'Batch',
  breadcrumbBatches: 'Batches',
  loading: 'Loading batch details',
  errorTitle: 'Could not load this batch',
  /** Wave 5: one print action, named for what it prints. Ctrl+P still prints the full batch sheet. */
  printLabel: 'Print QR label',
  more: 'More',
  moreLabel: (code: string) => `More actions for ${code}`,
  correct: 'Correct details',
  archive: 'Archive',
  dispatch: 'Dispatch',
  advisory: 'Dispatch note:',
  exception: 'Expiry date problem:',
  exceptionFallback: 'The expiry date is missing or not a valid date. Correct the details to fix it.',
  quantity: (qty: number | undefined, unit: string | undefined) => formatQuantity(qty, unit),
  quantityLeft: (left: number, produced: number, unit: string | undefined) =>
    `${left} of ${formatQuantity(produced, unit)} left`,
  bestBefore: (date: string) => `Best before ${date}`,
  history: {
    heading: 'History',
    subtitle: 'Everything recorded on this batch, newest first.',
    empty: 'Nothing has happened to this batch since it was packed.',
    packedLabel: 'Packed',
    packed: (qty: string) => `Packed ${qty}`,
    packedBody: (lot: string, village: string) => `Lot ${lot} from ${village}`,
    noteLabel: 'Note changed',
    note: (who: string) => `Note updated by ${who}`,
    inspectionLabel: (verdict: string) => `Inspection ${verdict.toLowerCase()}`,
    inspection: (verdict: string, rating: number) => {
      const word = verdict === 'PASSED' ? 'passed' : verdict === 'FAILED' ? 'failed' : 'flagged';
      return `Inspection ${word}, rated ${rating} of 5`;
    },
    dispatchLabel: 'Dispatched',
    dispatch: (buyer: string, qty?: number | null, unit?: string) =>
      qty ? `Dispatched ${formatQuantity(qty, unit ?? 'Units')} to ${buyer}` : `Dispatched to ${buyer}`,
    dispatchedBy: (who: string) => `Recorded by ${who}`,
    override: (reason: string) => `Shipped out of order. Reason: ${reason}`,
    scanLabel: 'Scanned',
    scans: (n: number) => (n === 1 ? 'QR code scanned once' : `QR code scanned ${n} times, last scan`)
  },
  details: {
    heading: 'Details',
    subtitle: 'Product, dates and where the raw material came from.',
    code: 'Batch code',
    product: 'Product and SKU',
    packDate: 'Pack date',
    expiryDate: 'Best-before date',
    timeLeft: 'Time left',
    timeLeftException: 'Expiry date problem',
    quantity: 'Quantity and yield',
    quantityYield: (qty: number | undefined, unit: string | undefined, yieldPercent: number | undefined) =>
      `${formatQuantity(qty, unit)} (${yieldPercent ?? 0}% yield)`,
    lot: 'Source lot code',
    origin: 'Farmer and village',
    dispatchedTo: 'Dispatched to',
    lastShipmentTo: 'Last shipment to'
  },
  quality: {
    heading: 'Latest verdict',
    summary: (rating: number, inspector: string, when: string) => `Rated ${rating} of 5 by ${inspector}, ${when}`,
    none: 'Not inspected yet. The latest verdict decides whether this batch can ship.'
  },
  note: {
    heading: 'Note shown to shoppers',
    subtitle: 'Anyone who scans the QR code reads this note.',
    previewLabel: 'Shoppers see',
    none: 'No note yet. The QR page shows nothing here.',
    label: 'New note for shoppers',
    hint: 'Appears on the public QR page. Keep internal details out of it: use Comments for those.',
    placeholder: 'For example: hand-picked after the first rain',
    empty: 'Type the note before saving.',
    save: 'Save note',
    failed: 'Could not save the note. Try again.',
    saved: 'Note saved',
    savedBody: 'The new note is on the batch and in its history.'
  },
  qr: {
    heading: 'QR code',
    subtitle: 'Print it on the pack. Shoppers who scan it see the public trace page.',
    copy: 'Copy link',
    download: 'Download PNG',
    open: 'Open public page',
    loading: 'Loading the QR code',
    errorTitle: 'Could not load the QR code',
    alt: (code: string) => `QR code for batch ${code}`,
    copied: 'Link copied',
    copiedBody: 'The public trace link is on your clipboard.'
  },
  scans: {
    heading: 'Scans',
    subtitle: 'How often the QR code was scanned, and from what.',
    empty: 'Nobody has scanned this QR code yet.',
    loading: 'Loading scan activity',
    errorTitle: 'Could not load scan activity',
    total: 'Total scans:',
    last: 'Last scanned:',
    never: 'Never',
    byDevice: 'By device',
    bySource: 'By source',
    devices: { mobile: 'Mobile', tablet: 'Tablet', desktop: 'Desktop', unknown: 'Unknown' },
    sources: { buyer: 'Buyer', factory: 'Factory', qa: 'Quality check' }
  },
  dispatches: {
    heading: 'Dispatches',
    subtitle: 'Who it was shipped to, and why if it went out of order.',
    empty: 'Not dispatched yet.',
    shippedOn: (date: string) => `Shipped ${date}`,
    by: (who: string) => `Dispatched by ${who}`,
    recorded: (when: string) => `Recorded ${when}`,
    override: 'Shipped out of order. Reason:'
  },
  inspections: {
    heading: 'Inspections',
    subtitle: 'Every inspection of this batch. They cannot be changed or deleted.',
    restricted: 'Your role cannot open inspection checklists. The latest verdict is shown above.',
    record: 'Record inspection',
    empty: 'No inspections yet.',
    loading: 'Loading batch inspections',
    errorTitle: 'Could not load the inspections',
    rating: (n: number) => `Rated ${n} of 5`,
    latest: '(latest)',
    by: (who: string) => `Inspector: ${who}`,
    findings: 'Findings:',
    recommendation: 'Recommendation:'
  },
  comments: {
    heading: 'Comments',
    subtitle: 'Why a decision was taken on this batch. Comments stay with the batch.'
  },
  archiveDialog: {
    title: (code: string) => `Archive ${code}?`,
    body: 'It leaves the batch list and the dispatch queue, and its QR link stops working. An administrator can restore it from Archived.',
    confirm: 'Archive batch',
    cancel: 'Keep batch',
    reason: 'Reason for archiving',
    done: 'Batch archived',
    doneBody: (code: string) => `${code} moved to Archived.`,
    failed: 'Could not archive the batch'
  },
  correction: {
    title: (code: string) => `Correct details of ${code}`,
    body: 'Fix origin, quantity or dates. The change and its reason go into the audit log.',
    cancel: 'Cancel',
    save: 'Save correction',
    saved: 'Details corrected',
    savedBody: 'The batch, the dispatch queue and the dashboard now use the corrected values.'
  },
  discard: {
    title: 'Discard your changes?',
    body: 'The corrections you typed are not saved yet.',
    confirm: 'Discard changes',
    cancel: 'Keep editing'
  }
} as const;
