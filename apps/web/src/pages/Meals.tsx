import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import {
  ACTIVITY, ALLERGENS, GOALS, MEALS, nutritionInputSchema, SEXES,
  type Allergen, type Meal, type MealLog, type Nutrients, type NutritionInput, type NutritionTarget, type Text,
} from '@gymhage/contracts';
import { useUser } from '../components/Layout.tsx';
import { Alert, Button, buttonClass, Card, Chips, Field, inputClass, LoadError, Loading } from '../components/ui.tsx';
import { api } from '../lib/api.ts';
import { localDate } from '../lib/dates.ts';
import { useI18n } from '../lib/i18n.tsx';
import { useAllergies, useFoods, useMealLogs, useProfile, useRecipes, useTarget } from '../lib/queries.ts';

const sum = (logs: MealLog[]): Nutrients =>
  logs.reduce(
    (t, l) => ({ kcal: t.kcal + l.nutrients.kcal, protein: t.protein + l.nutrients.protein, carbs: t.carbs + l.nutrients.carbs, fat: t.fat + l.nutrients.fat }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );

function Macros({ value, of }: { value: Nutrients; of?: Nutrients }) {
  const { t } = useI18n();
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {(['kcal', 'protein', 'carbs', 'fat'] as const).map((k) => (
        <div key={k} className="rounded-xl bg-raised p-2">
          <dt className="text-xs text-muted">{t(k)}</dt>
          <dd className="font-bold">
            {Math.round(value[k])}{of && <span className="font-normal text-muted"> / {of[k]}</span>}{k !== 'kcal' && ' g'}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function useRefresh() {
  const queryClient = useQueryClient();
  const uid = useUser().id;
  return () => queryClient.invalidateQueries({ queryKey: ['private', uid] });
}

/** Home page card. */
export function MealSummary() {
  const { t } = useI18n();
  const uid = useUser().id;
  const today = localDate();
  const target = useTarget(uid);
  const logs = useMealLogs(uid, today, today);
  if (!target.data || !logs.data) return null;
  return (
    <Card className="space-y-2">
      <h2>{t('meals')} · {t('today')}</h2>
      {logs.data.length === 0 ? <p className="text-muted">{t('nothingLogged')}</p> : <Macros value={sum(logs.data)} of={target.data.target?.targets} />}
      <Link className="inline-block py-2 underline" to="/app/meals">{t(target.data.target ? 'logFood' : 'setTarget')}</Link>
    </Card>
  );
}

export function Meals() {
  const { t, tx } = useI18n();
  const uid = useUser().id;
  const today = localDate();
  const target = useTarget(uid);
  const week = useMealLogs(uid, localDate(6), today);
  const refresh = useRefresh();
  const [editing, setEditing] = useState(false);
  const act = useMutation({ mutationFn: (path: string) => api('POST', path), onSuccess: refresh });
  const remove = useMutation({ mutationFn: (id: string) => api('DELETE', `/meal-logs/${id}`), onSuccess: refresh });

  if (target.isPending || week.isPending) return <Loading />;
  if (target.isError) return <LoadError error={target.error} retry={() => void target.refetch()} />;
  if (week.isError) return <LoadError error={week.error} retry={() => void week.refetch()} />;

  const { target: current, proposal } = target.data;
  const todays = week.data.filter((l) => l.date === today);
  const loggedDays = new Set(week.data.map((l) => l.date)).size;
  const total = sum(week.data);
  const average = loggedDays
    ? { kcal: total.kcal / loggedDays, protein: total.protein / loggedDays, carbs: total.carbs / loggedDays, fat: total.fat / loggedDays }
    : null;

  return (
    <>
      <h1>{t('meals')}</h1>
      {current && !editing ? (
        <TargetCard target={current} onEdit={() => setEditing(true)} />
      ) : (
        <TargetForm initial={current} onDone={() => { setEditing(false); void refresh(); }} />
      )}

      {proposal && (
        <Card className="space-y-2">
          <h2>{t('proposal')}: {proposal.changeKcal > 0 ? '+' : ''}{proposal.changeKcal} kcal → {proposal.newKcal}</h2>
          <p>{tx(proposal.reason)}</p>
          <div className="flex gap-2">
            <Button onClick={() => act.mutate('/nutrition-targets/proposal/accept')} disabled={act.isPending}>{t('accept')}</Button>
            <Button variant="secondary" onClick={() => act.mutate('/nutrition-targets/proposal/dismiss')} disabled={act.isPending}>{t('decline')}</Button>
          </div>
        </Card>
      )}
      {(act.isError || remove.isError) && <Alert>{t('genericError')}</Alert>}

      <Card className="space-y-3">
        <h2>{t('eatenToday')}</h2>
        <Macros value={sum(todays)} of={current?.targets} />
        {todays.length === 0 && <p className="text-muted">{t('nothingLogged')}</p>}
        <ul className="divide-y divide-line">
          {todays.map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-2 py-2">
              <span>{l.name} <span className="text-sm text-muted">· {l.grams} g · {l.nutrients.kcal} kcal · {t(l.meal)}</span></span>
              <Button variant="secondary" aria-label={`${t('remove')} ${l.name}`} onClick={() => remove.mutate(l.id)}>{t('remove')}</Button>
            </li>
          ))}
        </ul>
      </Card>

      <FoodLogger />
      <Allergies />

      <Card className="space-y-2">
        <h2>{t('weekReview')}</h2>
        <p>{t('daysLogged')}: {loggedDays} / 7</p>
        {average && <><p className="text-sm text-muted">{t('avgLogged')}</p><Macros value={average} /></>}
      </Card>

      <Recipes />
    </>
  );
}

function TargetCard({ target, onEdit }: { target: NutritionTarget; onEdit: () => void }) {
  const { t, tx } = useI18n();
  return (
    <Card className="space-y-3">
      <h2>{t('target')}</h2>
      <Macros value={target.targets} />
      <details>
        <summary className="min-h-11 cursor-pointer py-2 text-accent">{t('calculation')}</summary>
        <ul className="list-disc space-y-1 pl-5 text-sm">{target.assumptions.map((a: Text, i) => <li key={i}>{tx(a)}</li>)}</ul>
        <p className="mt-2 text-sm text-muted">
          {t('calculatedOn')} {new Date(target.calculatedAt).toLocaleDateString()} · {target.formulaVersion} · {target.inputs.age} · {target.inputs.heightCm} cm ·{' '}
          {target.inputs.weightKg} kg · {t(target.inputs.sex)} · {t(target.inputs.activity)} · {t(target.inputs.goal)}
        </p>
      </details>
      <Button variant="secondary" onClick={onEdit}>{t('recalc')}</Button>
    </Card>
  );
}

function TargetForm({ initial, onDone }: { initial: NutritionTarget | null; onDone: () => void }) {
  const { t, tx } = useI18n();
  const profile = useProfile(useUser().id);
  const previous = initial?.inputs;
  const [numbers, setNumbers] = useState({
    age: previous?.age.toString() ?? '', heightCm: previous?.heightCm.toString() ?? '', weightKg: previous?.weightKg.toString() ?? '',
  });
  const [sex, setSex] = useState<NutritionInput['sex'] | undefined>(previous?.sex);
  const [activity, setActivity] = useState<NutritionInput['activity'] | undefined>(previous?.activity);
  const [goal, setGoal] = useState<NutritionInput['goal'] | undefined>();
  const [care, setCare] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const calculate = useMutation({
    mutationFn: (input: NutritionInput) => api<{ refusal: Text | null }>('POST', '/nutrition-targets', input),
    onSuccess: (r) => { if (!r.refusal) onDone(); },
  });
  const chosenGoal = goal ?? profile.data?.goal ?? 'maintenance';

  function submit(e: FormEvent) {
    e.preventDefault();
    const parsed = nutritionInputSchema.safeParse({
      sex, activity, goal: chosenGoal, needsIndividualCare: care,
      age: Number(numbers.age), heightCm: Number(numbers.heightCm), weightKg: Number(numbers.weightKg),
    });
    setInvalid(!parsed.success);
    if (parsed.success) calculate.mutate(parsed.data);
  }

  return (
    <Card>
      <form noValidate onSubmit={submit} className="space-y-3">
        <h2>{t('setTarget')}</h2>
        <p className="text-sm text-muted">{t('targetWhy')}</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {([['age', 'age'], ['heightCm', 'height'], ['weightKg', 'bodyWeight']] as const).map(([k, label]) => (
            <Field key={k} label={t(label)} type="number" inputMode="decimal" value={numbers[k]} onChange={(e) => setNumbers((n) => ({ ...n, [k]: e.target.value }))} />
          ))}
        </div>
        <Chips legend={t('sex')} value={sex ? [sex] : []} onChange={([v]) => setSex(v)} options={SEXES.map((v) => ({ value: v, label: t(v) }))} />
        <Chips legend={t('activity')} value={activity ? [activity] : []} onChange={([v]) => setActivity(v)} options={ACTIVITY.map((v) => ({ value: v, label: t(v) }))} />
        <Chips legend={t('goal')} value={[chosenGoal]} onChange={([v]) => setGoal(v)} options={GOALS.map((v) => ({ value: v, label: t(v) }))} />
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={care} onChange={(e) => setCare(e.target.checked)} />
          {t('care')}
        </label>
        {invalid && <Alert>{t('checkValues')}</Alert>}
        {calculate.isError && <Alert>{t('genericError')}</Alert>}
        {calculate.data?.refusal && <Alert>{tx(calculate.data.refusal)}</Alert>}
        <Button type="submit" disabled={calculate.isPending}>{t('setTarget')}</Button>
      </form>
    </Card>
  );
}

function FoodLogger() {
  const { t, lang } = useI18n();
  const uid = useUser().id;
  const foods = useFoods();
  const recipes = useRecipes();
  const allergies = useAllergies(uid);
  const refresh = useRefresh();
  const [search, setSearch] = useState('');
  const [choice, setChoice] = useState('');
  const [grams, setGrams] = useState('');
  const [meal, setMeal] = useState<Meal>('lunch');
  // Reused until the save succeeds, so a retry cannot create a duplicate entry.
  const clientId = useRef(crypto.randomUUID());
  const add = useMutation({
    mutationFn: (body: object) => api('POST', '/meal-logs', body),
    onSuccess: async () => {
      clientId.current = crypto.randomUUID();
      setChoice('');
      setGrams('');
      await refresh();
    },
  });
  if (!foods.data || !recipes.data || !allergies.data) return null;

  const needle = search.trim().toLowerCase();
  const allowed = (x: { name: string; nameSo: string; allergens: Allergen[] }) =>
    !x.allergens.some((a) => allergies.data.includes(a)) && (!needle || `${x.name} ${x.nameSo}`.toLowerCase().includes(needle));
  const label = (x: { name: string; nameSo: string }) => (lang === 'so' ? `${x.nameSo} (${x.name})` : x.name);
  const [kind, refId] = choice.split(':');
  const amount = Number(grams);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (choice && amount >= 1 && amount <= 3000) {
      add.mutate({ clientId: clientId.current, date: localDate(), meal, kind, refId, grams: amount });
    }
  }

  return (
    <Card>
      <form onSubmit={submit} className="space-y-3">
        <h2>{t('logFood')}</h2>
        <input type="search" className={inputClass} aria-label={t('search')} placeholder={t('search')} value={search} onChange={(e) => { setSearch(e.target.value); setChoice(''); }} />
        <label className="block text-sm">
          {t('food')}
          <select
            className={inputClass} value={choice}
            onChange={(e) => {
              setChoice(e.target.value);
              const recipe = recipes.data.find((r) => `recipe:${r.id}` === e.target.value);
              if (recipe) setGrams(String(recipe.servingGrams));
            }}
          >
            <option value="">{t('choose')}</option>
            <optgroup label={t('recipes')}>{recipes.data.filter(allowed).map((r) => <option key={r.id} value={`recipe:${r.id}`}>{label(r)}</option>)}</optgroup>
            <optgroup label={t('foods')}>{foods.data.filter(allowed).map((f) => <option key={f.id} value={`food:${f.id}`}>{label(f)}</option>)}</optgroup>
          </select>
        </label>
        <Field label={t('grams')} type="number" inputMode="numeric" min={1} max={3000} value={grams} onChange={(e) => setGrams(e.target.value)} />
        <Chips legend={t('mealSlot')} value={[meal]} onChange={([m]) => setMeal(m!)} options={MEALS.map((m) => ({ value: m, label: t(m) }))} />
        {add.isError && <Alert>{t('offlineError')}</Alert>}
        <Button type="submit" disabled={!choice || !(amount >= 1 && amount <= 3000) || add.isPending}>{t('add')}</Button>
        <p className="text-xs text-muted">{t('source')}: USDA FoodData Central (SR Legacy)</p>
      </form>
    </Card>
  );
}

function Allergies() {
  const { t } = useI18n();
  const allergies = useAllergies(useUser().id);
  const refresh = useRefresh();
  // Local copy so a tap shows at once; rolled back if saving fails.
  const [chosen, setChosen] = useState<Allergen[] | null>(null);
  const save = useMutation({
    mutationFn: (a: Allergen[]) => api('PUT', '/allergies', { allergies: a }),
    onSuccess: refresh,
    onError: () => setChosen(null),
  });
  if (!allergies.data) return null;
  return (
    <Card>
      <Chips multiple legend={t('allergies')} hint={t('allergiesWhy')} value={chosen ?? allergies.data} onChange={(a) => { setChosen(a); save.mutate(a); }} options={ALLERGENS.map((a) => ({ value: a, label: t(a) }))} />
      {save.isError && <Alert>{t('genericError')}</Alert>}
    </Card>
  );
}

function Recipes() {
  const { t, lang } = useI18n();
  const recipes = useRecipes();
  const allergies = useAllergies(useUser().id);
  if (!recipes.data || !allergies.data) return null;
  const items = recipes.data.filter((r) => !r.allergens.some((a) => allergies.data.includes(a)));
  return (
    <>
      <h2>{t('recipes')}</h2>
      {items.length === 0 && <p className="text-muted">{t('noResults')}</p>}
      <ul className="space-y-2">
        {items.map((r) => (
          <li key={r.id}>
            <Link to={`/app/meals/recipes/${r.id}`} className="block rounded-2xl bg-surface p-4 hover:bg-raised">
              <span className="font-bold">{lang === 'so' ? r.nameSo : r.name}</span>
              <span className="block text-sm text-muted">{t('serving')} {r.servingGrams} g · {r.perServing.kcal} kcal · {t('protein')} {r.perServing.protein} g</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

export function RecipePage() {
  const { t, tx, lang } = useI18n();
  const { id } = useParams();
  const recipes = useRecipes();
  const foods = useFoods();
  const allergies = useAllergies(useUser().id);
  const [servings, setServings] = useState(1);
  if (recipes.isPending || foods.isPending) return <Loading />;
  if (recipes.isError) return <LoadError error={recipes.error} retry={() => void recipes.refetch()} />;
  const r = recipes.data.find((x) => x.id === id);
  if (!r) return <p>{t('notFound')}</p>;
  const batch = (r.servingGrams * servings) / r.cookedYieldGrams;
  const flagged = r.allergens.filter((a) => allergies.data?.includes(a));
  const name = (foodId: string) => {
    const f = foods.data?.find((x) => x.id === foodId);
    return f ? (lang === 'so' ? f.nameSo : f.name) : foodId;
  };
  return (
    <>
      <Link className={buttonClass.secondary} to="/app/meals">← {t('meals')}</Link>
      <h1>{lang === 'so' ? r.nameSo : r.name}</h1>
      {r.allergens.length > 0 && <p className="text-sm">{t('contains')}: {r.allergens.map((a) => t(a)).join(', ')}</p>}
      {flagged.length > 0 && <Alert>{t('allergies')}: {flagged.map((a) => t(a)).join(', ')}</Alert>}
      <Chips legend={t('servings')} value={[servings]} onChange={([n]) => setServings(n!)} options={[0.5, 1, 2, 4].map((n) => ({ value: n, label: String(n) }))} />
      <Card className="space-y-2">
        <p>{r.servingGrams * servings} g</p>
        <Macros value={{
          kcal: r.perServing.kcal * servings, protein: r.perServing.protein * servings,
          carbs: r.perServing.carbs * servings, fat: r.perServing.fat * servings,
        }} />
      </Card>
      <Card className="space-y-2">
        <h2>{t('ingredients')}</h2>
        <ul className="space-y-2">
          {r.ingredients.map((i) => (
            <li key={i.foodId}>
              {Math.round(i.grams * batch)} g {name(i.foodId)}
              {i.swap && <span className="block text-sm text-muted">↔ {tx(i.swap)}</span>}
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted">{t('cookedYield')}: {Math.round(r.cookedYieldGrams * batch)} g</p>
      </Card>
      <Card>
        <h2>{t('method')}</h2>
        <ol className="list-decimal space-y-1 pl-5">{r.steps.map((s) => <li key={s.en}>{tx(s)}</li>)}</ol>
      </Card>
      <p className="text-sm text-muted">ⓘ {t('estimated')}</p>
    </>
  );
}
