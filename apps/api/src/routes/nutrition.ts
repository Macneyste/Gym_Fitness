import { Router } from 'express';
import {
  allergiesSchema, checkInSchema, dateSchema, idParam, mealLogSchema, nutritionInputSchema, rangeQuery, slugParam, weightSchema,
  type Food, type MealLog, type NutritionTarget, type Proposal, type Recipe,
} from '@gymhage/contracts';
import {
  computeRecipe, estimate, FORMULA_VERSION, ineligibility, macros, minimumKcal, proposeAdjustment, scale, weightTrend, type RecipeSource,
} from '../domain/nutrition.ts';
import { HttpError, isDuplicateKey, notFound, parse } from '../lib/http.ts';
import { requireUser } from '../lib/security.ts';
import {
  FoodModel, MealLogModel, NutritionTargetModel, RecipeModel, UserModel, WeeklyCheckInModel, WeightLogModel,
} from '../models/index.ts';

const FOOD_FIELDS = '-_id id name nameSo allergens per100g source sourceId sourceName';
const publishedFoods = () => FoodModel.find({ status: 'published' }).select(FOOD_FIELDS).sort({ name: 1 }).lean() as unknown as Promise<Food[]>;

async function publishedRecipes(): Promise<Recipe[]> {
  const [recipes, foods] = await Promise.all([
    RecipeModel.find({ status: 'published' }).select('-_id id name nameSo ingredients cookedYieldGrams servingGrams steps').sort({ name: 1 }).lean(),
    publishedFoods(),
  ]);
  const byId = new Map(foods.map((f) => [f.id, f]));
  return (recipes as unknown as RecipeSource[]).map((r) => computeRecipe(r, byId));
}

/* eslint-disable @typescript-eslint/no-explicit-any -- documents hold validated Mixed fields */
const targetDto = (d: any): NutritionTarget => ({
  id: String(d._id), calculatedAt: d.createdAt.toISOString(), formulaVersion: d.formulaVersion, inputs: d.inputs,
  bmr: d.bmr, maintenanceKcal: d.maintenanceKcal, adjustmentKcal: d.adjustmentKcal, targets: d.targets, assumptions: d.assumptions,
});
const logDto = (d: any): MealLog => ({
  id: String(d._id), date: d.date, meal: d.meal, kind: d.kind, refId: d.refId, grams: d.grams, name: d.name, nutrients: d.nutrients,
});

const isoDay = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
/** Tomorrow is allowed because the user's timezone may be ahead of the server. */
function notInFuture(date: string) {
  if (date > isoDay(1)) throw new HttpError(400, 'validation_failed', 'Date cannot be in the future');
}

const latestTarget = (userId: string) => NutritionTargetModel.findOne({ userId }).sort({ createdAt: -1, _id: -1 }).lean();

async function currentProposal(userId: string, target: any): Promise<Proposal> {
  if (!target) return null;
  // A declined suggestion stays quiet for a week.
  if (target.proposalDismissedAt && Date.now() - target.proposalDismissedAt.getTime() < 7 * 86_400_000) return null;
  const [weights, loggedDays] = await Promise.all([
    WeightLogModel.find({ userId, date: { $gte: isoDay(-28) } }, { _id: 0, date: 1, weightKg: 1 }).lean(),
    MealLogModel.distinct('date', { userId, date: { $gte: isoDay(-13) } }),
  ]);
  return proposeAdjustment(
    {
      createdAt: target.createdAt, goal: target.inputs.goal, kcal: target.targets.kcal,
      floor: minimumKcal(target.inputs.sex, target.bmr), ceiling: Math.round((target.maintenanceKcal * 1.25) / 10) * 10,
    },
    weightTrend(weights as { date: string; weightKg: number }[]),
    loggedDays.length,
  );
}

export function nutritionRoutes() {
  const router = Router();

  // ---- public catalogue ----
  router.get('/foods', async (_req, res) => {
    res.json({ items: await publishedFoods() });
  });
  router.get('/recipes', async (_req, res) => {
    res.json({ items: await publishedRecipes() });
  });
  router.get('/recipes/:id', async (req, res) => {
    const { id } = parse(slugParam, req.params);
    const item = (await publishedRecipes()).find((r) => r.id === id);
    if (!item) throw notFound();
    res.json({ item });
  });

  // ---- private ----
  router.use(['/allergies', '/nutrition-targets', '/meal-logs', '/weight-logs', '/check-ins'], requireUser);

  router.get('/allergies', async (req, res) => {
    const user = await UserModel.findById(req.user!.id, { allergies: 1 }).lean();
    res.json({ allergies: user?.allergies ?? [] });
  });
  router.put('/allergies', async (req, res) => {
    const { allergies } = parse(allergiesSchema, req.body);
    await UserModel.updateOne({ _id: req.user!.id }, { allergies });
    res.json({ allergies });
  });

  router.get('/nutrition-targets/current', async (req, res) => {
    const target = await latestTarget(req.user!.id);
    res.json({ target: target && targetDto(target), proposal: await currentProposal(req.user!.id, target) });
  });

  router.post('/nutrition-targets', async (req, res) => {
    const input = parse(nutritionInputSchema, req.body);
    const refusal = ineligibility(input);
    // The sensitive answer itself is deliberately not stored.
    if (refusal) return void res.json({ target: null, refusal });
    const { needsIndividualCare: _unused, ...inputs } = input;
    const created = await NutritionTargetModel.create({ userId: req.user!.id, formulaVersion: FORMULA_VERSION, inputs, ...estimate(input) });
    res.status(201).json({ target: targetDto(created), refusal: null });
  });

  router.post('/nutrition-targets/proposal/accept', async (req, res) => {
    const userId = req.user!.id;
    const target: any = await latestTarget(userId);
    const proposal = await currentProposal(userId, target);
    if (!proposal) throw new HttpError(409, 'no_proposal', 'There is no change to accept');
    const created = await NutritionTargetModel.create({
      userId, formulaVersion: target.formulaVersion, inputs: target.inputs, bmr: target.bmr, maintenanceKcal: target.maintenanceKcal,
      adjustmentKcal: proposal.newKcal - target.maintenanceKcal, targets: macros(proposal.newKcal, target.inputs),
      assumptions: [...target.assumptions, proposal.reason],
    });
    res.status(201).json({ target: targetDto(created) });
  });
  router.post('/nutrition-targets/proposal/dismiss', async (req, res) => {
    const target = await latestTarget(req.user!.id);
    if (target) await NutritionTargetModel.updateOne({ _id: target._id, userId: req.user!.id }, { proposalDismissedAt: new Date() });
    res.json({ ok: true });
  });

  router.get('/meal-logs', async (req, res) => {
    const { from, to } = parse(rangeQuery, req.query);
    const items = await MealLogModel.find({ userId: req.user!.id, date: { $gte: from, $lte: to } })
      .sort({ date: 1, createdAt: 1 }).limit(500).lean();
    res.json({ items: items.map(logDto) });
  });

  router.post('/meal-logs', async (req, res) => {
    const { clientId, ...input } = parse(mealLogSchema, req.body);
    notInFuture(input.date);
    const userId = req.user!.id;
    const source =
      input.kind === 'food'
        ? (await publishedFoods()).find((f) => f.id === input.refId)
        : (await publishedRecipes()).find((r) => r.id === input.refId);
    if (!source) throw notFound();
    try {
      // Nutrient values are computed here, never taken from the client.
      const created = await MealLogModel.create({ userId, clientId, ...input, name: source.name, nutrients: scale(source.per100g, input.grams) });
      res.status(201).json({ item: logDto(created) });
    } catch (e) {
      if (!isDuplicateKey(e)) throw e;
      res.json({ item: logDto(await MealLogModel.findOne({ userId, clientId }).lean()) });
    }
  });

  router.delete('/meal-logs/:id', async (req, res) => {
    const { id } = parse(idParam, req.params);
    const { deletedCount } = await MealLogModel.deleteOne({ _id: id, userId: req.user!.id });
    if (!deletedCount) throw notFound();
    res.status(204).end();
  });

  router.get('/weight-logs', async (req, res) => {
    const items = await WeightLogModel.find({ userId: req.user!.id }, { _id: 0, date: 1, weightKg: 1 }).sort({ date: -1 }).limit(180).lean();
    const entries = items.reverse() as { date: string; weightKg: number }[];
    res.json({ items: entries, trend: weightTrend(entries) });
  });
  router.put('/weight-logs', async (req, res) => {
    const { date, weightKg } = parse(weightSchema, req.body);
    notInFuture(date);
    await WeightLogModel.updateOne({ userId: req.user!.id, date }, { weightKg }, { upsert: true });
    res.json({ ok: true });
  });
  router.delete('/weight-logs/:date', async (req, res) => {
    const date = parse(dateSchema, req.params.date);
    const { deletedCount } = await WeightLogModel.deleteOne({ userId: req.user!.id, date });
    if (!deletedCount) throw notFound();
    res.status(204).end();
  });

  router.get('/check-ins', async (req, res) => {
    const items = await WeeklyCheckInModel.find({ userId: req.user!.id })
      .select('-_id weekStart adherence energy hunger recovery difficulty note').sort({ weekStart: -1 }).limit(12).lean();
    res.json({ items });
  });
  router.put('/check-ins', async (req, res) => {
    const { weekStart, ...fields } = parse(checkInSchema, req.body);
    notInFuture(weekStart);
    await WeeklyCheckInModel.updateOne({ userId: req.user!.id, weekStart }, { $set: fields }, { upsert: true });
    res.json({ ok: true });
  });

  return router;
}
