import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ApiError } from '../../api/client';
import { inviteMember } from '../../api/endpoints';
import type { UserRole } from '../../api/types';
import { Button, Dialog, Field, Input, Select } from '../../components/ui';
import { INVITE_STRINGS as S } from '../../strings/setup';
import styles from './team.module.css';

type InviteField = 'name' | 'email' | 'role';

interface InviteMemberDialogProps {
  open: boolean;
  onClose: () => void;
  /** Roles this admin may hand out; the server applies the same rule. */
  roles: Array<{ value: UserRole; label: string }>;
  onInvited: (email: string) => void | Promise<void>;
}

/**
 * Direct invitation (feature #5b). The person skips the request form: the server stores an approved
 * request and emails the usual 48-hour invitation link, so activation runs through the existing flow.
 */
export function InviteMemberDialog({ open, onClose, roles, onInvited }: InviteMemberDialogProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole | ''>('');
  const [errors, setErrors] = useState<Partial<Record<InviteField, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const reset = () => {
    setName('');
    setEmail('');
    setRole('');
    setErrors({});
    setFormError(null);
  };

  const close = () => {
    reset();
    onClose();
  };

  const send = useMutation({
    mutationFn: () => inviteMember({ name: name.trim(), email: email.trim(), role: role as UserRole }),
    onSuccess: async (created) => {
      const sentTo = created.email ?? email.trim();
      reset();
      await onInvited(sentTo);
    },
    onError: (err) => {
      if (err instanceof ApiError && err.fieldErrors.length > 0) {
        const next: Partial<Record<InviteField, string>> = {};
        for (const fe of err.fieldErrors) {
          if (fe.field === 'name' || fe.field === 'email' || fe.field === 'role') next[fe.field] = fe.message;
        }
        setErrors(next);
        setFormError(Object.keys(next).length === 0 ? err.message : null);
        return;
      }
      setFormError(err instanceof Error ? err.message : S.failed);
    }
  });

  const submit = () => {
    const next: Partial<Record<InviteField, string>> = {};
    if (name.trim().length < 2) next.name = 'Enter their full name';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'Enter a valid email address';
    if (!role) next.role = S.rolePlaceholder;
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length === 0) send.mutate();
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title={S.title}
      description={S.description}
      actions={
        <>
          <Button variant="secondary" onClick={close}>
            {S.cancel}
          </Button>
          <Button variant="primary" isLoading={send.isPending} onClick={submit} data-testid="invite-send-btn">
            {S.send}
          </Button>
        </>
      }
    >
      <form
        className={styles.inviteForm}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        noValidate
      >
        <Field label={S.name} required error={errors.name}>
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoComplete="off" data-testid="invite-name" />
        </Field>
        <Field label={S.email} required error={errors.email}>
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} autoComplete="off" data-testid="invite-email" />
        </Field>
        <Field label={S.role} required error={errors.role}>
          <Select value={role} onChange={(e) => setRole(e.target.value as UserRole)} data-testid="invite-role">
            <option value="" disabled>
              {S.rolePlaceholder}
            </option>
            {roles.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </Select>
        </Field>
        {formError ? (
          <p role="alert" className={styles.inviteError} data-testid="invite-error">
            {formError}
          </p>
        ) : null}
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Dialog>
  );
}
