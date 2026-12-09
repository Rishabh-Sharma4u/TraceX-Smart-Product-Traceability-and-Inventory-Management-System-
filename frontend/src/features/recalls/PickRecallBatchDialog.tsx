import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import styles from './recalls.module.css';
import { fetchBatches } from '../../api/endpoints';
import type { BatchSummaryDto } from '../../api/types';
import { Button, Dialog, Field, Spinner, StatusBadge, TextInput, type StatusBadgeValue } from '../../components/ui';
import { useDebounced } from '../../hooks/useDebounced';
import { RECALL_STRINGS } from '../../strings/recalls';

const R = RECALL_STRINGS.pick;
const MIN_CHARS = 2;
const MAX_RESULTS = 8;
const SEARCH_DELAY_MS = 250;

interface PickRecallBatchDialogProps {
  open: boolean;
  onClose: () => void;
  onPick: (batch: BatchSummaryDto) => void;
}

/**
 * First step of Start recall on the Recalls page (UI fix wave 6): find the batch by its code, its source
 * lot code, the product or the farmer, through the existing batch search. Choosing one opens the normal
 * recall dialog for it. Batches already held by a recall cannot be chosen again.
 */
export function PickRecallBatchDialog({ open, onClose, onPick }: PickRecallBatchDialogProps) {
  const [term, setTerm] = useState('');
  const search = useDebounced(term.trim(), SEARCH_DELAY_MS);
  const ready = search.length >= MIN_CHARS;

  useEffect(() => {
    if (!open) setTerm('');
  }, [open]);

  const query = useQuery({
    queryKey: ['recalls', 'pick-batch', search],
    queryFn: () => fetchBatches({ search, limit: MAX_RESULTS, page: 1 }),
    enabled: open && ready
  });
  const rows = query.data?.data ?? [];
  const total = query.data?.total ?? rows.length;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={R.title}
      description={R.description}
      actions={
        <Button variant="secondary" onClick={onClose}>
          {RECALL_STRINGS.cancel}
        </Button>
      }
    >
      <div className={styles.formStack}>
        <Field label={R.searchLabel} hint={R.searchHint}>
          <TextInput
            type="search"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            data-testid="recall-pick-search"
          />
        </Field>

        <div aria-live="polite" className={styles.pickStatus}>
          {!ready ? (
            <p className={styles.pickHint}>{R.idle}</p>
          ) : query.isPending ? (
            <Spinner label={R.loading} />
          ) : query.isError ? (
            <p className={styles.pickHint} role="alert">
              {R.error}
            </p>
          ) : rows.length === 0 ? (
            <p className={styles.pickHint} data-testid="recall-pick-none">
              {R.none(search)}
            </p>
          ) : null}
        </div>

        {ready && rows.length > 0 ? (
          <>
            <ul className={styles.pickList} aria-label={R.resultsLabel} data-testid="recall-pick-results">
              {rows.map((b) => {
                const held = Boolean(b.recallHold);
                return (
                  <li key={b.id} className={styles.pickRow}>
                    <div className={styles.pickFacts}>
                      <span className={styles.pickCode}>{b.batchCode}</span>
                      <span>
                        {b.productName}
                        {b.sku ? ` (${b.sku})` : ''}
                      </span>
                      <span className={styles.pickMeta}>
                        {b.sourceLotCode ? R.lot(b.sourceLotCode) : R.noLot}
                        {held ? ` · ${R.onHold}` : ''}
                      </span>
                    </div>
                    {b.status ? <StatusBadge status={b.status as StatusBadgeValue} /> : null}
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={held}
                      onClick={() => onPick(b)}
                      aria-label={R.choose(b.batchCode ?? '')}
                      data-testid={`recall-pick-${b.batchCode}`}
                    >
                      {RECALL_STRINGS.start}
                    </Button>
                  </li>
                );
              })}
            </ul>
            {total > rows.length ? <p className={styles.pickHint}>{R.more(rows.length)}</p> : null}
          </>
        ) : null}
      </div>
    </Dialog>
  );
}
