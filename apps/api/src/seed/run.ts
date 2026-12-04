import { ExerciseModel, FoodModel, ProgramTemplateModel, RecipeModel } from '../models/index.ts';
import { foods } from './foods.ts';
import { recipes } from './recipes.ts';
import { exercises, templates } from './content.ts';

/** Idempotent. Only inserts missing records, so later admin edits are not overwritten. */
export async function seedContent() {
  for (const e of exercises) {
    await ExerciseModel.updateOne({ id: e.id }, { $setOnInsert: { ...e, status: 'published' } }, { upsert: true });
  }
  for (const t of templates) {
    await ProgramTemplateModel.updateOne({ templateId: t.templateId }, { $setOnInsert: { ...t, status: 'published' } }, { upsert: true });
  }
  for (const f of foods) {
    await FoodModel.updateOne({ id: f.id }, { $setOnInsert: { ...f, status: 'published' } }, { upsert: true });
  }
  for (const r of recipes) {
    await RecipeModel.updateOne({ id: r.id }, { $setOnInsert: { ...r, status: 'published' } }, { upsert: true });
  }
  return { exercises: exercises.length, templates: templates.length, foods: foods.length, recipes: recipes.length };
}
