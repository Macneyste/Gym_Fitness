// Pure nutrition estimates. Documented in docs/NUTRITION.md. Estimates, not prescriptions.
import type { Food, Goal, NutritionInput, Nutrients, Proposal, Recipe, Text, WeightTrend } from '@gymhage/contracts';

export const FORMULA_VERSION = 'msj-1';
const ACTIVITY_FACTOR = { sedentary: 1.2, light: 1.375, moderate: 1.55, very: 1.725 } as const;
const GOAL_FACTOR: Record<Goal, number> = { cutting: -0.15, bulking: 0.1, maintenance: 0, general: 0 };
const KCAL_FLOOR = { female: 1200, male: 1500 } as const;
const t = (en: string, so: string): Text => ({ en, so });
const round = (v: number, step: number) => Math.round(v / step) * step;
const bmi = (i: Pick<NutritionInput, 'weightKg' | 'heightCm'>) => i.weightKg / (i.heightCm / 100) ** 2;

/** Why no automated target should be given, or null. */
export function ineligibility(i: NutritionInput): Text | null {
  if (i.needsIndividualCare) {
    return t('Your situation needs individual advice from a qualified health professional. GymHage will not calculate a target.',
      'Xaaladdaadu waxay u baahan tahay talo gaar ah oo xirfadle caafimaad. GymHage kuuma xisaabin doono bartilmaameed.');
  }
  if (bmi(i) < 17) {
    return t('These measurements are below the range this estimate is meant for. Please speak with a health professional.',
      'Cabbirradan waa ka hooseeyaan inta qiyaastan loogu talagalay. Fadlan la hadal xirfadle caafimaad.');
  }
  return null;
}

export const minimumKcal = (sex: NutritionInput['sex'], bmr: number) => round(Math.max(bmr, KCAL_FLOOR[sex]), 10);

export function macros(kcal: number, input: Pick<NutritionInput, 'weightKg' | 'heightCm'>): Nutrients {
  // Protein is based on at most the weight at BMI 25.
  const reference = Math.min(input.weightKg, 25 * (input.heightCm / 100) ** 2);
  const protein = Math.round(Math.min(1.6 * reference, (kcal * 0.35) / 4));
  const fat = Math.round((kcal * 0.3) / 9);
  return { kcal, protein, fat, carbs: Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4)) };
}

export function estimate(i: NutritionInput) {
  const bmr = 10 * i.weightKg + 6.25 * i.heightCm - 5 * i.age + (i.sex === 'male' ? 5 : -161);
  const maintenanceKcal = round(bmr * ACTIVITY_FACTOR[i.activity], 10);
  const assumptions: Text[] = [
    t('Mifflin-St Jeor resting estimate multiplied by a conventional activity factor. Real needs can differ by several hundred kcal.',
      'Qiyaasta Mifflin-St Jeor oo lagu dhuftay isugeynta firfircoonida. Baahidaada dhabta ah way ka duwanaan kartaa boqollaal kcal.'),
  ];
  let factor = GOAL_FACTOR[i.goal];
  if (factor < 0 && bmi(i) < 18.5) {
    factor = 0;
    assumptions.push(t('No calorie deficit is applied at a body-mass index under 18.5.', 'Lama dhimo cunnada marka BMI ka hooseeyo 18.5.'));
  }
  const floor = minimumKcal(i.sex, bmr);
  let kcal = round(maintenanceKcal * (1 + factor), 10);
  if (factor < 0 && kcal < floor) {
    kcal = Math.min(floor, maintenanceKcal);
    assumptions.push(t('The deficit was limited so the target is not extreme.', 'Dhimista waa la xaddiday si aysan u noqon mid xad-dhaaf ah.'));
  }
  return { bmr: Math.round(bmr), maintenanceKcal, adjustmentKcal: kcal - maintenanceKcal, targets: macros(kcal, i), assumptions };
}

const DAY = 86_400_000;
export type Weighing = { date: string; weightKg: number };
const age = (date: string, now: Date) => (now.getTime() - Date.parse(date)) / DAY;

export function weightTrend(entries: Weighing[], now = new Date()): WeightTrend {
  const week = entries.filter((e) => age(e.date, now) < 7);
  const recent = entries.filter((e) => age(e.date, now) < 28).sort((a, b) => a.date.localeCompare(b.date));
  const average7 = week.length >= 3 ? Math.round((week.reduce((s, e) => s + e.weightKg, 0) / week.length) * 10) / 10 : null;
  let weeklyPercent: number | null = null;
  const span = recent.length ? (Date.parse(recent.at(-1)!.date) - Date.parse(recent[0]!.date)) / DAY : 0;
  if (recent.length >= 8 && span >= 14) {
    // Least-squares slope, so a single unusual weigh-in has limited influence.
    const xs = recent.map((e) => Date.parse(e.date) / DAY);
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
    const my = recent.reduce((a, e) => a + e.weightKg, 0) / recent.length;
    const slope = xs.reduce((s, x, k) => s + (x - mx) * (recent[k]!.weightKg - my), 0) / xs.reduce((s, x) => s + (x - mx) ** 2, 0);
    weeklyPercent = Math.round(((slope * 7) / my) * 10000) / 100;
  }
  return { average7, weeklyPercent, entries: entries.length };
}

/** A small change is proposed only with enough weigh-ins AND food logs. The user decides. */
export function proposeAdjustment(
  target: { createdAt: Date; goal: Goal; kcal: number; floor: number; ceiling: number },
  trend: WeightTrend,
  loggedDaysLast14: number,
  now = new Date(),
): Proposal {
  const rate = trend.weeklyPercent;
  if (rate === null || loggedDaysLast14 < 10 || now.getTime() - target.createdAt.getTime() < 14 * DAY) return null;
  let change = 0;
  if (target.goal === 'cutting') change = rate > -0.1 ? -100 : rate < -1 ? 150 : 0;
  else if (target.goal === 'bulking') change = rate < 0.1 ? 100 : rate > 0.5 ? -100 : 0;
  else change = rate > 0.5 ? -100 : rate < -0.5 ? 100 : 0;
  const newKcal = Math.min(target.ceiling, Math.max(target.floor, target.kcal + change));
  if (change === 0 || newKcal === target.kcal) return null;
  return {
    changeKcal: newKcal - target.kcal,
    newKcal,
    reason: t(
      `Your weight changed about ${rate}% per week over recent weigh-ins, and you logged food on ${loggedDaysLast14} of 14 days. A small change may fit your goal better.`,
      `Miisaankaagu wuxuu isbeddelay qiyaastii ${rate}% toddobaadkii, cuntadana waxaad diiwaan gelisay ${loggedDaysLast14} ka mid ah 14 maalmood. Isbeddel yar ayaa yoolkaaga ku habboonaan kara.`,
    ),
  };
}

export function scale(per100g: Nutrients, grams: number): Nutrients {
  const f = (v: number) => Math.round((v * grams) / 10) / 10;
  return { kcal: Math.round((per100g.kcal * grams) / 100), protein: f(per100g.protein), carbs: f(per100g.carbs), fat: f(per100g.fat) };
}

export type RecipeSource = Pick<Recipe, 'id' | 'name' | 'nameSo' | 'ingredients' | 'cookedYieldGrams' | 'servingGrams' | 'steps'>;

export function computeRecipe(r: RecipeSource, foods: Map<string, Food>): Recipe {
  const total: Nutrients = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  const allergens = new Set<Food['allergens'][number]>();
  for (const i of r.ingredients) {
    const food = foods.get(i.foodId);
    if (!food) throw new Error(`Unknown ingredient ${i.foodId}`);
    food.allergens.forEach((a) => allergens.add(a));
    for (const k of Object.keys(total) as (keyof Nutrients)[]) total[k] += (food.per100g[k] * i.grams) / 100;
  }
  const per100g = scale(total, (100 * 100) / r.cookedYieldGrams);
  return { ...r, allergens: [...allergens], per100g, perServing: scale(total, (100 * r.servingGrams) / r.cookedYieldGrams) };
}
