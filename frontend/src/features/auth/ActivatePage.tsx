import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthLayout, authStyles } from '../../layouts/AuthLayout';
import { Button, Field, PasswordInput, TextInput } from '../../components/ui';
import { apiRequest, ApiError } from '../../api/client';
import { STRINGS } from '../../strings/en';

const A = STRINGS.auth;

const activateSchema = z
  .object({
    token: z.string().trim().min(1, A.inviteTokenRequired),
    password: z.string().min(8, A.passwordTooShort),
    confirmPassword: z.string().min(1, A.confirmPasswordRequired)
  })
  .refine((vals) => vals.password === vals.confirmPassword, {
    path: ['confirmPassword'],
    message: A.passwordsDiffer
  });

type ActivateFormValues = z.infer<typeof activateSchema>;

/**
 * Plain words for a refused invitation (UI fix wave 3). The server sends AUTH_INVALID_TOKEN with a
 * short reason; "already been used" and "has expired" get their own advice, anything else the general one.
 */
export function inviteProblemMessage(serverMessage: string): string {
  const m = serverMessage.toLowerCase();
  if (m.includes('already been used')) return A.inviteUsed;
  if (m.includes('has expired')) return A.inviteExpired;
  return A.inviteInvalid;
}

export function ActivatePage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const initialToken = searchParams.get('token')?.trim() ?? '';
  // The invitation email links here with ?token=. Then the code field is not shown (UI fix wave 3).
  const tokenFromLink = initialToken !== '';
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting }
  } = useForm<ActivateFormValues>({
    resolver: zodResolver(activateSchema),
    defaultValues: {
      token: initialToken,
      password: '',
      confirmPassword: ''
    }
  });

  const onSubmit = async (values: ActivateFormValues) => {
    setServerError(null);
    try {
      const res = await apiRequest<{ email?: string; username?: string; message?: string }>(
        '/api/v1/auth/activate',
        {
          method: 'POST',
          body: {
            token: values.token,
            password: values.password
          },
          skipAuth: true,
          skipUnauthorizedRedirect: true
        }
      );
      const email = res.data.email ?? '';
      const username = res.data.username ?? '';
      const query = email ? `?email=${encodeURIComponent(email)}` : '';
      navigate(`/verify-otp${query}`, {
        state: { email, username }
      });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'AUTH_INVALID_TOKEN') {
          setServerError(inviteProblemMessage(err.message));
          return;
        }
        for (const fe of err.fieldErrors) {
          if (fe.field === 'token' || fe.field === 'password') {
            setError(fe.field, { message: fe.message });
          }
        }
        setServerError(err.message);
      } else {
        setServerError(A.activateFailed);
      }
    }
  };

  return (
    <AuthLayout
      title={A.activateTitle}
      subtitle={A.activateSubtitle}
      footerLinks={<Link to="/login">{A.backToLogin}</Link>}
    >
      {serverError ? (
        <div role="alert" className={`${authStyles.authBanner} ${authStyles.authBannerDanger}`} data-testid="activate-error">
          {serverError}
        </div>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        {tokenFromLink ? (
          <>
            <input type="hidden" {...register('token')} />
            <p className={authStyles.authSubtitle} data-testid="invite-from-link">
              {A.inviteFromLink}
            </p>
          </>
        ) : (
          <Field label={A.inviteTokenLabel} required error={errors.token?.message}>
            <TextInput placeholder={A.inviteTokenPlaceholder} autoComplete="off" {...register('token')} />
          </Field>
        )}

        <Field label={A.newPasswordLabel} required helpText={A.passwordHint} error={errors.password?.message}>
          <PasswordInput autoComplete="new-password" placeholder={A.newPasswordPlaceholder} {...register('password')} />
        </Field>

        <Field label={A.confirmPasswordLabel} required error={errors.confirmPassword?.message}>
          <PasswordInput
            autoComplete="new-password"
            placeholder={A.confirmPasswordPlaceholder}
            {...register('confirmPassword')}
          />
        </Field>

        <Button type="submit" variant="primary" fullWidth isLoading={isSubmitting}>
          {A.activateBtn}
        </Button>
      </form>
    </AuthLayout>
  );
}
