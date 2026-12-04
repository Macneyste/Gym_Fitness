import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import type { CheckIn } from '@gymhage/contracts';
import { useUser } from '../components/Layout.tsx';
import { Alert, Button, Card, Chips, Field, inputClass, LoadError, Loading } from '../components/ui.tsx';
import { api } from '../lib/api.ts';
import { localDate, weekStart } from '../lib/dates.ts';
import { useI18n, type Key } from '../lib/i18n.tsx';
import { useCheckIns, useProfile, useWeights } from '../lib/queries.ts';
import { Chart } from './Member.tsx';

/** Body weight and weekly check-in, shown on the Progress page. */
export function Body() {
  const { t } = useI18n();
  const user = useUser();
  const profile = useProfile(user.id);
  return (
    <>
      {profile.data && <p className="text-muted">{t('goalNow')}: {t(profile.data.goal)}</p>}
      <Weight />
      <WeeklyCheckIn />
    </>
  );
}

function useSave(method: 'PUT' | 'DELETE') {
  const queryClient = useQueryClient();
  const user = useUser();
  return useMutation({
    mutationFn: ({ path, body }: { path: string; body?: object }) => api(method, path, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['private', user.id] }),
  });
}

function Weight() {
  const { t } = useI18n();
  const user = useUser();
  const weights = useWeights(user.id);
  const save = useSave('PUT');
  const remove = useSave('DELETE');
  const [value, setValue] = useState('');
  if (weights.isPending) return <Loading />;
  if (weights.isError) return <LoadError error={weights.error} retry={() => void weights.refetch()} />;
  const { items, trend } = weights.data;
  const number = Number(value);
  const valid = number >= 30 && number <= 300;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (valid) save.mutate({ path: '/weight-logs', body: { date: localDate(), weightKg: number } }, { onSuccess: () => setValue('') });
  };
  return (
    <Card className="space-y-3">
      <h2>{t('weightLog')}</h2>
      <form onSubmit={submit} className="flex items-start gap-2">
        <div className="flex-1"><Field label={`${t('bodyWeight')} · ${t('today')}`} type="number" inputMode="decimal" step={0.1} min={30} max={300} value={value} onChange={(e) => setValue(e.target.value)} /></div>
        <Button type="submit" className="mt-6" disabled={!valid || save.isPending}>{t('save')}</Button>
      </form>
      {(save.isError || remove.isError) && <Alert>{t('genericError')}</Alert>}
      {trend.average7 !== null && <p>{t('average7')}: <strong>{trend.average7} kg</strong></p>}
      {trend.weeklyPercent !== null
        ? <p>{t('weeklyChange')}: <strong>{trend.weeklyPercent > 0 ? '+' : ''}{trend.weeklyPercent}%</strong></p>
        : <p className="text-sm text-muted">{t('needWeights')}</p>}
      {items.length >= 3 && <Chart label={t('bodyWeight')} points={items.map((x) => ({ date: x.date, value: x.weightKg }))} />}
      <ul className="divide-y divide-line text-sm">
        {items.slice(-7).reverse().map((x) => (
          <li key={x.date} className="flex items-center justify-between py-1">
            <span>{x.date}: {x.weightKg} kg</span>
            <Button variant="secondary" aria-label={`${t('remove')} ${x.date}`} onClick={() => remove.mutate({ path: `/weight-logs/${x.date}` })}>{t('remove')}</Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

const SCORES: [keyof Omit<CheckIn, 'weekStart' | 'note'>, Key][] = [
  ['adherence', 'adherence'], ['energy', 'energy'], ['hunger', 'hunger'], ['recovery', 'recovery'], ['difficulty', 'trainingDifficulty'],
];

function WeeklyCheckIn() {
  const { t } = useI18n();
  const checkIns = useCheckIns(useUser().id);
  if (checkIns.isPending) return <Loading />;
  if (checkIns.isError) return <LoadError error={checkIns.error} retry={() => void checkIns.refetch()} />;
  const week = weekStart();
  return <CheckInForm initial={checkIns.data.find((c) => c.weekStart === week)} week={week} />;
}

function CheckInForm({ initial, week }: { initial?: CheckIn; week: string }) {
  const { t } = useI18n();
  const save = useSave('PUT');
  const [scores, setScores] = useState<Partial<CheckIn>>(initial ?? {});
  const [note, setNote] = useState(initial?.note ?? '');
  const complete = SCORES.every(([k]) => scores[k]);
  return (
    <Card className="space-y-3">
      <h2>{t('checkIn')}</h2>
      <p className="text-sm text-muted">{week} · {t('scale')}</p>
      {SCORES.map(([k, label]) => (
        <Chips key={k} legend={t(label)} value={scores[k] ? [scores[k]] : []} onChange={([v]) => setScores((s) => ({ ...s, [k]: v }))} options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: String(n) }))} />
      ))}
      <label className="block text-sm">{t('note')}<textarea className={`${inputClass} py-2`} rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      {save.isError && <Alert>{t('genericError')}</Alert>}
      {save.isSuccess && <p role="status" className="text-ok">✓ {t('saved')}</p>}
      <Button
        disabled={!complete || save.isPending}
        onClick={() => save.mutate({
          path: '/check-ins',
          body: { weekStart: week, adherence: scores.adherence, energy: scores.energy, hunger: scores.hunger, recovery: scores.recovery, difficulty: scores.difficulty, note },
        })}
      >
        {t('save')}
      </Button>
    </Card>
  );
}
