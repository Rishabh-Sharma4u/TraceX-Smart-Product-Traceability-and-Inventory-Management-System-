import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardCheck } from 'lucide-react';
import coreStyles from '../core/core.module.css';
import styles from './batches.module.css';
import { assignBatchInspector, fetchInspectorOptions } from '../../api/endpoints';
import type { BatchDetailDto } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { canCallEndpoint } from '../../auth/permissions.generated';
import { Button, Dialog, Field, Select, useToast } from '../../components/ui';
import { formatTimestamp } from '../../lib/dates';
import { ASSIGNMENT_STRINGS as S } from '../../strings/assignments';

/**
 * Inspection assignment line on the batch page (pick-list #6). Everyone sees who the batch is given to;
 * managers and admins can change it. The server enforces that only that inspector may inspect it.
 */
export function InspectorAssignment({ batch }: { batch: BatchDetailDto }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();
  const canAssign =
    canCallEndpoint(user, 'PATCH', '/api/v1/batches/:id/inspector') && batch.lifecycleState !== 'DISPATCHED' && !batch.deleted;
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState('');

  const optionsQuery = useQuery({
    queryKey: ['batches', 'inspector-options'],
    queryFn: fetchInspectorOptions,
    enabled: open
  });

  const save = useMutation({
    mutationFn: () => assignBatchInspector(batch.id ?? '', choice || null),
    onSuccess: async (updated) => {
      setOpen(false);
      queryClient.setQueryData(['batch', batch.id], updated);
      await queryClient.invalidateQueries({ queryKey: ['batches'] });
      const name = updated.inspectorAssignment?.name;
      pushToast({
        title: name ? S.done.assigned(batch.batchCode ?? '', name) : S.done.cleared(batch.batchCode ?? ''),
        variant: 'success'
      });
    },
    onError: (err) => {
      pushToast({
        title: S.dialog.failed,
        description: err instanceof Error ? err.message : undefined,
        variant: 'error'
      });
    }
  });

  const assignment = batch.inspectorAssignment;
  const isMe = assignment?.userId != null && assignment.userId === user?.id;

  return (
    <div className={styles.assignmentRow} data-testid="batch-inspector-assignment">
      <ClipboardCheck size={16} aria-hidden="true" />
      <span className={styles.assignmentText}>
        <span className={coreStyles.metaLabel}>{S.label}</span>
        {assignment ? (
          <span data-testid="batch-inspector-name">
            {S.assignedTo(isMe ? S.you : (assignment.name ?? assignment.username ?? ''))}{' '}
            <span className={coreStyles.metaLabel}>
              {S.assignedMeta(assignment.assignedBy ?? '', formatTimestamp(assignment.assignedAt))}
            </span>
          </span>
        ) : (
          <span data-testid="batch-inspector-name">{S.unassigned}</span>
        )}
      </span>
      {canAssign ? (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setChoice(assignment?.userId ?? '');
            setOpen(true);
          }}
          data-testid="open-assign-inspector-btn"
        >
          {assignment ? S.change : S.assign}
        </Button>
      ) : null}

      <Dialog
        open={open}
        onClose={() => {
          if (!save.isPending) setOpen(false);
        }}
        title={S.dialog.title(batch.batchCode ?? '')}
        description={S.dialog.body}
        actions={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={save.isPending}>
              {S.dialog.cancel}
            </Button>
            <Button
              variant="primary"
              isLoading={save.isPending}
              disabled={choice === (assignment?.userId ?? '')}
              onClick={() => save.mutate()}
              data-testid="assign-inspector-save-btn"
            >
              {S.dialog.save}
            </Button>
          </>
        }
      >
        {optionsQuery.isSuccess && optionsQuery.data.length === 0 && !assignment ? (
          <p className={coreStyles.sectionSubtitle} data-testid="assign-inspector-none">
            {S.dialog.noInspectors}
          </p>
        ) : (
          <Field label={S.dialog.field}>
            <Select
              value={choice}
              onChange={(e) => setChoice(e.target.value)}
              disabled={optionsQuery.isPending}
              data-testid="assign-inspector-select"
            >
              <option value="">{S.dialog.nobody}</option>
              {(optionsQuery.data ?? []).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name} ({o.username})
                </option>
              ))}
            </Select>
          </Field>
        )}
      </Dialog>
    </div>
  );
}
