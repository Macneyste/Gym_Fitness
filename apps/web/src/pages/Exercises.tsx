import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { EQUIPMENT, EXPERIENCE, type Exercise } from '@gymhage/contracts';
import { Card, inputClass, LoadError, Loading } from '../components/ui.tsx';
import { useI18n, type Key } from '../lib/i18n.tsx';
import { useExercises } from '../lib/queries.ts';

const ReviewNote = ({ exercise }: { exercise: Exercise }) => {
  const { t } = useI18n();
  return exercise.reviewStatus === 'reviewed' ? null : <p className="rounded-xl border border-line p-3 text-sm text-muted">ⓘ {t('notReviewed')}</p>;
};

function Select({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  const { t } = useI18n();
  return (
    <label className="text-sm">
      {label}
      <select className={inputClass} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{t('all')}</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

export function ExerciseList({ base }: { base: string }) {
  const { t, lang } = useI18n();
  const query = useExercises();
  const [search, setSearch] = useState('');
  const [equipment, setEquipment] = useState('');
  const [muscle, setMuscle] = useState('');
  const [difficulty, setDifficulty] = useState('');

  if (query.isPending) return <Loading />;
  if (query.isError) return <LoadError error={query.error} retry={() => void query.refetch()} />;

  const needle = search.trim().toLowerCase();
  const muscles = [...new Set(query.data.flatMap((e) => e.primaryMuscles))].sort();
  const items = query.data.filter(
    (e) =>
      (!needle || `${e.name} ${e.nameSo}`.toLowerCase().includes(needle)) &&
      (!equipment || e.equipment.includes(equipment as Exercise['equipment'][number])) &&
      (!muscle || e.primaryMuscles.includes(muscle) || e.secondaryMuscles.includes(muscle)) &&
      (!difficulty || e.difficulty === difficulty),
  );
  return (
    <div className="space-y-4">
      <h1>{t('exercises')}</h1>
      <input type="search" className={inputClass} aria-label={t('search')} placeholder={t('search')} value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Select label={t('equipment')} value={equipment} onChange={setEquipment} options={EQUIPMENT.map((q) => [q, t(q)])} />
        <Select label={t('muscles')} value={muscle} onChange={setMuscle} options={muscles.map((m) => [m, m])} />
        <Select label={t('difficulty')} value={difficulty} onChange={setDifficulty} options={EXPERIENCE.map((x) => [x, t(x)])} />
      </div>
      {items.length === 0 && <p className="text-muted">{t('noResults')}</p>}
      <ul className="space-y-2">
        {items.map((e) => (
          <li key={e.id}>
            <Link to={`${base}/${e.id}`} className="block rounded-2xl bg-surface p-4 hover:bg-raised">
              <span className="font-bold">{e.name}</span>
              {lang === 'so' && <span className="block text-muted">{e.nameSo}</span>}
              <span className="block text-sm text-muted">{t(e.movement as Key)} · {e.equipment.map((q) => t(q)).join(', ')} · {t(e.difficulty)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ExerciseGuide({ exercise }: { exercise: Exercise }) {
  const { t, tx } = useI18n();
  return (
    <div className="space-y-3">
      <ReviewNote exercise={exercise} />
      <p className="rounded-xl border border-dashed border-line p-4 text-center text-sm text-muted">{t('noMedia')}</p>
      <h3 className="font-bold">{t('setup')}</h3>
      <p>{tx(exercise.setup)}</p>
      <h3 className="font-bold">{t('steps')}</h3>
      <ol className="list-decimal space-y-1 pl-5">{exercise.steps.map((s) => <li key={s.en}>{tx(s)}</li>)}</ol>
      <h3 className="font-bold">{t('mistakes')}</h3>
      <ul className="list-disc space-y-1 pl-5">{exercise.mistakes.map((s) => <li key={s.en}>{tx(s)}</li>)}</ul>
      {exercise.breathing && <><h3 className="font-bold">{t('breathing')}</h3><p>{tx(exercise.breathing)}</p></>}
    </div>
  );
}

export function ExerciseDetail({ base }: { base: string }) {
  const { t, lang } = useI18n();
  const { id } = useParams();
  const query = useExercises();
  if (query.isPending) return <Loading />;
  if (query.isError) return <LoadError error={query.error} retry={() => void query.refetch()} />;
  const e = query.data.find((x) => x.id === id);
  if (!e) return <p>{t('notFound')} <Link className="underline" to={base}>{t('exercises')}</Link></p>;
  return (
    <div className="space-y-4">
      <Link className="underline" to={base}>← {t('exercises')}</Link>
      <h1>{e.name}</h1>
      {lang === 'so' && <p className="text-lg text-muted">{e.nameSo}</p>}
      <p className="text-sm text-muted">
        {t('muscles')}: {e.primaryMuscles.join(', ')}
        {e.secondaryMuscles.length > 0 && ` · ${t('secondary')}: ${e.secondaryMuscles.join(', ')}`}
        {` · ${e.equipment.map((q) => t(q)).join(', ')} · ${t(e.difficulty)}`}
      </p>
      <Card><ExerciseGuide exercise={e} /></Card>
      {e.alternatives.length > 0 && (
        <Card>
          <h2>{t('alternatives')}</h2>
          <ul>{e.alternatives.map((a) => {
            const other = query.data.find((x) => x.id === a);
            return other && <li key={a}><Link className="inline-block py-2 underline" to={`${base}/${a}`}>{other.name}</Link></li>;
          })}</ul>
        </Card>
      )}
      <p className="text-sm text-muted">{t('source')}: {e.source} (v{e.version})</p>
    </div>
  );
}
