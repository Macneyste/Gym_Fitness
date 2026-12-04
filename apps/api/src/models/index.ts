import mongoose, { Schema } from 'mongoose';
import { ALLERGENS, EQUIPMENT, EXPERIENCE, GOALS, LANGS, MEALS, MOVEMENTS } from '@gymhage/contracts';

const { ObjectId, Mixed } = Schema.Types;
const opts = { timestamps: true, strict: 'throw' as const };
const owner = { type: ObjectId, ref: 'User', required: true } as const;

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true },
    role: { type: String, enum: ['member', 'admin'] as const, default: 'member', required: true },
    language: { type: String, enum: LANGS, default: 'so', required: true },
    sessionVersion: { type: Number, default: 0, required: true },
    allergies: [{ type: String, enum: ALLERGENS }],
  },
  opts,
);

const resetTokenSchema = new Schema(
  {
    userId: owner,
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  opts,
);

const profileSchema = new Schema(
  {
    userId: { ...owner, unique: true },
    isAdult: { type: Boolean, required: true },
    goal: { type: String, enum: GOALS, required: true },
    experience: { type: String, enum: EXPERIENCE, required: true },
    weekdays: [{ type: Number, min: 0, max: 6 }],
    sessionMinutes: { type: Number, required: true },
    equipment: [{ type: String, enum: EQUIPMENT }],
    excludedMovements: [{ type: String, enum: MOVEMENTS }],
    schemaVersion: { type: Number, default: 1 },
  },
  opts,
);

const exerciseSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    nameSo: { type: String, required: true },
    movement: { type: String, enum: MOVEMENTS, required: true },
    primaryMuscles: [String],
    secondaryMuscles: [String],
    equipment: [{ type: String, enum: EQUIPMENT }],
    difficulty: { type: String, enum: EXPERIENCE, required: true },
    setup: { type: Mixed, required: true },
    steps: [Mixed],
    mistakes: [Mixed],
    breathing: { type: Mixed, default: null },
    alternatives: [String],
    reviewStatus: { type: String, enum: ['not_reviewed', 'reviewed'], default: 'not_reviewed' },
    status: { type: String, enum: ['draft', 'reviewed', 'published', 'archived'], default: 'draft' },
    source: { type: String, required: true },
    version: { type: Number, default: 1 },
  },
  { ...opts, id: false }, // `id` is our stable slug, not the Mongoose virtual
);
exerciseSchema.index({ status: 1, movement: 1 });

const programTemplateSchema = new Schema(
  {
    templateId: { type: String, required: true, unique: true },
    daysPerWeek: [Number],
    days: [Mixed],
    version: { type: Number, default: 1 },
    status: { type: String, enum: ['draft', 'reviewed', 'published', 'archived'], default: 'draft' },
  },
  opts,
);

const userPlanSchema = new Schema(
  {
    userId: owner,
    active: { type: Boolean, required: true },
    templateId: String,
    templateVersion: Number,
    weekdays: [Number],
    reasons: [Mixed],
    days: [Mixed],
  },
  opts,
);
userPlanSchema.index({ userId: 1 }, { unique: true, partialFilterExpression: { active: true } });

const workoutSessionSchema = new Schema(
  {
    userId: owner,
    planId: { type: ObjectId, ref: 'UserPlan', required: true },
    dayIndex: { type: Number, required: true },
    dayName: { type: Mixed, required: true },
    status: { type: String, enum: ['active', 'paused', 'completed', 'abandoned'], required: true },
    open: { type: Boolean, required: true },
    startedAt: { type: Date, required: true },
    finishedAt: { type: Date, default: null },
    pausedAt: { type: Date, default: null },
    pausedMs: { type: Number, default: 0 },
    restEndsAt: { type: Date, default: null },
    feedback: { type: String, default: '' },
    // Bounded (max 20 exercises x 12 sets) and always read together.
    exercises: { type: [Mixed], required: true },
    revision: { type: Number, default: 0 },
    recentOps: [String],
    schemaVersion: { type: Number, default: 1 },
  },
  { ...opts, minimize: false },
);
workoutSessionSchema.index({ userId: 1, startedAt: -1 });
workoutSessionSchema.index({ userId: 1, open: 1 }, { unique: true, partialFilterExpression: { open: true } });

export const UserModel = mongoose.model('User', userSchema);
export const ResetTokenModel = mongoose.model('ResetToken', resetTokenSchema);
export const ProfileModel = mongoose.model('Profile', profileSchema);
export const ExerciseModel = mongoose.model('Exercise', exerciseSchema);
export const ProgramTemplateModel = mongoose.model('ProgramTemplate', programTemplateSchema);
export const UserPlanModel = mongoose.model('UserPlan', userPlanSchema);
export const WorkoutSessionModel = mongoose.model('WorkoutSession', workoutSessionSchema);

const published = { type: String, enum: ['draft', 'reviewed', 'published', 'archived'], default: 'draft' } as const;

const foodSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    name: String, nameSo: String, allergens: [String], per100g: { type: Mixed, required: true },
    source: String, sourceId: String, sourceName: String, status: published,
  },
  { ...opts, id: false },
);
const recipeSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    name: String, nameSo: String, ingredients: [Mixed], cookedYieldGrams: Number, servingGrams: Number, steps: [Mixed], status: published,
  },
  { ...opts, id: false },
);
const nutritionTargetSchema = new Schema(
  {
    userId: owner,
    formulaVersion: { type: String, required: true },
    inputs: { type: Mixed, required: true },
    bmr: Number, maintenanceKcal: Number, adjustmentKcal: Number,
    targets: { type: Mixed, required: true },
    assumptions: [Mixed],
    proposalDismissedAt: { type: Date, default: null },
  },
  opts,
);
nutritionTargetSchema.index({ userId: 1, createdAt: -1 });
const mealLogSchema = new Schema(
  {
    userId: owner,
    clientId: { type: String, required: true },
    date: { type: String, required: true },
    meal: { type: String, enum: MEALS, required: true },
    kind: { type: String, enum: ['food', 'recipe'], required: true },
    refId: String,
    grams: { type: Number, required: true },
    // Snapshot at logging time: later catalogue edits do not change past intake.
    name: { type: String, required: true },
    nutrients: { type: Mixed, required: true },
  },
  opts,
);
mealLogSchema.index({ userId: 1, date: 1 });
mealLogSchema.index({ userId: 1, clientId: 1 }, { unique: true });
const weightLogSchema = new Schema({ userId: owner, date: { type: String, required: true }, weightKg: { type: Number, required: true } }, opts);
weightLogSchema.index({ userId: 1, date: 1 }, { unique: true });
const checkInSchema = new Schema(
  { userId: owner, weekStart: { type: String, required: true }, adherence: Number, energy: Number, hunger: Number, recovery: Number, difficulty: Number, note: String },
  opts,
);
checkInSchema.index({ userId: 1, weekStart: 1 }, { unique: true });

export const FoodModel = mongoose.model('Food', foodSchema);
export const RecipeModel = mongoose.model('Recipe', recipeSchema);
export const NutritionTargetModel = mongoose.model('NutritionTarget', nutritionTargetSchema);
export const MealLogModel = mongoose.model('MealLog', mealLogSchema);
export const WeightLogModel = mongoose.model('WeightLog', weightLogSchema);
export const WeeklyCheckInModel = mongoose.model('WeeklyCheckIn', checkInSchema);
