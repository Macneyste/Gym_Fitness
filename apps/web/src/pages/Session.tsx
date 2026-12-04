import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { EFFORTS, type Exercise, type SessionExercise, type SetLog, type WorkoutSession } from '@gymhage/contracts';
import { useUser } from '../components/Layout.tsx';
import { Alert, Button, buttonClass, Card, Chips, Confirm, inputClass, LoadError, Loading } from '../components/ui.tsx';
import { loadSync } from '../lib/drafts.ts';
import { useI18n } from '../lib/i18n.tsx';
import { useExercises } from '../lib/queries.ts';
import type { SessionSync } from '../lib/sync.ts';
import { clock, elapsedSeconds, secondsLeft } from '../lib/timer.ts';
import { ExerciseGuide } from './Exercises.tsx';

export function SessionPage() {
  const { id = '' } = useParams();
  const user = useUser();
  const [sync, setSync] = useState<SessionSync | null>(null);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(() => {
    setError(null);
    loadSync(user.id, id).then(setSync, setError);
  }, [user.id, id]);
  useEffect(load, [load]);

  if (error) return <LoadError error={error} retry={load} />;
  if (!sync || sync.draft.session.id !== id) return <Loading />;
  return <Workout sync={sync} />;
}

function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, 500);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  return now;
}

function Workout({ sync }: { sync: SessionSync }) {
  const { t, tx } = useI18n();
  const user = useUser();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const exercises = useExercises();
  const draft = useSyncExternalStore(sync.subscribe, sync.snapshot);
  const { session, status } = draft;
  const [ask, setAsk] = useState<'completed' | 'abandoned' | null>(null);
  const finished = session.status === 'completed' || session.status === 'abandoned';
  const paused = session.status === 'paused';

  useEffect(() => {
    if (status === 'synced') void queryClient.invalidateQueries({ queryKey: ['private', user.id] });
  }, [status, session.status, queryClient, user.id]);

  const update = (change: (s: WorkoutSession) => WorkoutSession) => void sync.update(change);
  const updateExercise = (key: string, change: (e: SessionExercise) => SessionExercise) =>
    update((s) => ({ ...s, exercises: s.exercises.map((e) => (e.key === key ? change(e) : e)) }));

  const togglePause = () =>
    update((s) =>
      s.status === 'paused'
        ? { ...s, status: 'active', pausedAt: null, pausedMs: s.pausedMs + Math.max(0, Date.now() - Date.parse(s.pausedAt!)) }
        : { ...s, status: 'paused', pausedAt: new Date().toISOString(), restEndsAt: null },
    );

  const end = (kind: 'completed' | 'abandoned') => {
    setAsk(null);
    const saved = sync.update((s) => ({
      ...s, status: kind, restEndsAt: null, finishedAt: new Date().toISOString(),
      pausedAt: null, pausedMs: s.pausedMs + (s.pausedAt ? Math.max(0, Date.now() - Date.parse(s.pausedAt)) : 0),
    }));
    if (kind === 'completed') return window.scrollTo(0, 0);
    // Wait for the save (or its offline failure) so Home does not show a stale "resume".
    void saved.then(async () => {
      await queryClient.invalidateQueries({ queryKey: ['private', user.id] });
      navigate('/app');
    });
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1>{tx(session.dayName)}</h1>
        {!finished && <Elapsed session={session} />}
      </div>
      <SyncBadge sync={sync} />
      {finished && <Summary session={session} />}
      {!finished && (
        <Button variant="secondary" onClick={togglePause}>{t(paused ? 'resumeShort' : 'pause')}</Button>
      )}
      {paused && <p role="status" className="text-accent">⏸ {t('paused')}</p>}

      {session.exercises.map((e) => (
        <ExerciseCard
          key={e.key} log={e} exercises={exercises.data ?? []} locked={finished || paused || status === 'conflict'}
          change={(fn) => updateExercise(e.key, fn)}
          startRest={() => update((s) => ({ ...s, restEndsAt: new Date(Date.now() + e.planned.restSec * 1000).toISOString() }))}
        />
      ))}

      {!finished ? (
        <Card className="space-y-3">
          <label className="block text-sm">
            {t('feedback')}
            <textarea className={`${inputClass} py-2`} rows={3} maxLength={1000} value={session.feedback} onChange={(ev) => update((s) => ({ ...s, feedback: ev.target.value }))} />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button className="grow" onClick={() => setAsk('completed')}>{t('finish')}</Button>
            <Button variant="danger" onClick={() => setAsk('abandoned')}>{t('discard')}</Button>
          </div>
        </Card>
      ) : (
        <Link className={`${buttonClass.primary} w-full`} to="/app/progress">{t('progress')}</Link>
      )}
      {!finished && <RestTimer endsAt={session.restEndsAt} set={(restEndsAt) => update((s) => ({ ...s, restEndsAt }))} />}
      <Confirm open={ask !== null} message={t(ask === 'abandoned' ? 'discardConfirm' : 'finishConfirm')} onClose={() => setAsk(null)} onConfirm={() => end(ask!)} />
    </>
  );
}

function Elapsed({ session }: { session: WorkoutSession }) {
  const { t } = useI18n();
  return <p className="tabular-nums text-muted">{t('elapsed')}: {clock(elapsedSeconds(session, useNow()))}</p>;
}

function SyncBadge({ sync }: { sync: SessionSync }) {
  const { t } = useI18n();
  const { status } = useSyncExternalStore(sync.subscribe, sync.snapshot);
  if (status === 'conflict') {
    return (
      <div className="space-y-2">
        <Alert>{t('conflict')}</Alert>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => void sync.resolve('mine')}>{t('keepMine')}</Button>
          <Button variant="secondary" onClick={() => void sync.resolve('server')}>{t('keepServer')}</Button>
        </div>
      </div>
    );
  }
  const text = { synced: 'synced', saving: 'saving', pending: 'pendingSync', failed: 'syncFailed', signedOut: 'signInAgain' } as const;
  const problem = status !== 'synced' && status !== 'saving';
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <p role="status" data-testid="sync-status" data-status={status} className={problem ? 'text-bad' : 'text-ok'}>
        {status === 'synced' ? '✓' : status === 'saving' ? '…' : '⚠'} {t(text[status])}
      </p>
      {(status === 'pending' || status === 'failed') && <Button variant="secondary" onClick={() => void sync.flush()}>{t('retry')}</Button>}
      {status === 'signedOut' && <Link className="underline" to="/login">{t('signIn')}</Link>}
    </div>
  );
}

function Summary({ session }: { session: WorkoutSession }) {
  const { t } = useI18n();
  const done = session.exercises.reduce((n, e) => n + e.sets.filter((s) => s.completedAt && !s.warmup).length, 0);
  const planned = session.exercises.reduce((n, e) => n + e.planned.sets, 0);
  return (
    <Card className="space-y-1">
      <h2>{t('summary')}: {t(session.status === 'abandoned' ? 'abandoned' : 'completed')}</h2>
      <p>{t('actualDuration')}: {Math.round(elapsedSeconds(session) / 60)} {t('minutes')}</p>
      <p>{t('completedSets')}: {done} / {planned}</p>
      <p>{t('skippedCount')}: {session.exercises.filter((e) => e.skipped).length}</p>
      {session.feedback && <p className="text-muted">{session.feedback}</p>}
    </Card>
  );
}

function RestTimer({ endsAt, set }: { endsAt: string | null; set: (v: string | null) => void }) {
  const { t } = useI18n();
  const left = secondsLeft(endsAt, useNow());
  if (!endsAt) return null;
  const shift = (seconds: number) => set(new Date(Math.max(Date.now(), Date.parse(endsAt)) + seconds * 1000).toISOString());
  return (
    <div role="timer" aria-label={t('restTimer')} className="sticky bottom-20 z-10 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-accent bg-raised p-3 md:bottom-4">
      <p className="text-xl font-bold tabular-nums">{left ? `${t('rest')} ${clock(left)}` : `✓ ${t('restOver')}`}</p>
      <div className="flex gap-2">
        <Button variant="secondary" onClick={() => shift(-15)} disabled={!left}>{t('less15')}</Button>
        <Button variant="secondary" onClick={() => shift(15)}>{t('add15')}</Button>
        <Button variant="secondary" onClick={() => set(null)}>{t('stopRest')}</Button>
      </div>
    </div>
  );
}

function ExerciseCard({ log, exercises, locked, change, startRest }: {
  log: SessionExercise; exercises: Exercise[]; locked: boolean;
  change: (fn: (e: SessionExercise) => SessionExercise) => void; startRest: () => void;
}) {
  const { t, tx } = useI18n();
  const [missing, setMissing] = useState<number | null>(null);
  const info = exercises.find((x) => x.id === log.exerciseId);
  const name = info?.name ?? log.exerciseId;
  const isPlanned = log.exerciseId === log.plannedExerciseId;
  const options = [log.plannedExerciseId, ...log.planned.alternatives];
  const anyDone = log.sets.some((s) => s.completedAt);

  const setSet = (i: number, patch: Partial<SetLog>) =>
    change((e) => ({ ...e, sets: e.sets.map((s, j) => (j === i ? { ...s, ...patch } : s)) }));
  const number = (v: string, max: number) => (v === '' || Number.isNaN(Number(v)) ? null : Math.min(max, Math.max(0, Number(v))));

  function complete(i: number) {
    if (!log.sets[i]!.reps) return setMissing(i);
    setMissing(null);
    setSet(i, { completedAt: new Date().toISOString() });
    startRest();
  }

  return (
    <Card className="space-y-3">
      <div>
        <h2>{name}</h2>
        <p className="text-sm text-muted">{log.planned.sets} {t('sets')} × {log.planned.repMin}–{log.planned.repMax} · {t('rest')} {log.planned.restSec} {t('seconds')}</p>
      </div>
      {info && (
        <details>
          <summary className="min-h-11 cursor-pointer py-2 text-accent">{t('howTo')}</summary>
          <ExerciseGuide exercise={info} />
        </details>
      )}
      {isPlanned && log.previous && (
        <p className="text-sm">{t('previous')}: {log.previous.sets.map((s) => (s.weightKg ? `${s.weightKg} kg × ${s.reps}` : `${s.reps}`)).join(', ')}</p>
      )}
      {isPlanned && (
        <div className="rounded-xl bg-raised p-3 text-sm">
          <p><strong>{t('suggested')}:</strong> {tx(log.suggestion.reason)}</p>
          {log.suggestion.weightKg !== null && !locked && (
            <Button
              variant="secondary" className="mt-2"
              onClick={() => change((e) => ({ ...e, sets: e.sets.map((s) => (s.completedAt || s.warmup ? s : { ...s, weightKg: e.suggestion.weightKg })) }))}
            >
              {t('useWeight')} {log.suggestion.weightKg} kg
            </Button>
          )}
        </div>
      )}

      {log.skipped ? (
        <p className="text-muted">↷ {t('skipped')}</p>
      ) : (
        <ol className="space-y-2">
          {log.sets.map((s, i) => {
            const done = !!s.completedAt;
            const label = `${name}, ${t('set')} ${i + 1}`;
            return (
              <li key={i} className={`rounded-xl border p-2 ${done ? 'border-ok' : 'border-line'}`}>
                <div className="flex items-end gap-2">
                  <span className="w-8 pb-3 text-center font-bold">{i + 1}</span>
                  <label className="min-w-0 flex-1 text-xs text-muted">
                    {t('weight')}
                    <input className={inputClass} type="number" inputMode="decimal" min={0} max={500} step={0.5} aria-label={`${label}: ${t('weight')}`}
                      value={s.weightKg ?? ''} disabled={locked || done} onChange={(ev) => setSet(i, { weightKg: number(ev.target.value, 500) })} />
                  </label>
                  <label className="min-w-0 flex-1 text-xs text-muted">
                    {t('reps')}
                    <input className={inputClass} type="number" inputMode="numeric" min={0} max={200} aria-label={`${label}: ${t('reps')}`} aria-invalid={missing === i}
                      value={s.reps ?? ''} disabled={locked || done}
                      onChange={(ev) => { const n = number(ev.target.value, 200); setSet(i, { reps: n === null ? null : Math.round(n) }); }} />
                  </label>
                  {done ? (
                    <Button variant="secondary" disabled={locked} aria-label={`${t('undo')}: ${label}`} onClick={() => setSet(i, { completedAt: null })}>✓ {t('undo')}</Button>
                  ) : (
                    <Button disabled={locked} aria-label={`${t('complete')}: ${label}`} onClick={() => complete(i)}>{t('complete')}</Button>
                  )}
                </div>
                <label className="mt-1 flex min-h-8 items-center gap-2 pl-10 text-xs text-muted">
                  <input type="checkbox" className="size-4 accent-primary" checked={s.warmup} disabled={locked || done} onChange={(ev) => setSet(i, { warmup: ev.target.checked })} />
                  {t('warmup')}
                </label>
                {missing === i && <p role="alert" className="pl-10 text-sm text-bad">⚠ {t('needReps')}</p>}
              </li>
            );
          })}
        </ol>
      )}

      <fieldset disabled={locked} className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {!log.skipped && log.sets.length < 12 && (
            <Button variant="secondary" onClick={() => change((e) => ({ ...e, sets: [...e.sets, { reps: null, weightKg: null, warmup: false, completedAt: null }] }))}>+ {t('addSet')}</Button>
          )}
          <Button variant="secondary" onClick={() => change((e) => ({ ...e, skipped: !e.skipped }))}>{t(log.skipped ? 'unskip' : 'skip')}</Button>
        </div>
        {options.length > 1 && (
          <label className="block text-sm">
            {t('substitute')}
            {/* Substituting after logging sets would attach them to the wrong exercise. */}
            <select className={inputClass} value={log.exerciseId} disabled={anyDone} onChange={(ev) => change((e) => ({ ...e, exerciseId: ev.target.value }))}>
              {options.map((o) => <option key={o} value={o}>{exercises.find((x) => x.id === o)?.name ?? o}</option>)}
            </select>
          </label>
        )}
        <Chips legend={t('effort')} value={log.effort ? [log.effort] : []} onChange={([effort]) => change((e) => ({ ...e, effort: effort! }))} options={EFFORTS.map((x) => ({ value: x, label: t(x) }))} />
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" className="size-5 accent-primary" checked={log.pain} onChange={(ev) => change((e) => ({ ...e, pain: ev.target.checked }))} />
          {t('pain')}
        </label>
        {log.pain && <Alert>{t('painText')}</Alert>}
        <label className="block text-sm">
          {t('note')}
          <input className={inputClass} maxLength={500} value={log.note} onChange={(ev) => change((e) => ({ ...e, note: ev.target.value }))} />
        </label>
      </fieldset>
    </Card>
  );
}
