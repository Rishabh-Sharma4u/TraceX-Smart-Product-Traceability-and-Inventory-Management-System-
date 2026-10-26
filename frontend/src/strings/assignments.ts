/** Inspection assignments copy (pick-list #6). */
export const ASSIGNMENT_STRINGS = {
  label: 'Inspector',
  assignedTo: (name: string) => `Assigned to ${name}`,
  assignedMeta: (by: string, when: string) => `by ${by}, ${when}`,
  you: 'you',
  unassigned: 'Not assigned. Any quality inspector can inspect this batch.',
  assign: 'Assign inspector',
  change: 'Change',
  dialog: {
    title: (code: string) => `Assign an inspector to ${code}`,
    body: 'Only the inspector you pick, or an administrator, can then record an inspection on this batch. They get a notification.',
    field: 'Quality inspector',
    nobody: 'No one: any inspector can inspect it',
    noInspectors: 'There are no active quality inspectors yet. Invite one from the Team page.',
    save: 'Save',
    cancel: 'Cancel',
    failed: 'Could not change the inspector.'
  },
  done: {
    assigned: (code: string, name: string) => `${code} is now assigned to ${name}`,
    cleared: (code: string) => `${code} is open to any inspector again`
  },
  /* Inspections page tab */
  tab: 'Assigned to me',
  tabCaption: 'Batches assigned to me',
  columns: {
    batch: 'Batch',
    expiry: 'Best before',
    assigned: 'Assigned',
    state: 'Inspection',
    action: 'Action'
  },
  waiting: 'Waiting',
  inspectedOn: (when: string) => `Done ${when}`,
  inspect: 'Inspect',
  inspectLabel: (code: string) => `Record an inspection of ${code}`,
  emptyTitle: 'Nothing is assigned to you',
  emptyBody: 'When a manager gives you a batch to inspect, it shows up here and you get a notification.',
  otherInspector: (name: string) => `assigned to ${name}`
} as const;
