import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import coreStyles from '../core/core.module.css';
import styles from './recalls.module.css';
import { ApiError } from '../../api/client';
import { previewRecall, startRecall } from '../../api/endpoints';
import type { BatchDetailDto, RecallPreviewDto } from '../../api/types';
import { Button, Checkbox, Dialog, Field, Select, Textarea, useToast } from '../../components/ui';
import { RECALL_STRINGS as R } from '../../strings/recalls';

interface StartRecallDialogProps {
  open: boolean;
  onClose: () => void;
  /** Only the id and the source lot are used, so a batch from a list or search works as well as a full one. */
  batch: Pick<BatchDetailDto, 'id' | 'sourceLotCode'>;
}

function fieldErrorsOf(err: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (err instanceof ApiError) {
    for (const fe of err.fieldErrors) {
      if (fe.field && !out[fe.field]) out[fe.field] = fe.message;
    }
  }
  return out;
}

/**
 * Two steps: say what to recall and why, then read the scope and the drafted notices before confirming.
 * The server works the scope out again on confirm, so a batch added to the lot meanwhile is still covered.
 */
export function StartRecallDialog({ open, onClose, batch }: StartRecallDialogProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();
  const lot = batch.sourceLotCode?.trim() ?? '';
  const [scope, setScope] = useState<'LOT' | 'BATCH'>(lot ? 'LOT' : 'BATCH');
  const [reasonCategory, setReasonCategory] = useState<string>(R.reasons[0].value);
  const [reasonDetail, setReasonDetail] = useState('');
  const [useAi, setUseAi] = useState(true);
  const [preview, setPreview] = useState<RecallPreviewDto | null>(null);
  const [buyerNotice, setBuyerNotice] = useState('');
  const [shopperMessage, setShopperMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setPreview(null);
      setFieldErrors({});
      setServerError(null);
    }
  }, [open]);

  const previewMutation = useMutation({
    mutationFn: () => previewRecall({ batchId: batch.id ?? '', scope, reasonCategory, reasonDetail: reasonDetail.trim(), ai: useAi }),
    onSuccess: (p) => {
      setPreview(p);
      setBuyerNotice(p.buyerNotice ?? '');
      setShopperMessage(p.shopperMessage ?? '');
      setFieldErrors({});
      setServerError(null);
    },
    onError: (err) => {
      setFieldErrors(fieldErrorsOf(err));
      setServerError(err instanceof Error ? err.message : R.previewFailed);
    }
  });

  const startMutation = useMutation({
    mutationFn: () =>
      startRecall({
        batchId: batch.id ?? '',
        scope: preview?.scope ?? scope,
        reasonCategory,
        reasonDetail: reasonDetail.trim(),
        buyerNotice: buyerNotice.trim(),
        shopperMessage: shopperMessage.trim(),
        noticeDraftedBy: preview?.noticeDraftedBy ?? 'template'
      }),
    onSuccess: async (recall) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['recalls'] }),
        queryClient.invalidateQueries({ queryKey: ['batch'] }),
        queryClient.invalidateQueries({ queryKey: ['batches'] }),
        queryClient.invalidateQueries({ queryKey: ['fefo'] })
      ]);
      pushToast({ title: R.startedToast(recall.recallCode ?? ''), variant: 'success' });
      onClose();
      if (recall.id) navigate(`/recalls/${recall.id}`);
    },
    onError: (err) => {
      setFieldErrors(fieldErrorsOf(err));
      setServerError(err instanceof Error ? err.message : R.startFailed);
    }
  });

  const busy = previewMutation.isPending || startMutation.isPending;
  const provider = preview?.noticeDraftedBy;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={R.startTitle}
      description={R.startDescription}
      actions={
        preview ? (
          <>
            <Button variant="secondary" onClick={() => setPreview(null)} disabled={busy}>
              {R.back}
            </Button>
            <Button
              variant="danger"
              onClick={() => startMutation.mutate()}
              isLoading={startMutation.isPending}
              disabled={busy}
              data-testid="recall-confirm-btn"
            >
              {R.confirm}
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose} disabled={busy}>
              {R.cancel}
            </Button>
            <Button
              variant="primary"
              onClick={() => previewMutation.mutate()}
              isLoading={previewMutation.isPending}
              disabled={busy}
              data-testid="recall-check-btn"
            >
              {previewMutation.isPending ? R.checking : R.check}
            </Button>
          </>
        )
      }
    >
      {serverError ? (
        <div className={`${coreStyles.alertBanner} ${coreStyles.alertDanger}`} role="alert" data-testid="recall-error">
          {serverError}
        </div>
      ) : null}

      {!preview ? (
        <div className={styles.formStack}>
          <Field label={R.scopeLabel} {...(lot ? {} : { hint: R.noLotNote })}>
            <Select
              value={scope}
              onChange={(e) => setScope(e.target.value === 'BATCH' ? 'BATCH' : 'LOT')}
              disabled={!lot}
              options={[
                ...(lot ? [{ value: 'LOT', label: R.scopeLotOption(lot) }] : []),
                { value: 'BATCH', label: R.scopeBatchOption }
              ]}
              data-testid="recall-scope"
            />
          </Field>
          <Field label={R.reasonLabel} required error={fieldErrors.reasonCategory}>
            <Select
              value={reasonCategory}
              onChange={(e) => setReasonCategory(e.target.value)}
              options={[...R.reasons]}
              data-testid="recall-reason"
            />
          </Field>
          <Field label={R.reasonDetailLabel} required hint={R.reasonDetailHint} error={fieldErrors.reasonDetail}>
            <Textarea
              value={reasonDetail}
              onChange={(e) => setReasonDetail(e.target.value)}
              placeholder={R.reasonDetailPlaceholder}
              rows={3}
              maxLength={1000}
              data-testid="recall-reason-detail"
            />
          </Field>
          <Checkbox label={R.useAi} checked={useAi} onChange={(e) => setUseAi(e.target.checked)} data-testid="recall-use-ai" />
        </div>
      ) : (
        <div className={styles.formStack} data-testid="recall-preview">
          <p className={styles.previewSummary} data-testid="recall-preview-summary">
            {R.summary(preview.batches?.length ?? 0, preview.shipments?.length ?? 0)}
          </p>
          <ul className={styles.codeList}>
            {(preview.batches ?? []).map((b) => (
              <li key={b.batchId} className={coreStyles.monoCode}>
                {b.batchCode}
              </li>
            ))}
          </ul>
          {preview.aiNote ? (
            <div className={`${coreStyles.alertBanner} ${coreStyles.alertWarning}`} role="status" data-testid="recall-ai-note">
              {preview.aiNote}
            </div>
          ) : null}
          <p className={coreStyles.metaLabel} data-testid="recall-drafted-by">
            {provider && provider !== 'template' ? R.draftedByAi(provider) : R.draftedByTemplate}
          </p>
          <Field label={R.buyerNoticeLabel} required hint={R.buyerNoticeHint} error={fieldErrors.buyerNotice}>
            <Textarea
              value={buyerNotice}
              onChange={(e) => setBuyerNotice(e.target.value)}
              rows={8}
              maxLength={4000}
              data-testid="recall-buyer-notice"
            />
          </Field>
          <Field label={R.shopperMessageLabel} required hint={R.shopperMessageHint} error={fieldErrors.shopperMessage}>
            <Textarea
              value={shopperMessage}
              onChange={(e) => setShopperMessage(e.target.value)}
              rows={2}
              maxLength={300}
              data-testid="recall-shopper-message"
            />
          </Field>
        </div>
      )}
    </Dialog>
  );
}
