import type { BatchSummaryDto } from '../../api/types';

/** Done once an inspection was recorded after the batch was assigned (pick-list #6). */
export function inspectedSinceAssigned(b: BatchSummaryDto): boolean {
  const at = b.qualityCheck?.inspectedAt;
  const since = b.inspectorAssignment?.assignedAt;
  return at != null && (since == null || new Date(at).getTime() >= new Date(since).getTime());
}

/**
 * Batches waiting for this inspector, in the server's queue order: the ones assigned to them and not
 * inspected since, then the ones nobody is assigned to and nobody has inspected.
 */
export function waitingForInspection(queue: readonly BatchSummaryDto[], userId: string | undefined) {
  const mine = queue.filter((b) => userId != null && b.inspectorAssignment?.userId === userId && !inspectedSinceAssigned(b));
  const open = queue.filter((b) => !b.inspectorAssignment && !b.qualityCheck);
  return { mine, open };
}
