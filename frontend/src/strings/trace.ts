/**
 * Public QR trace page copy for shoppers (redesign R6, AUDIT §3.12). No internal tiers such as
 * "Urgent": the server status is translated into what it means for the person holding the pack.
 */
export const TRACE_STRINGS = {
  verified: 'This is a recorded TraceX batch.',
  recallTitle: 'This product has been recalled',
  recallMeta: (code: string, when: string) => (when ? `Recall ${code}, since ${when}.` : `Recall ${code}.`),
  batch: (code: string) => `Batch ${code}`,
  bestBefore: 'Best before',
  packed: 'Packed',
  origin: 'From',
  productCode: 'Product code',
  notRecorded: 'Not recorded',
  /** The banner at the top of the page, worked out from the best-before date (also for dispatched packs). */
  freshness: {
    good: 'Fresh',
    soon: (days: number) => (days === 1 ? 'Use within 1 day' : `Use within ${days} days`),
    expired: 'Expired. Do not consume.',
    unknown: 'Best-before date not recorded',
    unknownBody: 'Check the date printed on the pack.'
  },
  journeyTitle: 'Where this batch has been',
  journeyLabel: 'Batch journey',
  steps: {
    collected: (village: string) => `Collected from ${village}`,
    collectedUnknown: 'Collected from the farm',
    packed: 'Packed',
    inspected: (verdict: string) => `Quality check: ${verdict}`,
    dispatched: 'Dispatched to the seller'
  },
  verdicts: { PASSED: 'passed', FLAGGED: 'passed with a note', FAILED: 'did not pass' } as Record<string, string>,
  rating: (n: number | undefined) => `Rated ${n ?? 0} of 5`,
  noteTitle: 'Note from TraceX Technologies',
  label: {
    heading: "What's inside",
    ingredients: 'Ingredients',
    allergens: 'Allergens',
    noAllergens: 'No allergens declared',
    storage: 'Storage'
  },
  report: {
    heading: 'Something wrong with this pack?',
    intro: 'Tell the quality team. They see your report against this exact batch.',
    open: 'Report a problem',
    category: 'What went wrong',
    categoryPlaceholder: 'Choose one',
    message: 'What happened',
    messageHint: 'At least 10 characters. Say what you noticed and when.',
    contact: 'Phone or email (optional)',
    contactHint: 'Only the quality team sees this, and only to follow up with you.',
    submit: 'Send report',
    cancel: 'Cancel',
    sentTitle: 'Report sent',
    sentBody: 'Thank you. The quality team has been told about this batch.',
    illnessAdvice: 'If you feel unwell, contact a doctor. Keep the pack and its label if you can.',
    failed: 'Could not send your report. Try again.',
    tooMany: 'Too many reports from this device. Try again in an hour.'
  },
  reportCategories: [
    { value: 'TASTE_OR_SMELL', label: 'Taste or smell' },
    { value: 'PACKAGING', label: 'Damaged packaging' },
    { value: 'FOREIGN_OBJECT', label: 'Something in the product' },
    { value: 'ILLNESS', label: 'Felt unwell after eating' },
    { value: 'EXPIRY', label: 'Date or freshness' },
    { value: 'OTHER', label: 'Other' }
  ],
  loading: 'Loading batch details',
  notFoundTitle: 'We could not find this batch',
  notFoundBody: 'This QR link is not valid or the batch is no longer available.',
  errorTitle: 'Could not load this batch',
  errorBody: 'Check your connection and try again.',
  copyright: (year: number) => `Copyright ${year} TraceX Technologies`,
  footerLabel: 'Legal',
  /** Browser tab title while the batch loads or when it cannot be shown. */
  pageTitle: 'Product trace',
  /** Old /trace/:code links (before QR links carried a token). */
  legacy: {
    pageTitle: 'Link no longer works',
    title: 'This link no longer works',
    body: 'TraceX now opens a batch only from the QR code printed on the pack. Scan that code with your phone camera to see where this batch came from.',
    requested: (code: string) => `Batch code in the link: ${code}`,
    home: 'Go to the TraceX home page'
  }
} as const;
