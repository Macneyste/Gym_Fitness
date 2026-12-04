import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { Exercise, Plan } from '@gymhage/contracts';
import { Card } from '../components/ui.tsx';
import { useI18n, type Key } from '../lib/i18n.tsx';

export const weekdayNames = (lang: string) =>
  lang === 'so'
    ? ['Axad', 'Isniin', 'Talaado', 'Arbaco', 'Khamiis', 'Jimce', 'Sabti']
    : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function PlanView({ plan, exercises, linkExercises, action }: { plan: Plan; exercises: Exercise[]; linkExercises?: boolean; action?: (dayIndex: number) => ReactNode }) {
  const { t, tx, lang } = useI18n();
  const name = (id: string) => exercises.find((e) => e.id === id)?.name ?? id;
  return (
    <div className="space-y-3">
      <p className="text-muted">{plan.weekdays.map((d) => weekdayNames(lang)[d]).join(' · ')}</p>
      <Card>
        <h2 className="mb-2">{t('why')}</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm">{plan.reasons.map((r) => <li key={r.en}>{tx(r)}</li>)}</ul>
        <p className="mt-2 text-sm text-muted">ⓘ {t('review')}</p>
      </Card>
      {plan.days.map((day, i) => (
        <Card key={i} className="space-y-2">
          <h2>{tx(day.name)} <span className="text-sm font-normal text-muted">· {t('estimate')} {day.estimatedMinutes} {t('minutes')}</span></h2>
          <ul className="divide-y divide-line">
            {day.exercises.map((x) => (
              <li key={x.key} className="flex flex-wrap justify-between gap-2 py-2">
                {linkExercises ? <Link className="underline" to={`/app/exercises/${x.exerciseId}`}>{name(x.exerciseId)}</Link> : <span>{name(x.exerciseId)}</span>}
                <span className="text-sm text-muted">{x.sets} {t('sets')} × {x.repMin}–{x.repMax} · {t('rest')} {x.restSec} {t('seconds')}</span>
              </li>
            ))}
          </ul>
          {day.unfilled.length > 0 && <p className="text-sm text-muted">ⓘ {t('unfilled')}: {day.unfilled.map((m) => t(m as Key)).join(', ')}</p>}
          {action?.(i)}
        </Card>
      ))}
    </div>
  );
}
