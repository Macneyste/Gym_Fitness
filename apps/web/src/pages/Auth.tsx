import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useState, type FormEventHandler, type ReactNode } from 'react';
import { useForm, type FieldErrors, type UseFormRegisterReturn } from 'react-hook-form';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { forgotSchema, loginSchema, registerSchema, resetSchema } from '@gymhage/contracts';
import { Alert, Button, Field } from '../components/ui.tsx';
import { api, RequestError, type SessionInfo } from '../lib/api.ts';
import { useI18n, type Key } from '../lib/i18n.tsx';
import { useSession } from '../lib/queries.ts';

const errorKey: Record<string, Key> = {
  network: 'offlineError', invalid_credentials: 'badLogin', registration_failed: 'registerFailed',
  rate_limited: 'rateLimited', invalid_token: 'badToken',
};
const fieldError: Record<string, Key> = { email: 'invalidEmail', password: 'passwordHint', name: 'required' };

type FieldDef = { label: Key; type: string; autoComplete: string; hint?: Key; input: UseFormRegisterReturn };

function useSubmitError() {
  const [error, setError] = useState<Key | null>(null);
  const run = async (task: () => Promise<void>) => {
    setError(null);
    try {
      await task();
    } catch (e) {
      setError((e instanceof RequestError && errorKey[e.code]) || 'genericError');
    }
  };
  return { error, run };
}

function AuthForm({ title, submit, fields, errors, error, busy, onSubmit, children }: {
  title: Key; submit: Key; fields: FieldDef[]; errors: FieldErrors; error: Key | null; busy: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>; children?: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <form noValidate className="mx-auto max-w-sm space-y-3 py-6" onSubmit={onSubmit}>
      <h1>{t(title)}</h1>
      {error && <Alert>{t(error)}</Alert>}
      {fields.map((f) => (
        <Field
          key={f.input.name} label={t(f.label)} type={f.type} autoComplete={f.autoComplete} hint={f.hint && t(f.hint)}
          error={errors[f.input.name] && t(fieldError[f.input.name] ?? 'required')} {...f.input}
        />
      ))}
      <Button type="submit" className="w-full" disabled={busy}>{t(submit)}</Button>
      {children}
    </form>
  );
}

function useSignedIn() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return (info: SessionInfo, to: string) => {
    queryClient.removeQueries({ queryKey: ['private'] });
    queryClient.setQueryData(['session'], info);
    navigate(to, { replace: true });
  };
}

export function Login() {
  const { t } = useI18n();
  const done = useSignedIn();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/app';
  const session = useSession();
  const { error, run } = useSubmitError();
  const form = useForm({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });
  const { errors, isSubmitting } = form.formState;
  if (session.data?.user && !isSubmitting) return <Navigate to={from} replace />;
  return (
    <AuthForm
      title="signIn" submit="signIn" error={error} errors={errors} busy={isSubmitting}
      onSubmit={form.handleSubmit((v) => run(async () => done(await api<SessionInfo>('POST', '/auth/login', v), from)))}
      fields={[
        { label: 'email', type: 'email', autoComplete: 'email', input: form.register('email') },
        { label: 'password', type: 'password', autoComplete: 'current-password', input: form.register('password') },
      ]}
    >
      <p className="flex justify-between text-sm">
        <Link className="underline" to="/forgot-password">{t('forgot')}</Link>
        <Link className="underline" to="/register">{t('register')}</Link>
      </p>
    </AuthForm>
  );
}

export function Register() {
  const { t, lang } = useI18n();
  const done = useSignedIn();
  const { error, run } = useSubmitError();
  const form = useForm({ resolver: zodResolver(registerSchema), defaultValues: { name: '', email: '', password: '' } });
  const { errors, isSubmitting } = form.formState;
  return (
    <AuthForm
      title="register" submit="register" error={error} errors={errors} busy={isSubmitting}
      onSubmit={form.handleSubmit((v) => run(async () => done(await api<SessionInfo>('POST', '/auth/register', { ...v, language: lang }), '/app/onboarding')))}
      fields={[
        { label: 'name', type: 'text', autoComplete: 'given-name', input: form.register('name') },
        { label: 'email', type: 'email', autoComplete: 'email', input: form.register('email') },
        { label: 'password', type: 'password', autoComplete: 'new-password', hint: 'passwordHint', input: form.register('password') },
      ]}
    >
      <p className="text-sm"><Link className="underline" to="/login">{t('signIn')}</Link></p>
    </AuthForm>
  );
}

export function ForgotPassword() {
  const { t } = useI18n();
  const [sent, setSent] = useState(false);
  const { error, run } = useSubmitError();
  const form = useForm({ resolver: zodResolver(forgotSchema), defaultValues: { email: '' } });
  const { errors, isSubmitting } = form.formState;
  return (
    <AuthForm
      title="forgot" submit="sendLink" error={error} errors={errors} busy={isSubmitting}
      onSubmit={form.handleSubmit((v) => run(async () => { await api('POST', '/auth/forgot-password', v); setSent(true); }))}
      fields={[{ label: 'email', type: 'email', autoComplete: 'email', input: form.register('email') }]}
    >
      {sent && <p role="status" className="text-ok">✓ {t('forgotSent')}</p>}
    </AuthForm>
  );
}

export function ResetPassword() {
  const { t } = useI18n();
  const [finished, setFinished] = useState(false);
  const token = useLocation().hash.slice(1);
  const { error, run } = useSubmitError();
  const form = useForm({ resolver: zodResolver(resetSchema), values: { token, password: '' } });
  const { errors, isSubmitting } = form.formState;
  if (!resetSchema.shape.token.safeParse(token).success) return <div className="py-6"><Alert>{t('badToken')}</Alert></div>;
  return (
    <AuthForm
      title="setPassword" submit="setPassword" error={error} errors={errors} busy={isSubmitting}
      onSubmit={form.handleSubmit((v) => run(async () => { await api('POST', '/auth/reset-password', v); setFinished(true); }))}
      fields={[{ label: 'newPassword', type: 'password', autoComplete: 'new-password', hint: 'passwordHint', input: form.register('password') }]}
    >
      {finished && <p role="status" className="text-ok">✓ {t('resetDone')} <Link className="underline" to="/login">{t('signIn')}</Link></p>}
    </AuthForm>
  );
}
