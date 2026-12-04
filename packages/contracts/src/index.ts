// Browser-safe request schemas and response types. No database or server code here.
import { z } from 'zod';

export const LANGS = ['so', 'en'] as const;
export type Lang = (typeof LANGS)[number];
export type Text = { so: string; en: string };

export const GOALS = ['cutting', 'bulking', 'maintenance', 'general'] as const;
export const EXPERIENCE = ['beginner', 'intermediate'] as const;
export const EQUIPMENT = ['bodyweight', 'dumbbell', 'bench', 'barbell', 'cable', 'machine'] as const;
export const MOVEMENTS = ['squat', 'hinge', 'lunge', 'push', 'overhead', 'pull', 'core'] as const;
export const DURATIONS = [30, 45, 60] as const;
export const EFFORTS = ['easy', 'ok', 'hard'] as const;

export type Goal = (typeof GOALS)[number];
export type Experience = (typeof EXPERIENCE)[number];
export type Equipment = (typeof EQUIPMENT)[number];
export type Movement = (typeof MOVEMENTS)[number];
export type Effort = (typeof EFFORTS)[number];

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
const password = z.string().min(10).max(128);

export const registerSchema = z.strictObject({
  email,
  password,
  name: z.string().trim().min(1).max(60),
  language: z.enum(LANGS).default('so'),
});
export const loginSchema = z.strictObject({ email, password: z.string().min(1).max(128) });
export const forgotSchema = z.strictObject({ email });
export const resetSchema = z.strictObject({ token: z.string().regex(/^[a-f0-9]{64}$/), password });

const unique = <T>(a: T[]) => new Set(a).size === a.length;

export const profileSchema = z.strictObject({
  language: z.enum(LANGS),
  isAdult: z.literal(true),
  goal: z.enum(GOALS),
  experience: z.enum(EXPERIENCE),
  /** 0 = Sunday ... 6 = Saturday */
  weekdays: z.array(z.number().int().min(0).max(6)).min(2).max(4).refine(unique),
  sessionMinutes: z.union([z.literal(30), z.literal(45), z.literal(60)]),
  equipment: z.array(z.enum(EQUIPMENT)).min(1).refine(unique),
  excludedMovements: z.array(z.enum(MOVEMENTS)).refine(unique),
});
export type ProfileInput = z.infer<typeof profileSchema>;

const objectId = z.string().regex(/^[a-f0-9]{24}$/);
const slug = z.string().regex(/^[a-z0-9-]{1,60}$/);

export const startSessionSchema = z.strictObject({ dayIndex: z.number().int().min(0).max(6) });

export const setLogSchema = z.strictObject({
  reps: z.number().int().min(0).max(200).nullable(),
  weightKg: z.number().min(0).max(500).nullable(),
  warmup: z.boolean(),
  completedAt: z.iso.datetime().nullable(),
});
export type SetLog = z.infer<typeof setLogSchema>;

export const exerciseLogSchema = z.strictObject({
  key: z.string().max(20),
  exerciseId: slug,
  skipped: z.boolean(),
  pain: z.boolean(),
  effort: z.enum(EFFORTS).nullable(),
  note: z.string().max(500),
  sets: z.array(setLogSchema).max(12),
});
export type ExerciseLog = z.infer<typeof exerciseLogSchema>;

export const sessionStateSchema = z.strictObject({
  status: z.enum(['active', 'paused', 'completed', 'abandoned']),
  exercises: z.array(exerciseLogSchema).max(20),
  restEndsAt: z.iso.datetime().nullable(),
  pausedAt: z.iso.datetime().nullable(),
  pausedMs: z.number().int().min(0),
  finishedAt: z.iso.datetime().nullable(),
  feedback: z.string().max(1000),
});
export type SessionState = z.infer<typeof sessionStateSchema>;

export const syncSessionSchema = z.strictObject({
  operationId: z.uuid(),
  baseRevision: z.number().int().min(0),
  state: sessionStateSchema,
});
export type SyncSessionInput = z.infer<typeof syncSessionSchema>;

export const idParam = z.strictObject({ id: objectId });
export const slugParam = z.strictObject({ id: slug });
export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

// ---------- response shapes ----------
export type ApiError = { error: { code: string; message: string; fields?: Record<string, string> } };

export type User = { id: string; email: string; name: string; role: 'member' | 'admin'; language: Lang };

export type Exercise = {
  id: string;
  name: string;
  nameSo: string;
  movement: Movement;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  equipment: Equipment[];
  difficulty: Experience;
  setup: Text;
  steps: Text[];
  mistakes: Text[];
  breathing: Text | null;
  alternatives: string[];
  reviewStatus: 'not_reviewed' | 'reviewed';
  source: string;
  version: number;
};

export type PlannedExercise = {
  key: string;
  exerciseId: string;
  sets: number;
  repMin: number;
  repMax: number;
  restSec: number;
  /** compatible substitutes, chosen when the plan is built */
  alternatives: string[];
};
export type PlanDay = { name: Text; estimatedMinutes: number; exercises: PlannedExercise[]; unfilled: Movement[] };
export type Plan = {
  id?: string;
  templateId: string;
  templateVersion: number;
  weekdays: number[];
  reasons: Text[];
  days: PlanDay[];
};

export type Suggestion = {
  kind: 'start' | 'increase' | 'keep' | 'ease' | 'stop';
  weightKg: number | null;
  reason: Text;
};

export type SessionExercise = ExerciseLog & {
  plannedExerciseId: string;
  planned: PlannedExercise;
  previous: { date: string; sets: { reps: number; weightKg: number | null }[] } | null;
  suggestion: Suggestion;
};

export type WorkoutSession = Omit<SessionState, 'exercises'> & {
  id: string;
  planId: string;
  dayIndex: number;
  dayName: Text;
  startedAt: string;
  revision: number;
  exercises: SessionExercise[];
};

export type SessionSummary = {
  id: string;
  dayName: Text;
  status: WorkoutSession['status'];
  startedAt: string;
  finishedAt: string | null;
  durationMin: number | null;
  completedSets: number;
  plannedSets: number;
  skipped: number;
};

export type Progress = {
  totalCompleted: number;
  completedLast7Days: number;
  plannedPerWeek: number;
  exercises: { exerciseId: string; points: { date: string; topWeightKg: number | null; totalReps: number }[] }[];
};

// ---------- nutrition, weight and check-ins ----------
export const ALLERGENS = ['egg', 'milk', 'fish', 'gluten', 'peanut'] as const;
export const SEXES = ['female', 'male'] as const;
export const ACTIVITY = ['sedentary', 'light', 'moderate', 'very'] as const;
export const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export type Allergen = (typeof ALLERGENS)[number];
export type Meal = (typeof MEALS)[number];

/** Calendar date in the user's own timezone. */
export const dateSchema = z.iso.date();

export const nutritionInputSchema = z.strictObject({
  sex: z.enum(SEXES),
  age: z.number().int().min(18).max(80),
  heightCm: z.number().min(120).max(230),
  weightKg: z.number().min(35).max(250),
  activity: z.enum(ACTIVITY),
  goal: z.enum(GOALS),
  /** pregnancy, breastfeeding, eating-disorder concerns or a condition needing individual care */
  needsIndividualCare: z.boolean(),
});
export type NutritionInput = z.infer<typeof nutritionInputSchema>;

export const allergiesSchema = z.strictObject({ allergies: z.array(z.enum(ALLERGENS)).refine(unique) });

export const mealLogSchema = z.strictObject({
  clientId: z.uuid(),
  date: dateSchema,
  meal: z.enum(MEALS),
  kind: z.enum(['food', 'recipe']),
  refId: slug,
  grams: z.number().min(1).max(3000),
});
export type MealLogInput = z.infer<typeof mealLogSchema>;

export const weightSchema = z.strictObject({ date: dateSchema, weightKg: z.number().min(30).max(300) });
const score = z.number().int().min(1).max(5);
export const checkInSchema = z.strictObject({
  weekStart: dateSchema,
  adherence: score, energy: score, hunger: score, recovery: score, difficulty: score,
  note: z.string().max(500),
});
export type CheckIn = z.infer<typeof checkInSchema>;
export const rangeQuery = z.object({ from: dateSchema, to: dateSchema });

export type Nutrients = { kcal: number; protein: number; carbs: number; fat: number };
export type Food = {
  id: string; name: string; nameSo: string; allergens: Allergen[]; per100g: Nutrients;
  source: string; sourceId: string; sourceName: string;
};
export type Recipe = {
  id: string; name: string; nameSo: string;
  ingredients: { foodId: string; grams: number; swap: Text | null }[];
  cookedYieldGrams: number; servingGrams: number; steps: Text[];
  allergens: Allergen[]; per100g: Nutrients; perServing: Nutrients;
};
export type NutritionTarget = {
  id: string; calculatedAt: string; formulaVersion: string; inputs: Omit<NutritionInput, 'needsIndividualCare'>;
  bmr: number; maintenanceKcal: number; adjustmentKcal: number; targets: Nutrients; assumptions: Text[];
};
export type Proposal = { changeKcal: number; newKcal: number; reason: Text } | null;
export type MealLog = Omit<MealLogInput, 'clientId'> & { id: string; name: string; nutrients: Nutrients };
export type WeightTrend = {
  average7: number | null;
  /** change per week as a percentage of body weight; null without enough data */
  weeklyPercent: number | null;
  entries: number;
};
