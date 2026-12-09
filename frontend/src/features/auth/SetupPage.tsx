import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout, authStyles } from '../../layouts/AuthLayout';
import { Button, ButtonLink, Field, PasswordInput, Skeleton, TextInput } from '../../components/ui';
import { ApiError } from '../../api/client';
import { fetchSetupStatus, submitFirstRunSetup } from '../../api/endpoints';
import { STRINGS } from '../../strings/en';
import { SETUP_STRINGS as S } from '../../strings/setup';

const setupSchema = z
  .object({
    setupCode: z.string().trim().min(1, 'Enter the setup code.'),
    name: z.string().trim().min(2, 'Name must be 2 to 100 characters.').max(100, 'Name must be 2 to 100 characters.'),
    username: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9][a-z0-9._-]{2,29}$/, S.usernameHint),
    email: z.string().trim().email('Enter a valid email address.'),
    password: z.string().min(12, 'The owner password must be at least 12 characters long.'),
    confirmPassword: z.string().min(1, 'Confirm the password.')
  })
  .refine((v) => v.password === v.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match.' });

type SetupFormValues = z.infer<typeof setupSchema>;
const FIELDS = ['setupCode', 'name', 'username', 'email', 'password'] as const;

/**
 * First-run setup (pick-list #5). On a new install with no owner, the person who deployed TraceX creates the
 * owner (super-admin) account here with the server's setup code. The server locks the page after that.
 */
export function SetupPage() {
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const statusQuery = useQuery({ queryKey: ['setup', 'status'], queryFn: fetchSetupStatus, retry: false });

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting }
  } = useForm<SetupFormValues>({
    resolver: zodResolver(setupSchema),
    defaultValues: { setupCode: '', name: '', username: '', email: '', password: '', confirmPassword: '' }
  });

  const onSubmit = async (values: SetupFormValues) => {
    setServerError(null);
    try {
      await submitFirstRunSetup({
        setupCode: values.setupCode,
        name: values.name,
        username: values.username,
        email: values.email,
        password: values.password
      });
      navigate('/login?setup=done', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        let mapped = false;
        for (const fe of err.fieldErrors) {
          if ((FIELDS as readonly string[]).includes(fe.field)) {
            setError(fe.field as (typeof FIELDS)[number], { message: fe.message });
            mapped = true;
          }
        }
        if (!mapped) setServerError(err.message);
        if (err.status === 409) void statusQuery.refetch();
      } else {
        setServerError(S.failed);
      }
    }
  };

  const status = statusQuery.data;
  const closed = statusQuery.isSuccess && (!status?.setupRequired || !status.setupEnabled);

  return (
    <AuthLayout
      title={closed ? (status?.setupRequired ? S.offTitle : S.doneTitle) : S.title}
      subtitle={closed ? (status?.setupRequired ? S.offBody : S.doneBody) : S.subtitle}
      // When setup is closed the page already has a "Go to sign in" button, so the footer link would repeat it.
      footerLinks={closed ? undefined : <Link to="/login">{STRINGS.auth.backToLogin}</Link>}
    >
      {statusQuery.isPending ? (
        <Skeleton label={S.loading} />
      ) : closed ? (
        <div data-testid="setup-closed">
          <ButtonLink to="/login" variant="primary">
            {S.goToLogin}
          </ButtonLink>
        </div>
      ) : (
        <>
          {serverError || statusQuery.isError ? (
            <div role="alert" className={`${authStyles.authBanner} ${authStyles.authBannerDanger}`} data-testid="setup-error">
              {serverError ?? (statusQuery.error instanceof Error ? statusQuery.error.message : S.failed)}
            </div>
          ) : null}
          <form onSubmit={handleSubmit(onSubmit)} noValidate data-testid="setup-form">
            <Field label={S.codeLabel} required helpText={S.codeHint} error={errors.setupCode?.message}>
              <PasswordInput autoComplete="off" {...register('setupCode')} data-testid="setup-code" />
            </Field>
            <Field label={S.nameLabel} required error={errors.name?.message}>
              <TextInput autoComplete="name" {...register('name')} data-testid="setup-name" />
            </Field>
            <Field label={S.usernameLabel} required helpText={S.usernameHint} error={errors.username?.message}>
              <TextInput autoComplete="username" {...register('username')} data-testid="setup-username" />
            </Field>
            <Field label={S.emailLabel} required error={errors.email?.message}>
              <TextInput type="email" autoComplete="email" {...register('email')} data-testid="setup-email" />
            </Field>
            <Field label={S.passwordLabel} required helpText={S.passwordHint} error={errors.password?.message}>
              <PasswordInput autoComplete="new-password" {...register('password')} data-testid="setup-password" />
            </Field>
            <Field label={S.confirmLabel} required error={errors.confirmPassword?.message}>
              <PasswordInput autoComplete="new-password" {...register('confirmPassword')} data-testid="setup-confirm" />
            </Field>
            <Button type="submit" variant="primary" fullWidth isLoading={isSubmitting} data-testid="setup-submit">
              {S.submit}
            </Button>
          </form>
        </>
      )}
    </AuthLayout>
  );
}
