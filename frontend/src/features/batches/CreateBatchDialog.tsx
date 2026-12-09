import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import coreStyles from '../core/core.module.css';
import { ApiError } from '../../api/client';
import { createBatch, fetchProducts } from '../../api/endpoints';
import type { BatchDetailDto } from '../../api/types';
import { Button, Dialog, Field, Input, Select, Textarea, useToast } from '../../components/ui';
import { formatBusinessDate, isValidBusinessDate, todayBusinessDate } from '../../lib/dates';
import { focusFirstInvalid } from '../../lib/forms';
import { formatUnit } from '../../lib/format';
import { BATCH_STRINGS } from '../../strings/batches';

const S = BATCH_STRINGS.create;
const FORM_ID = 'create-batch-form';

export interface CreateBatchDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated?: (batch: BatchDetailDto) => void;
}

const UNIT_OPTIONS = ['Kg', 'Units', 'Liters'] as const;

export function CreateBatchDialog({ open, onClose, onCreated }: CreateBatchDialogProps) {
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const productsQuery = useQuery({
    queryKey: ['products'],
    queryFn: fetchProducts,
    enabled: open
  });

  // No demo values: every field starts empty, and the pack date starts at today (set when the dialog opens)
  const [productId, setProductId] = useState('');
  const [packDate, setPackDate] = useState(() => todayBusinessDate());
  const [expiryDate, setExpiryDate] = useState('');
  const [quantityProduced, setQuantityProduced] = useState('');
  const [unit, setUnit] = useState('');
  const [yieldPercent, setYieldPercent] = useState('');
  const [sourceLotCode, setSourceLotCode] = useState('');
  const [farmerName, setFarmerName] = useState('');
  const [village, setVillage] = useState('');
  const [traceabilityNote, setTraceabilityNote] = useState('');

  const [serverError, setServerError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [createdBatch, setCreatedBatch] = useState<BatchDetailDto | null>(null);

  useEffect(() => {
    if (open) {
      setProductId('');
      setPackDate(todayBusinessDate());
      setExpiryDate('');
      setQuantityProduced('');
      setUnit('');
      setYieldPercent('');
      setSourceLotCode('');
      setFarmerName('');
      setVillage('');
      setTraceabilityNote('');
      setServerError(null);
      setFieldErrors({});
      setCreatedBatch(null);
    }
  }, [open]);

  /** Mirrors the server rules (BatchCreateDto) so most mistakes are caught before sending. */
  const validate = (): Record<string, string> => {
    const errors: Record<string, string> = {};
    const today = todayBusinessDate();
    if (!productId) errors.productId = S.errors.product;
    if (!isValidBusinessDate(packDate)) errors.packDate = S.errors.packDate;
    else if (packDate > today) errors.packDate = S.errors.packDateFuture;
    if (expiryDate && isValidBusinessDate(packDate) && isValidBusinessDate(expiryDate) && expiryDate <= packDate) {
      errors.expiryDate = S.errors.expiryBeforePack;
    }
    const qty = Number(quantityProduced);
    if (!quantityProduced.trim() || !Number.isInteger(qty) || qty < 1) errors.quantityProduced = S.errors.quantity;
    if (!unit) errors.unit = S.errors.unit;
    const yld = Number(yieldPercent);
    if (!yieldPercent.trim() || Number.isNaN(yld) || yld < 0 || yld > 100) errors.yieldPercent = S.errors.yieldPercent;
    if (!sourceLotCode.trim()) errors.sourceLotCode = S.errors.lotCode;
    else if (sourceLotCode.trim().length > 100) errors.sourceLotCode = S.errors.tooLong(100);
    if (!farmerName.trim()) errors.farmerName = S.errors.farmerName;
    else if (farmerName.trim().length > 200) errors.farmerName = S.errors.tooLong(200);
    if (!village.trim()) errors.village = S.errors.village;
    else if (village.trim().length > 200) errors.village = S.errors.tooLong(200);
    if (traceabilityNote.trim().length > 2000) errors.traceabilityNote = S.errors.tooLong(2000);
    return errors;
  };

  const mutation = useMutation({
    mutationFn: async () => {
      return createBatch({
        productId: productId.trim(),
        packDate: packDate.trim(),
        ...(expiryDate.trim() ? { expiryDate: expiryDate.trim() } : {}),
        quantityProduced: Number(quantityProduced),
        unit: unit.trim(),
        yieldPercent: Number(yieldPercent),
        sourceLotCode: sourceLotCode.trim(),
        farmerName: farmerName.trim(),
        village: village.trim(),
        ...(traceabilityNote.trim() ? { traceabilityNote: traceabilityNote.trim() } : {})
      });
    },
    onSuccess: async (res) => {
      setCreatedBatch(res.data);
      setServerError(null);
      setFieldErrors({});

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['batches'] }),
        queryClient.invalidateQueries({ queryKey: ['fefo'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard', 'summary'] })
      ]);

      pushToast({
        title: S.createdTitle,
        description: S.toastBody(res.data.batchCode ?? ''),
        variant: 'success'
      });

      if (onCreated) {
        onCreated(res.data);
      }
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        setServerError(err.message);
        const mapped: Record<string, string> = {};
        for (const fe of err.fieldErrors) {
          mapped[fe.field] = fe.message;
        }
        setFieldErrors(mapped);
        focusFirstInvalid(FORM_ID);
      } else {
        setServerError(err instanceof Error ? err.message : S.failed);
      }
    }
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (mutation.isPending) return;
    setServerError(null);
    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      focusFirstInvalid(FORM_ID);
      return;
    }
    mutation.mutate();
  };

  return (
    <Dialog
      open={open}
      onClose={() => {
        if (!mutation.isPending) onClose();
      }}
      title={S.title}
      description={S.description}
      actions={
        createdBatch ? (
          <>
            <Button variant="secondary" onClick={onClose} data-testid="create-batch-done-btn">
              {S.close}
            </Button>
            {createdBatch.id ? (
              <Link to={`/batches/${createdBatch.id}`} onClick={onClose}>
                <Button variant="primary" data-testid="view-created-batch-btn">
                  {S.viewBatch(createdBatch.batchCode ?? '')}
                </Button>
              </Link>
            ) : null}
          </>
        ) : (
          <>
            <Button
              variant="secondary"
              onClick={onClose}
              disabled={mutation.isPending}
              data-testid="create-batch-cancel-btn"
            >
              {S.cancel}
            </Button>
            <Button
              variant="primary"
              type="submit"
              form={FORM_ID}
              isLoading={mutation.isPending}
              disabled={mutation.isPending}
              data-testid="create-batch-submit-btn"
            >
              {S.submit}
            </Button>
          </>
        )
      }
    >
      {createdBatch ? (
        <div
          className={`${coreStyles.alertBanner} ${coreStyles.alertSuccess}`}
          role="status"
          data-testid="created-batch-banner"
        >
          <div>
            {S.createdCode}{' '}
            <strong className={coreStyles.monoCode} data-testid="created-batch-code">
              {createdBatch.batchCode}
            </strong>
          </div>
          <div>
            {S.createdProduct} <strong>{createdBatch.productName}</strong> ({createdBatch.sku}). {S.createdExpiry}{' '}
            <strong>{formatBusinessDate(createdBatch.expiryDate)}</strong>
          </div>
        </div>
      ) : (
        <form id={FORM_ID} onSubmit={handleSubmit} className={coreStyles.pageStack} noValidate>
          {serverError ? (
            <div
              className={`${coreStyles.alertBanner} ${coreStyles.alertDanger}`}
              role="alert"
              data-testid="create-batch-error"
            >
              {serverError}
            </div>
          ) : null}

          <Field label={S.product} required error={fieldErrors.productId}>
            <Select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              disabled={mutation.isPending || productsQuery.isPending}
              data-testid="create-batch-product-select"
            >
              <option value="">{S.productPlaceholder}</option>
              {(productsQuery.data ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.productName} ({p.sku})
                </option>
              ))}
            </Select>
          </Field>

          <div className={coreStyles.twoColumnGrid}>
            <Field label={S.packDate} required error={fieldErrors.packDate}>
              <Input
                type="date"
                max={todayBusinessDate()}
                value={packDate}
                onChange={(e) => setPackDate(e.target.value)}
                disabled={mutation.isPending}
                data-testid="create-batch-pack-date"
              />
            </Field>

            <Field label={S.expiryDate} hint={S.expiryHint} error={fieldErrors.expiryDate}>
              <Input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                disabled={mutation.isPending}
                data-testid="create-batch-expiry-date"
              />
            </Field>
          </div>

          <div className={coreStyles.threeColumnGrid}>
            <Field label={S.quantity} required error={fieldErrors.quantityProduced}>
              <Input
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                value={quantityProduced}
                onChange={(e) => setQuantityProduced(e.target.value)}
                disabled={mutation.isPending}
                data-testid="create-batch-quantity"
              />
            </Field>

            <Field label={S.unit} required error={fieldErrors.unit}>
              <Select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                disabled={mutation.isPending}
                data-testid="create-batch-unit"
              >
                <option value="">{S.unitPlaceholder}</option>
                {UNIT_OPTIONS.map((u) => (
                  <option key={u} value={u}>
                    {formatUnit(u)}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label={S.yieldPercent} required error={fieldErrors.yieldPercent}>
              <Input
                type="number"
                step="0.1"
                min={0}
                max={100}
                inputMode="decimal"
                value={yieldPercent}
                onChange={(e) => setYieldPercent(e.target.value)}
                disabled={mutation.isPending}
                data-testid="create-batch-yield"
              />
            </Field>
          </div>

          <div className={coreStyles.threeColumnGrid}>
            <Field label={S.lotCode} required error={fieldErrors.sourceLotCode}>
              <Input
                value={sourceLotCode}
                onChange={(e) => setSourceLotCode(e.target.value)}
                placeholder={S.lotCodePlaceholder}
                disabled={mutation.isPending}
                data-testid="create-batch-lot-code"
              />
            </Field>

            <Field label={S.farmerName} required error={fieldErrors.farmerName}>
              <Input
                value={farmerName}
                onChange={(e) => setFarmerName(e.target.value)}
                placeholder={S.farmerNamePlaceholder}
                disabled={mutation.isPending}
                data-testid="create-batch-farmer-name"
              />
            </Field>

            <Field label={S.village} required error={fieldErrors.village}>
              <Input
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                placeholder={S.villagePlaceholder}
                disabled={mutation.isPending}
                data-testid="create-batch-village"
              />
            </Field>
          </div>

          <Field label={S.note} hint={S.noteHint} error={fieldErrors.traceabilityNote}>
            <Textarea
              value={traceabilityNote}
              onChange={(e) => setTraceabilityNote(e.target.value)}
              placeholder={S.notePlaceholder}
              disabled={mutation.isPending}
              data-testid="create-batch-note"
            />
          </Field>
        </form>
      )}
    </Dialog>
  );
}
