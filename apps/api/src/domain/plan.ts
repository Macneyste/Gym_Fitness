// Pure, deterministic plan selection. No database access.
import type { Equipment, Exercise, Movement, Plan, PlanDay, ProfileInput, Text } from '@gymhage/contracts';

export type Slot = { movement: Movement; candidates: string[]; priority: 1 | 2 };
export type Template = {
  templateId: string;
  version: number;
  daysPerWeek: number[];
  days: { name: Text; slots: Slot[] }[];
};

export const isCompatible = (e: Exercise, p: Pick<ProfileInput, 'equipment' | 'experience' | 'excludedMovements'>) => {
  const have = new Set<Equipment>([...p.equipment, 'bodyweight']);
  return (
    e.equipment.every((q) => have.has(q)) &&
    !p.excludedMovements.includes(e.movement) &&
    (p.experience === 'intermediate' || e.difficulty === 'beginner')
  );
};

const MAX_EXERCISES: Record<ProfileInput['sessionMinutes'], number> = { 30: 4, 45: 5, 60: 6 };

export function buildPlan(profile: ProfileInput, templates: Template[], exercises: Exercise[]): Plan {
  const daysPerWeek = profile.weekdays.length;
  const template = templates.find((t) => t.daysPerWeek.includes(daysPerWeek));
  if (!template) throw new Error(`No template for ${daysPerWeek} days`);

  const byId = new Map(exercises.map((e) => [e.id, e]));
  const sets = profile.experience === 'beginner' ? 2 : 3;

  const days: PlanDay[] = template.days.map((day) => {
    const used = new Set<string>();
    const unfilled: Movement[] = [];
    const picked: { slot: Slot; index: number; id: string; alternatives: string[] }[] = [];

    day.slots.forEach((slot, index) => {
      if (profile.excludedMovements.includes(slot.movement)) return;
      // Template preference order first, then each candidate's listed alternatives.
      const pool = [...slot.candidates, ...slot.candidates.flatMap((id) => byId.get(id)?.alternatives ?? [])];
      const usable = [...new Set(pool)].filter((id) => {
        const e = byId.get(id);
        return e && e.movement === slot.movement && isCompatible(e, profile) && !used.has(id);
      });
      const [id, ...alternatives] = usable;
      if (!id) {
        unfilled.push(slot.movement);
        return;
      }
      used.add(id);
      picked.push({ slot, index, id, alternatives: alternatives.slice(0, 4) });
    });

    // Short sessions drop accessory (priority 2) slots first; original order is kept.
    const kept = [...picked]
      .sort((a, b) => a.slot.priority - b.slot.priority || a.index - b.index)
      .slice(0, MAX_EXERCISES[profile.sessionMinutes])
      .sort((a, b) => a.index - b.index);

    const planned = kept.map(({ slot, id, alternatives }, i) => ({
      key: `x${i + 1}`,
      exerciseId: id,
      sets,
      repMin: slot.movement === 'core' ? 6 : 8,
      repMax: 12,
      restSec: slot.priority === 1 ? 90 : 60,
      alternatives,
    }));
    // Estimate: 8 min warm-up, ~45 s per set plus its rest, 1 min changeover.
    const seconds = planned.reduce((s, x) => s + x.sets * (45 + x.restSec) + 60, 8 * 60);
    return { name: day.name, estimatedMinutes: Math.round(seconds / 60 / 5) * 5, exercises: planned, unfilled };
  });

  const reasons: Text[] = [
    {
      en: `You chose ${daysPerWeek} training days, so this uses the "${template.templateId}" template.`,
      so: `Waxaad dooratay ${daysPerWeek} maalmood, sidaas darteed waxaa la isticmaalay qaabka "${template.templateId}".`,
    },
    {
      en: 'Exercises were limited to your equipment, experience level and excluded movements.',
      so: 'Jimicsiyada waxaa lagu koobay qalabkaaga, heerkaaga iyo dhaqdhaqaaqyada aad ka reebtay.',
    },
    {
      en: `${sets} sets per exercise, with up to ${MAX_EXERCISES[profile.sessionMinutes]} exercises for a ${profile.sessionMinutes}-minute session.`,
      so: `${sets} set jimicsi kasta, ilaa ${MAX_EXERCISES[profile.sessionMinutes]} jimicsi oo ku habboon ${profile.sessionMinutes} daqiiqo.`,
    },
  ];
  return {
    templateId: template.templateId, templateVersion: template.version,
    weekdays: [...profile.weekdays].sort(), reasons, days,
  };
}
