// Pure progression rules based on what was actually completed.
import type { Effort, PlannedExercise, SetLog, Suggestion } from '@gymhage/contracts';

export type Performance = { date: Date; sets: SetLog[]; effort: Effort | null; pain: boolean };

export const completedWorkingSets = (sets: SetLog[]) =>
  sets.filter((s) => !s.warmup && s.completedAt && (s.reps ?? 0) > 0);

const roundTo = (value: number, step: number) => Math.round(value / step) * step;
const BREAK_DAYS = 14;

export function suggest(last: Performance | null, planned: PlannedExercise, now = new Date()): Suggestion {
  if (last?.pain) {
    return {
      kind: 'stop',
      weightKg: null,
      reason: {
        en: 'You reported pain last time. No increase is suggested. Skip or substitute this movement and consider seeing a qualified professional.',
        so: 'Markii hore waxaad sheegtay xanuun. Kordhin lama soo jeedinayo. Ka bood ama beddel, oo la tasho xirfadle u qalma.',
      },
    };
  }
  const done = last ? completedWorkingSets(last.sets) : [];
  if (!last || done.length === 0) {
    return {
      kind: 'start',
      weightKg: null,
      reason: {
        en: `Find a starting load: begin light, and add weight only while ${planned.repMax} reps would still be controlled with a few to spare.`,
        so: `Raadi culayska bilowga: ku bilow wax fudud, kordhi oo keliya haddii ${planned.repMax} jeer aad si fiican u samayn karto oo weli tamar kuu harto.`,
      },
    };
  }
  const weights = done.map((s) => s.weightKg).filter((w): w is number => w !== null && w > 0);
  const top = weights.length ? Math.max(...weights) : null;

  if ((now.getTime() - last.date.getTime()) / 86_400_000 > BREAK_DAYS) {
    return {
      kind: 'ease',
      weightKg: top === null ? null : roundTo(top * 0.9, 0.5),
      reason: {
        en: 'It has been more than two weeks. Start a little lighter and build back up.',
        so: 'In ka badan laba toddobaad ayaa ka soo wareegtay. Wax yar ka fudud ku bilow.',
      },
    };
  }
  const topSets = done.filter((s) => top === null || s.weightKg === top);
  const earned = topSets.length >= planned.sets && topSets.every((s) => (s.reps ?? 0) >= planned.repMax);
  if (earned && last.effort !== 'hard' && top !== null) {
    const step = top < 10 ? 1 : 2.5;
    return {
      kind: 'increase',
      weightKg: top + step,
      reason: {
        en: `Every planned set reached ${planned.repMax} reps. Try a small increase of ${step} kg, or keep the weight if you prefer.`,
        so: `Dhammaan set-yadii waxay gaareen ${planned.repMax} jeer. Isku day kordhin yar oo ${step} kg ah, ama sidiisa u daa.`,
      },
    };
  }
  return {
    kind: 'keep',
    weightKg: top,
    reason:
      last.effort === 'hard'
        ? { en: 'Last time felt hard. Keep the same load.', so: 'Markii hore way adkayd. Culayskii hore ku hay.' }
        : {
            en: `Keep the load and work towards ${planned.repMax} reps on every set.`,
            so: `Culayska sidiisa u daa, oo isku day ${planned.repMax} jeer set kasta.`,
          },
  };
}
