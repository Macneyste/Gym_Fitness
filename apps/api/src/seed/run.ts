import { ExerciseModel, ProgramTemplateModel } from '../models/index.ts';
import { exercises, templates } from './content.ts';

/** Idempotent. Only inserts missing records, so later admin edits are not overwritten. */
export async function seedContent() {
  for (const e of exercises) {
    await ExerciseModel.updateOne({ id: e.id }, { $setOnInsert: { ...e, status: 'published' } }, { upsert: true });
  }
  for (const t of templates) {
    await ProgramTemplateModel.updateOne({ templateId: t.templateId }, { $setOnInsert: { ...t, status: 'published' } }, { upsert: true });
  }
  return { exercises: exercises.length, templates: templates.length };
}
