import { describe, expect, it } from 'vitest';
import type { NutritionInput } from '@gymhage/contracts';
import { computeRecipe, estimate, ineligibility, proposeAdjustment, scale, weightTrend } from '../src/domain/nutrition.ts';
import { foods } from '../src/seed/foods.ts';
import { recipes } from '../src/seed/recipes.ts';

const input: NutritionInput = { sex: 'male', age: 30, heightCm: 175, weightKg: 70, activity: 'moderate', goal: 'maintenance', needsIndividualCare: false };

describe('estimates', () => {
  it('applies Mifflin-St Jeor and the activity factor', () => {
    // 700 + 1093.75 - 150 + 5 = 1648.75
    expect(estimate(input)).toMatchObject({ bmr: 1649, maintenanceKcal: 2560, adjustmentKcal: 0 });
    expect(estimate({ ...input, goal: 'cutting' }).targets.kcal).toBe(2180);
    expect(estimate({ ...input, goal: 'bulking' }).targets.kcal).toBe(2820);
    expect(estimate(input).targets.protein).toBe(112);
  });
  it('never prescribes an extreme deficit', () => {
    const small = estimate({ ...input, sex: 'female', age: 60, heightCm: 150, weightKg: 48, activity: 'sedentary', goal: 'cutting' });
    expect(small.targets.kcal).toBeGreaterThanOrEqual(Math.min(1200, small.maintenanceKcal));
    expect(estimate({ ...input, weightKg: 55, goal: 'cutting' }).adjustmentKcal).toBe(0);
  });
  it('refuses cases needing individual care', () => {
    expect(ineligibility({ ...input, needsIndividualCare: true })).not.toBeNull();
    expect(ineligibility({ ...input, weightKg: 45 })).not.toBeNull();
    expect(ineligibility(input)).toBeNull();
  });
});

const now = new Date('2026-03-29T12:00:00Z');
const weigh = (count: number, perDay: number) =>
  Array.from({ length: count }, (_, i) => ({ date: new Date(now.getTime() - (count - 1 - i) * 2 * 86_400_000).toISOString().slice(0, 10), weightKg: 80 + i * 2 * perDay }));

describe('weight trend and adjustments', () => {
  const target = { createdAt: new Date('2026-02-01'), goal: 'cutting' as const, kcal: 2200, floor: 1600, ceiling: 3000 };
  it('shows no trend from too few observations', () => {
    expect(weightTrend(weigh(1, 0), now)).toMatchObject({ average7: null, weeklyPercent: null });
    expect(weightTrend(weigh(5, 0), now).weeklyPercent).toBeNull();
  });
  it('proposes only with enough weigh-ins, food logs and time', () => {
    const flat = weightTrend(weigh(10, 0), now);
    expect(flat.weeklyPercent).toBe(0);
    expect(proposeAdjustment(target, flat, 12, now)).toMatchObject({ changeKcal: -100, newKcal: 2100 });
    expect(proposeAdjustment(target, flat, 3, now)).toBeNull();
    expect(proposeAdjustment({ ...target, createdAt: now }, flat, 12, now)).toBeNull();
    expect(proposeAdjustment({ ...target, kcal: 1600 }, flat, 12, now)).toBeNull();
    expect(proposeAdjustment(target, weightTrend(weigh(10, -0.08), now), 12, now)).toBeNull();
  });
});

describe('recipes and portions', () => {
  const byId = new Map(foods.map((f) => [f.id, f]));
  it('scales portions', () => expect(scale({ kcal: 200, protein: 10, carbs: 20, fat: 5 }, 150)).toEqual({ kcal: 300, protein: 15, carbs: 30, fat: 7.5 }));
  it('computes from ingredients, including oil, over the cooked yield', () => {
    const all = recipes.map((r) => computeRecipe(r, byId));
    const canjeero = all.find((r) => r.id === 'canjeero')!;
    const kcal = canjeero.ingredients.reduce((s, i) => s + (byId.get(i.foodId)!.per100g.kcal * i.grams) / 100, 0);
    expect(canjeero.perServing.kcal).toBe(Math.round(kcal / 4));
    expect(canjeero.allergens).toContain('gluten');
    expect(all.find((r) => r.id === 'oat-porridge')!.allergens).toContain('milk');
  });
});
