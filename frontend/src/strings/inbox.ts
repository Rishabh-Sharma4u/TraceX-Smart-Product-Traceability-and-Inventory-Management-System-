/** Notifications and Messages copy (DESIGN.md §5, §6.10). */
export const NOTIFICATION_STRINGS = {
  title: 'Notifications',
  subtitle: 'Batches, inspections, dispatches, imports and access requests from the last 7 days.',
  unreadCount: (n: number) => (n === 1 ? '1 unread' : `${n} unread`),
  markAll: 'Mark all as read',
  markOne: 'Mark as read',
  read: 'Read',
  unreadPrefix: 'Unread: ',
  open: 'Open',
  today: 'Today',
  yesterday: 'Yesterday',
  emptyTitle: 'You are all caught up',
  emptyBody: 'New updates about batches, inspections and imports will appear here.',
  errorTitle: 'Could not load notifications',
  errorBody: 'Check your connection and try again.',
  loading: 'Loading notifications',
  markedToast: (n: number) => (n === 1 ? '1 marked as read' : `${n} marked as read`),
  nothingToMark: 'Nothing left to mark',
  markFailed: 'Could not mark notifications as read',
  noRecent: 'No updates in the last 7 days.',
  // Open items (UI fix wave 6): work that stays listed until it is dealt with, above the 7-day feed
  openItems: {
    heading: 'Needs action',
    subtitle: 'These stay here until someone deals with them.',
    requests: (n: number) => (n === 1 ? '1 access request is waiting for review' : `${n} access requests are waiting for review`),
    requestsHint: (n: number) => (n === 1 ? 'Approve or reject it on the Team page.' : 'Approve or reject them on the Team page.'),
    requestsLink: 'Review requests',
    expired: (n: number) => (n === 1 ? '1 batch has expired' : `${n} batches have expired`),
    expiredHint: 'Expired stock must not be shipped. Take it off the shelf and archive the batch with a reason.',
    expiredLink: 'See expired batches',
    held: (n: number) => (n === 1 ? '1 batch is on quality hold' : `${n} batches are on quality hold`),
    heldHint: 'The latest inspection failed, so it cannot be dispatched until a new inspection passes.',
    heldLinkOne: 'Open the batch',
    heldLinkMany: 'See the dispatch queue',
    recalled: (n: number) => (n === 1 ? '1 batch is held by a recall' : `${n} batches are held by a recall`),
    recalledHint: 'Contact the buyers on the recall page, then close the recall.',
    recalledLink: 'See recalls'
  }
} as const;

export const MESSAGE_STRINGS = {
  title: 'Messages',
  subtitle: (days: number) =>
    `A channel for each role. Messages are kept for ${days} days. For decisions about a batch or inspection, comment on that record instead.`,
  channelsLabel: 'Channels',
  channelTitle: (label: string) => `${label} channel`,
  members: (n: number) => `${n} active members can read this channel.`,
  composerLabel: (label: string) => `Message the ${label} channel`,
  emptyTitle: 'No messages in this channel yet',
  emptyBody: 'Use this channel for shift handover and coordination.',
  noChannelsTitle: 'No channels',
  noChannelsBody: 'Your account has no role channel. Ask an administrator to check your role.',
  errorChannels: 'Could not load channels',
  errorChannel: 'Could not load this channel',
  errorBody: 'Check your connection and try again.',
  loadingChannels: 'Loading channels',
  loadingMessages: 'Loading messages'
} as const;
