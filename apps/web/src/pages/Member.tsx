import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { z } from 'zod';
import type { Progress, WorkoutSession } from '@gymhage/contracts';
import { LanguageSwitch, useUser } from '../components/Layout.tsx';
import { Alert, Button, buttonClass, Card, Confirm, Field, LoadError, Loading } from '../components/ui.tsx';
import { api, forgetCsrf, type SessionInfo } from '../lib/api.ts';
import { clearDrafts, unsyncedCount } from '../lib/drafts.ts';
import { useI18n } from '../lib/i18n.tsx';
import { useCurrentPlan, useExercises, useHistory, useProgress } from '../lib/queries.ts';
import { MealSummary } from './Meals.tsx';
import { PlanView, weekdayNames } from './PlanView.tsx';
import { Body } from './Body.tsx';

function useStartWorkout() {
  const navigate = useNavigate();
  return useMutation({
    mutationFn: (dayIndex: number) => api<{ session: WorkoutSession }>('POST', '/workout-sessions', { dayIndex }),
    onSuccess: ({ session }) => navigate(`/app/workouts/session/${session.id}`),
  });
}

const NoPlan = () => {
  const { t } = useI18n();
  return <Card className="space-y-3"><p>{t('noPlan')}</p><Link className={buttonClass.primary} to="/app/onboarding">{t('makePlan')}</Link></Card>;
};

export function Dashboard() {
  const { t, tx, lang } = useI18n();
  const user = useUser();
  const current = useCurrentPlan(user.id);
  const progress = useProgress(user.id);
  const history = useHistory(user.id);
  const start = useStartWorkout();

  if (current.isPending) return <Loading />;
  if (current.isError) return <LoadError error={current.error} retry={() => void current.refetch()} />;
  const { plan, nextDayIndex, openSessionId } = current.data;
  const today = new Date();
  const day = plan?.days[nextDayIndex];
  const trainingDay = plan?.weekdays.includes(today.getDay());
  const doneToday = history.data?.some((s) => s.status === 'completed' && new Date(s.startedAt).toDateString() === today.toDateString());
  const recent = history.data?.find((s) => s.status === 'completed');

  return (
    <>
      <h1>{t('welcome')}, {user.name}</h1>
      {openSessionId ? (
        <Card><Link className={`${buttonClass.primary} w-full`} to={`/app/workouts/session/${openSessionId}`}>{t('resume')}</Link></Card>
      ) : !plan || !day ? (
        <NoPlan />
      ) : doneToday || !trainingDay ? (
        <Card className="space-y-2">
          <h2>{t(doneToday ? 'doneToday' : 'restDay')}</h2>
          <p className="text-muted">{t('restText')}</p>
          <p className="text-sm">{t('next')}: {tx(day.name)} · {weekdayNames(lang)[nextWeekday(plan.weekdays, today.getDay())]}</p>
          <Link className="inline-block py-2 underline" to="/app/workouts">{t('plan')}</Link>
        </Card>
      ) : (
        <Card className="space-y-3">
          <p className="text-sm text-accent">{t('today')}</p>
          <h2>{tx(day.name)}</h2>
          <p className="text-muted">{day.exercises.length} {t('exercises').toLowerCase()} · {t('estimate')} {day.estimatedMinutes} {t('minutes')}</p>
          {start.isError && <Alert>{t('offlineError')}</Alert>}
          <Button className="w-full" onClick={() => start.mutate(nextDayIndex)} disabled={start.isPending}>{t('start')}</Button>
        </Card>
      )}
      {progress.data && plan && (
        <Card>
          <h2>{t('thisWeek')}</h2>
          <p className="text-3xl font-extrabold">{progress.data.completedLast7Days} <span className="text-base font-normal text-muted">/ {progress.data.plannedPerWeek} {t('ofPlanned')}</span></p>
          <Link className="inline-block py-2 underline" to="/app/progress">{t('progress')}</Link>
        </Card>
      )}
      <MealSummary />
      {history.data && (
        <Card>
          <h2>{t('history')}</h2>
          {recent
            ? <Link className="inline-block py-2 underline" to={`/app/workouts/session/${recent.id}`}>{tx(recent.dayName)} · {new Date(recent.startedAt).toLocaleDateString()} · {recent.completedSets}/{recent.plannedSets} {t('sets')}</Link>
            : <p className="text-muted">{t('noHistory')}</p>}
        </Card>
      )}
    </>
  );
}

const nextWeekday = (days: number[], from: number) => [1, 2, 3, 4, 5, 6, 7].map((n) => (from + n) % 7).find((d) => days.includes(d)) ?? from;

export function WorkoutPlan() {
  const { t } = useI18n();
  const user = useUser();
  const current = useCurrentPlan(user.id);
  const exercises = useExercises();
  const start = useStartWorkout();
  if (current.isPending || exercises.isPending) return <Loading />;
  if (current.isError) return <LoadError error={current.error} retry={() => void current.refetch()} />;
  const { plan, openSessionId } = current.data;
  return (
    <>
      <h1>{t('yourPlan')}</h1>
      <nav className="flex flex-wrap gap-2">
        <Link className={buttonClass.secondary} to="/app/workouts/history">{t('history')}</Link>
        <Link className={buttonClass.secondary} to="/app/exercises">{t('exercises')}</Link>
        <Link className={buttonClass.secondary} to="/app/onboarding">{t('editPlan')}</Link>
      </nav>
      {openSessionId && <Link className={`${buttonClass.primary} w-full`} to={`/app/workouts/session/${openSessionId}`}>{t('resume')}</Link>}
      {start.isError && <Alert>{t('offlineError')}</Alert>}
      {plan ? (
        <PlanView
          plan={plan} exercises={exercises.data ?? []} linkExercises
          action={openSessionId ? undefined : (i) => <Button variant="secondary" onClick={() => start.mutate(i)} disabled={start.isPending}>{t('startThis')}</Button>}
        />
      ) : <NoPlan />}
    </>
  );
}

export function History() {
  const { t, tx } = useI18n();
  const history = useHistory(useUser().id);
  if (history.isPending) return <Loading />;
  if (history.isError) return <LoadError error={history.error} retry={() => void history.refetch()} />;
  return (
    <>
      <h1>{t('history')}</h1>
      {history.data.length === 0 && <p className="text-muted">{t('noHistory')}</p>}
      <ul className="space-y-2">
        {history.data.map((s) => (
          <li key={s.id}>
            <Link to={`/app/workouts/session/${s.id}`} className="block rounded-2xl bg-surface p-4 hover:bg-raised">
              <span className="font-bold">{tx(s.dayName)}</span>
              <span className="block text-sm text-muted">
                {new Date(s.startedAt).toLocaleDateString()} · {t(s.status === 'paused' ? 'paused' : s.status)} · {s.completedSets}/{s.plannedSets} {t('sets')}
                {s.durationMin !== null && ` · ${s.durationMin} ${t('minutes')}`}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

export function Chart({ label, points }: { label: string; points: { date: string; value: number }[] }) {
  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const xy = points.map((p, i) => `${10 + (i * 280) / (points.length - 1)},${70 - ((p.value - min) / span) * 60}`);
  return (
    <figure>
      <figcaption className="text-sm text-muted">{label}: {values[0]} → {values.at(-1)}</figcaption>
      <svg viewBox="0 0 300 80" className="w-full" role="img" aria-label={`${label}: ${values.join(', ')}`}>
        <polyline points={xy.join(' ')} fill="none" stroke="var(--color-accent)" strokeWidth="2" />
        {xy.map((p, i) => <circle key={i} cx={p.split(',')[0]} cy={p.split(',')[1]} r="3" fill="var(--color-accent)" />)}
      </svg>
    </figure>
  );
}

function ExerciseProgress({ name, points }: { name: string; points: Progress['exercises'][number]['points'] }) {
  const { t } = useI18n();
  const weighted = points.flatMap((p) => (p.topWeightKg === null ? [] : [{ date: p.date, value: p.topWeightKg }]));
  return (
    <Card className="space-y-2">
      <h3 className="font-bold">{name}</h3>
      {points.length < 2 ? <p className="text-sm text-muted">{t('needMore')}</p>
        : weighted.length >= 2 ? <Chart label={t('topWeight')} points={weighted} />
        : <Chart label={t('totalReps')} points={points.map((p) => ({ date: p.date, value: p.totalReps }))} />}
      <table className="w-full text-left text-sm">
        <thead className="text-muted"><tr><th className="font-normal">{t('date')}</th><th className="font-normal">{t('topWeight')}</th><th className="font-normal">{t('totalReps')}</th></tr></thead>
        <tbody>{points.slice(-5).map((p) => <tr key={p.date}><td>{new Date(p.date).toLocaleDateString()}</td><td>{p.topWeightKg ?? '—'}</td><td>{p.totalReps}</td></tr>)}</tbody>
      </table>
    </Card>
  );
}

export function ProgressPage() {
  const { t } = useI18n();
  const progress = useProgress(useUser().id);
  const exercises = useExercises();
  if (progress.isPending) return <Loading />;
  if (progress.isError) return <LoadError error={progress.error} retry={() => void progress.refetch()} />;
  const p = progress.data;
  return (
    <>
      <h1>{t('progress')}</h1>
      <div className="grid grid-cols-2 gap-3">
        <Card><p className="text-sm text-muted">{t('totalCompleted')}</p><p className="text-3xl font-extrabold" data-testid="total-completed">{p.totalCompleted}</p></Card>
        <Card><p className="text-sm text-muted">{t('thisWeek')}</p><p className="text-3xl font-extrabold">{p.completedLast7Days}<span className="text-base font-normal text-muted"> / {p.plannedPerWeek}</span></p></Card>
      </div>
      <Body />
      <h2>{t('byExercise')}</h2>
      {p.exercises.length === 0 && <p className="text-muted">{t('noHistory')}</p>}
      {p.exercises.map((x) => <ExerciseProgress key={x.exerciseId} name={exercises.data?.find((e) => e.id === x.exerciseId)?.name ?? x.exerciseId} points={x.points} />)}
    </>
  );
}

const passwordSchema = z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(10).max(128) });

export function ProfilePage() {
  const { t } = useI18n();
  const user = useUser();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [warn, setWarn] = useState(false);
  const form = useForm({ resolver: zodResolver(passwordSchema), defaultValues: { currentPassword: '', newPassword: '' } });
  const change = useMutation({
    mutationFn: (v: z.infer<typeof passwordSchema>) => api<SessionInfo>('POST', '/auth/change-password', v),
    onSuccess: () => form.reset(),
  });
  const logout = useMutation({
    mutationFn: async () => {
      await api('POST', '/auth/logout');
      await clearDrafts(user.id);
    },
    onSuccess: () => {
      forgetCsrf();
      navigate('/', { replace: true });
      queryClient.clear();
    },
  });
  return (
    <>
      <h1>{t('profile')}</h1>
      <Card className="space-y-2"><p className="font-bold">{user.name}</p><p className="break-all text-muted">{user.email}</p></Card>
      <div className="flex flex-wrap gap-2">
        <Link className={buttonClass.secondary} to="/app/onboarding">{t('editPlan')}</Link>
        <LanguageSwitch />
      </div>
      <Card>
        <form noValidate className="space-y-2" onSubmit={form.handleSubmit((v) => change.mutate(v))}>
          <h2>{t('changePassword')}</h2>
          <Field label={t('currentPassword')} type="password" autoComplete="current-password" error={form.formState.errors.currentPassword && t('required')} {...form.register('currentPassword')} />
          <Field label={t('newPassword')} type="password" autoComplete="new-password" hint={t('passwordHint')} error={form.formState.errors.newPassword && t('passwordHint')} {...form.register('newPassword')} />
          {change.isError && <Alert>{t('badLogin')}</Alert>}
          {change.isSuccess && <p role="status" className="text-ok">✓ {t('saved')}</p>}
          <Button type="submit" variant="secondary" disabled={change.isPending}>{t('changePassword')}</Button>
        </form>
      </Card>
      {logout.isError && <Alert>{t('offlineError')}</Alert>}
      <Button variant="danger" onClick={async () => ((await unsyncedCount(user.id)) ? setWarn(true) : logout.mutate())}>{t('signOut')}</Button>
      <Confirm open={warn} message={t('unsyncedLogout')} onClose={() => setWarn(false)} onConfirm={() => { setWarn(false); logout.mutate(); }} />
    </>
  );
}
