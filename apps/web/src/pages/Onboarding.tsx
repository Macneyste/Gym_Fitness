import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { DURATIONS, EQUIPMENT, EXPERIENCE, GOALS, MOVEMENTS, profileSchema, type Plan, type ProfileInput } from '@gymhage/contracts';
import { useUser } from '../components/Layout.tsx';
import { Alert, Button, Chips, LoadError, Loading } from '../components/ui.tsx';
import { api } from '../lib/api.ts';
import { useI18n, type Key } from '../lib/i18n.tsx';
import { useExercises, useProfile } from '../lib/queries.ts';
import { PlanView, weekdayNames } from './PlanView.tsx';

type Form = Omit<ProfileInput, 'isAdult' | 'language'> & { isAdult: boolean };
const defaults: Form = {
  isAdult: false, goal: 'general', experience: 'beginner', weekdays: [1, 3, 5], sessionMinutes: 45,
  equipment: ['bodyweight'], excludedMovements: [],
};
const issueKey: Record<string, Key> = { isAdult: 'confirmAdult', weekdays: 'pickDays', equipment: 'pickEquipment' };

export function Onboarding() {
  const user = useUser();
  const profile = useProfile(user.id);
  if (profile.isPending) return <Loading />;
  if (profile.isError) return <LoadError error={profile.error} retry={() => void profile.refetch()} />;
  return <OnboardingForm initial={profile.data ?? defaults} />;
}

function OnboardingForm({ initial }: { initial: Form }) {
  const { t, lang, setLang } = useI18n();
  const user = useUser();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const exercises = useExercises();
  const [form, setForm] = useState<Form>(initial);
  const [issues, setIssues] = useState<Key[]>([]);
  const [preview, setPreview] = useState<{ plan: Plan; input: ProfileInput } | null>(null);

  const patch = (p: Partial<Form>) => { setForm((f) => ({ ...f, ...p })); setPreview(null); };
  const makePreview = useMutation({
    mutationFn: async (input: ProfileInput) => ({ plan: (await api<{ plan: Plan }>('POST', '/plans/preview', input)).plan, input }),
    onSuccess: setPreview,
  });
  const save = useMutation({
    mutationFn: (input: ProfileInput) => api('PUT', '/profile', { ...input, language: lang }),
    onSuccess: async () => {
      queryClient.setQueryData(['session'], (s: any) => s && { ...s, user: { ...s.user, language: lang } });
      await queryClient.invalidateQueries({ queryKey: ['private', user.id] });
      navigate('/app');
    },
  });

  function submit() {
    // Rebuild from known fields only: the schema rejects anything extra.
    const result = profileSchema.safeParse({
      language: lang, isAdult: form.isAdult, goal: form.goal, experience: form.experience, weekdays: form.weekdays,
      sessionMinutes: form.sessionMinutes, equipment: form.equipment, excludedMovements: form.excludedMovements,
    });
    if (!result.success) {
      setIssues([...new Set(result.error.issues.map((i) => issueKey[String(i.path[0])] ?? 'genericError'))]);
      return;
    }
    setIssues([]);
    makePreview.mutate(result.data);
  }

  return (
    <div className="space-y-5">
      <h1>{t('onboarding')}</h1>
      <p className="text-muted">{t('whyAsk')}</p>
      <Chips legend={t('language')} value={[lang]} onChange={([l]) => { setLang(l!); setPreview(null); }} options={[{ value: 'so', label: 'Soomaali' }, { value: 'en', label: 'English' }]} />
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" className="size-5 accent-primary" checked={form.isAdult} onChange={(e) => patch({ isAdult: e.target.checked })} />
        {t('adult')}
      </label>
      <Chips legend={t('goal')} value={[form.goal]} onChange={([goal]) => patch({ goal })} options={GOALS.map((g) => ({ value: g, label: t(g) }))} />
      <Chips legend={t('experience')} value={[form.experience]} onChange={([experience]) => patch({ experience })} options={EXPERIENCE.map((x) => ({ value: x, label: t(x) }))} />
      <Chips multiple legend={t('days')} value={form.weekdays} onChange={(weekdays) => patch({ weekdays })} options={[6, 0, 1, 2, 3, 4, 5].map((d) => ({ value: d, label: weekdayNames(lang)[d]! }))} />
      <Chips legend={t('duration')} value={[form.sessionMinutes]} onChange={([m]) => patch({ sessionMinutes: m })} options={DURATIONS.map((m) => ({ value: m, label: `${m} ${t('minutes')}` }))} />
      <Chips multiple legend={t('equipment')} value={form.equipment} onChange={(equipment) => patch({ equipment })} options={EQUIPMENT.map((q) => ({ value: q, label: t(q) }))} />
      <Chips multiple legend={t('limits')} hint={t('limitsWhy')} value={form.excludedMovements} onChange={(excludedMovements) => patch({ excludedMovements })} options={MOVEMENTS.map((m) => ({ value: m, label: t(m) }))} />

      {issues.map((k) => <Alert key={k}>{t(k)}</Alert>)}
      {(makePreview.isError || save.isError) && <Alert>{t('genericError')}</Alert>}
      <Button variant={preview ? 'secondary' : 'primary'} className="w-full" onClick={submit} disabled={makePreview.isPending}>{t('preview')}</Button>

      {preview && (
        <div className="space-y-3" aria-live="polite">
          <h2>{t('yourPlan')}</h2>
          <PlanView plan={preview.plan} exercises={exercises.data ?? []} />
          <Button className="w-full" onClick={() => save.mutate(preview.input)} disabled={save.isPending}>{t('savePlan')}</Button>
        </div>
      )}
    </div>
  );
}
