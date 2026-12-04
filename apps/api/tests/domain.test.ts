import { describe, expect, it } from 'vitest';
import type { PlannedExercise, ProfileInput, SetLog } from '@gymhage/contracts';
import { buildPlan, isCompatible } from '../src/domain/plan.ts';
import { suggest } from '../src/domain/progression.ts';
import { mergeExercises, syncDecision } from '../src/domain/session.ts';
import { exercises, templates } from '../src/seed/content.ts';

const profile: ProfileInput = {
  language: 'so', isAdult: true, goal: 'general', experience: 'beginner', weekdays: [1, 3, 5],
  sessionMinutes: 45, equipment: ['dumbbell', 'bench'], excludedMovements: [],
};
const byId = new Map(exercises.map((e) => [e.id, e]));
const all = (p: ProfileInput) => buildPlan(p, templates, exercises).days.flatMap((d) => d.exercises);

describe('plan selection', () => {
  it('uses full body for 2-3 days and upper/lower for 4', () => {
    expect(buildPlan(profile, templates, exercises).templateId).toBe('full-body-ab');
    expect(buildPlan({ ...profile, weekdays: [1, 2, 4, 5] }, templates, exercises).templateId).toBe('upper-lower');
  });
  it('only picks exercises and substitutes the user can actually do', () => {
    for (const e of all(profile)) {
      for (const id of [e.exerciseId, ...e.alternatives]) expect(isCompatible(byId.get(id)!, profile)).toBe(true);
    }
  });
  it('is deterministic', () => {
    expect(buildPlan(profile, templates, exercises)).toEqual(buildPlan(profile, templates, exercises));
  });
  it('reports movements it cannot fill instead of using missing equipment', () => {
    const days = buildPlan({ ...profile, equipment: ['bodyweight'] }, templates, exercises).days;
    expect(days.flatMap((d) => d.unfilled)).toContain('pull');
  });
  it('respects excluded movements and session length', () => {
    const movements = all({ ...profile, excludedMovements: ['overhead'] }).map((e) => byId.get(e.exerciseId)!.movement);
    expect(movements).not.toContain('overhead');
    for (const d of buildPlan({ ...profile, sessionMinutes: 30 }, templates, exercises).days) {
      expect(d.exercises.length).toBeLessThanOrEqual(4);
    }
  });
});

const planned: PlannedExercise = { key: 'x1', exerciseId: 'goblet-squat', sets: 2, repMin: 8, repMax: 12, restSec: 90, alternatives: [] };
const set = (reps: number, weightKg: number, done = true): SetLog => ({
  reps, weightKg, warmup: false, completedAt: done ? '2026-01-01T10:00:00.000Z' : null,
});
const now = new Date('2026-01-05');
const last = (sets: SetLog[], extra = {}) => ({ date: new Date('2026-01-01'), sets, effort: null, pain: false, ...extra });

describe('progression', () => {
  it('never invents a starting load', () => expect(suggest(null, planned, now)).toMatchObject({ kind: 'start', weightKg: null }));
  it('suggests a small increase only when every planned set hit the top of the range', () => {
    expect(suggest(last([set(12, 20), set(12, 20)]), planned, now)).toMatchObject({ kind: 'increase', weightKg: 22.5 });
    expect(suggest(last([set(12, 20), set(10, 20)]), planned, now)).toMatchObject({ kind: 'keep', weightKg: 20 });
    expect(suggest(last([set(12, 20), set(12, 20, false)]), planned, now).kind).toBe('keep');
    expect(suggest(last([set(12, 20), set(12, 20)], { effort: 'hard' }), planned, now).kind).toBe('keep');
  });
  it('stops progression on pain', () => {
    expect(suggest(last([set(12, 20), set(12, 20)], { pain: true }), planned, now)).toMatchObject({ kind: 'stop', weightKg: null });
  });
  it('eases after a long break', () => {
    expect(suggest(last([set(12, 20)]), planned, new Date('2026-03-01'))).toMatchObject({ kind: 'ease', weightKg: 18 });
  });
});

describe('sync rules', () => {
  const stored = { status: 'active', revision: 3, recentOps: ['a'] };
  it('ignores replays and rejects stale or finished writes', () => {
    expect(syncDecision(stored, 'a', 1)).toBe('duplicate');
    expect(syncDecision(stored, 'b', 2)).toBe('conflict');
    expect(syncDecision(stored, 'b', 3)).toBe('apply');
    expect(syncDecision({ ...stored, status: 'completed' }, 'b', 3)).toBe('conflict');
  });
  it('rejects substitutes that are not on the allowed list', () => {
    const slots = [{ key: 'x1', exerciseId: 'a', plannedExerciseId: 'a', planned: { alternatives: ['b'] } }];
    const log = { key: 'x1', exerciseId: 'c', skipped: false, pain: false, effort: null, note: '', sets: [] };
    expect(() => mergeExercises(slots, [log])).toThrow();
    expect(mergeExercises(slots, [{ ...log, exerciseId: 'b' }])[0]!.plannedExerciseId).toBe('a');
  });
});
