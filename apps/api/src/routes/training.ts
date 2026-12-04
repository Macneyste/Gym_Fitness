import { Router } from 'express';
import {
  idParam, profileSchema, slugParam, startSessionSchema, syncSessionSchema,
  type Exercise, type Plan, type ProfileInput, type Progress, type SessionSummary, type WorkoutSession,
} from '@gymhage/contracts';
import { buildPlan, type Template } from '../domain/plan.ts';
import { completedWorkingSets, suggest, type Performance } from '../domain/progression.ts';
import { mergeExercises, syncDecision } from '../domain/session.ts';
import { HttpError, isDuplicateKey, notFound, parse } from '../lib/http.ts';
import { requireUser } from '../lib/security.ts';
import {
  ExerciseModel, ProfileModel, ProgramTemplateModel, UserModel, UserPlanModel, WorkoutSessionModel,
} from '../models/index.ts';

const EXERCISE_FIELDS =
  '-_id id name nameSo movement primaryMuscles secondaryMuscles equipment difficulty setup steps mistakes breathing alternatives reviewStatus source version';

const publishedExercises = () =>
  ExerciseModel.find({ status: 'published' }).select(EXERCISE_FIELDS).sort({ name: 1 }).lean() as unknown as Promise<Exercise[]>;

async function planFor(profile: ProfileInput): Promise<Plan> {
  const [exercises, templates] = await Promise.all([
    publishedExercises(),
    ProgramTemplateModel.find({ status: 'published' }).lean(),
  ]);
  if (!templates.length) throw new HttpError(503, 'content_unavailable', 'No program templates are published. Run the seed command.');
  return buildPlan(profile, templates as unknown as Template[], exercises);
}

/* eslint-disable @typescript-eslint/no-explicit-any -- documents hold validated Mixed fields */
function planDto(p: any): Plan {
  return {
    id: String(p._id), templateId: p.templateId, templateVersion: p.templateVersion,
    weekdays: [...p.weekdays], reasons: p.reasons, days: p.days,
  };
}

function sessionDto(s: any): WorkoutSession {
  return {
    id: String(s._id), planId: String(s.planId), dayIndex: s.dayIndex, dayName: s.dayName, status: s.status,
    startedAt: s.startedAt.toISOString(),
    finishedAt: s.finishedAt?.toISOString() ?? null,
    pausedAt: s.pausedAt?.toISOString() ?? null,
    restEndsAt: s.restEndsAt?.toISOString() ?? null,
    pausedMs: s.pausedMs, feedback: s.feedback ?? '', revision: s.revision, exercises: s.exercises,
  };
}

function summaryDto(s: any): SessionSummary {
  const logs = s.exercises as WorkoutSession['exercises'];
  const end: Date | null = s.finishedAt ?? null;
  return {
    id: String(s._id), dayName: s.dayName, status: s.status,
    startedAt: s.startedAt.toISOString(), finishedAt: end?.toISOString() ?? null,
    durationMin: end ? Math.max(0, Math.round((end.getTime() - s.startedAt.getTime() - s.pausedMs) / 60_000)) : null,
    completedSets: logs.reduce((n, e) => n + completedWorkingSets(e.sets).length, 0),
    plannedSets: logs.reduce((n, e) => n + e.planned.sets, 0),
    skipped: logs.filter((e) => e.skipped).length,
  };
}

/** Most recent completed performance of each requested exercise, for this user only. */
async function lastPerformances(userId: string, exerciseIds: string[]) {
  const sessions = await WorkoutSessionModel.find({ userId, status: 'completed', 'exercises.exerciseId': { $in: exerciseIds } })
    .sort({ startedAt: -1 }).limit(60).select('startedAt exercises').lean();
  const found = new Map<string, Performance>();
  for (const s of sessions) {
    for (const e of s.exercises as WorkoutSession['exercises']) {
      if (found.has(e.exerciseId) || !exerciseIds.includes(e.exerciseId)) continue;
      if (!e.pain && completedWorkingSets(e.sets).length === 0) continue;
      found.set(e.exerciseId, { date: s.startedAt, sets: e.sets, effort: e.effort, pain: e.pain });
    }
  }
  return found;
}

export function trainingRoutes() {
  const router = Router();

  // ---- public content ----
  router.get('/exercises', async (_req, res) => {
    res.json({ items: await publishedExercises() });
  });
  router.get('/exercises/:id', async (req, res) => {
    const { id } = parse(slugParam, req.params);
    const item = await ExerciseModel.findOne({ id, status: 'published' }).select(EXERCISE_FIELDS).lean();
    if (!item) throw notFound();
    res.json({ item });
  });
  router.post('/plans/preview', async (req, res) => {
    res.json({ plan: await planFor(parse(profileSchema, req.body)) });
  });

  // ---- private ----
  router.use(['/profile', '/plans', '/workout-sessions', '/progress'], requireUser);

  router.get('/profile', async (req, res) => {
    const p = await ProfileModel.findOne({ userId: req.user!.id }).lean();
    const profile = p && {
      language: req.user!.language, isAdult: true, goal: p.goal, experience: p.experience, weekdays: p.weekdays,
      sessionMinutes: p.sessionMinutes, equipment: p.equipment, excludedMovements: p.excludedMovements,
    };
    res.json({ profile });
  });

  /** Saving the profile also replaces the active plan. Completed sessions keep their own snapshot. */
  router.put('/profile', async (req, res) => {
    const input = parse(profileSchema, req.body);
    const userId = req.user!.id;
    const { language, ...fields } = input;
    const plan = await planFor(input);
    await ProfileModel.updateOne({ userId }, { $set: fields }, { upsert: true, runValidators: true });
    await UserModel.updateOne({ _id: userId }, { language });
    await UserPlanModel.updateMany({ userId, active: true }, { active: false });
    try {
      const saved = await UserPlanModel.create({
        userId, active: true, templateId: plan.templateId, templateVersion: plan.templateVersion,
        weekdays: plan.weekdays, reasons: plan.reasons, days: plan.days,
      });
      res.json({ plan: planDto(saved) });
    } catch (e) {
      if (isDuplicateKey(e)) throw new HttpError(409, 'conflict', 'The plan was changed at the same time. Try again.');
      throw e;
    }
  });

  router.get('/plans/current', async (req, res) => {
    const userId = req.user!.id;
    const [plan, open] = await Promise.all([
      UserPlanModel.findOne({ userId, active: true }).lean(),
      WorkoutSessionModel.findOne({ userId, open: true }, { _id: 1 }).lean(),
    ]);
    const openSessionId = open ? String(open._id) : null;
    if (!plan) return void res.json({ plan: null, nextDayIndex: 0, openSessionId });
    // Rotation follows completed workouts, so missed days are never stacked up.
    const completed = await WorkoutSessionModel.countDocuments({ userId, planId: plan._id, status: 'completed' });
    res.json({ plan: planDto(plan), nextDayIndex: completed % plan.days.length, openSessionId });
  });

  router.post('/workout-sessions', async (req, res) => {
    const { dayIndex } = parse(startSessionSchema, req.body);
    const userId = req.user!.id;
    const open = await WorkoutSessionModel.findOne({ userId, open: true }).lean();
    if (open) return void res.json({ session: sessionDto(open) });

    const plan = await UserPlanModel.findOne({ userId, active: true }).lean();
    if (!plan) throw new HttpError(409, 'no_plan', 'Complete onboarding first');
    const day = (plan.days as unknown as Plan['days'])[dayIndex];
    if (!day || day.exercises.length === 0) throw new HttpError(400, 'validation_failed', 'That workout day does not exist');

    const history = await lastPerformances(userId, day.exercises.map((e) => e.exerciseId));
    const exercises: WorkoutSession['exercises'] = day.exercises.map((planned) => {
      const last = history.get(planned.exerciseId) ?? null;
      return {
        key: planned.key, plannedExerciseId: planned.exerciseId, exerciseId: planned.exerciseId, planned,
        previous: last && {
          date: last.date.toISOString(),
          sets: completedWorkingSets(last.sets).map((s) => ({ reps: s.reps!, weightKg: s.weightKg })),
        },
        suggestion: suggest(last, planned),
        skipped: false, pain: false, effort: null, note: '',
        sets: Array.from({ length: planned.sets }, () => ({ reps: null, weightKg: null, warmup: false, completedAt: null })),
      };
    });
    try {
      const created = await WorkoutSessionModel.create({
        userId, planId: plan._id, dayIndex, dayName: day.name, status: 'active', open: true, startedAt: new Date(), exercises,
      });
      res.status(201).json({ session: sessionDto(created) });
    } catch (e) {
      if (!isDuplicateKey(e)) throw e;
      // A simultaneous request created it first.
      res.json({ session: sessionDto(await WorkoutSessionModel.findOne({ userId, open: true }).lean()) });
    }
  });

  router.get('/workout-sessions', async (req, res) => {
    const items = await WorkoutSessionModel.find({ userId: req.user!.id }).sort({ startedAt: -1 }).limit(50)
      .select('dayName status startedAt finishedAt pausedMs exercises').lean();
    res.json({ items: items.map(summaryDto) });
  });

  router.get('/workout-sessions/:id', async (req, res) => {
    const { id } = parse(idParam, req.params);
    const s = await WorkoutSessionModel.findOne({ _id: id, userId: req.user!.id }).lean();
    if (!s) throw notFound();
    res.json({ session: sessionDto(s) });
  });

  router.put('/workout-sessions/:id', async (req, res) => {
    const { id } = parse(idParam, req.params);
    const { operationId, baseRevision, state } = parse(syncSessionSchema, req.body);
    const filter = { _id: id, userId: req.user!.id };
    const stored = await WorkoutSessionModel.findOne(filter).lean();
    if (!stored) throw notFound();

    const conflict = (current: unknown) =>
      new HttpError(409, 'revision_conflict', 'This workout changed elsewhere', { session: sessionDto(current) });
    const decision = syncDecision(stored as never, operationId, baseRevision);
    if (decision === 'duplicate') return void res.json({ session: sessionDto(stored) });
    if (decision === 'conflict') throw conflict(stored);

    const open = state.status === 'active' || state.status === 'paused';
    // Client clocks are not trusted outside the session's real window.
    const finishedAt = open
      ? null
      : new Date(Math.min(Date.now(), Math.max(stored.startedAt.getTime(), Date.parse(state.finishedAt ?? '') || Date.now())));
    const updated = await WorkoutSessionModel.findOneAndUpdate(
      { ...filter, revision: baseRevision },
      {
        $set: {
          status: state.status, open, finishedAt, feedback: state.feedback, pausedMs: state.pausedMs,
          pausedAt: state.pausedAt, restEndsAt: state.restEndsAt,
          exercises: mergeExercises(stored.exercises as never, state.exercises),
        },
        $inc: { revision: 1 },
        $push: { recentOps: { $each: [operationId], $slice: -50 } },
      },
      { returnDocument: 'after' },
    ).lean();
    if (!updated) {
      const current = await WorkoutSessionModel.findOne(filter).lean();
      if (current?.recentOps.includes(operationId)) return void res.json({ session: sessionDto(current) });
      throw conflict(current);
    }
    res.json({ session: sessionDto(updated) });
  });

  router.get('/progress', async (req, res) => {
    const userId = req.user!.id;
    const weekAgo = new Date(Date.now() - 7 * 86_400_000);
    const [sessions, plan, totalCompleted, completedLast7Days] = await Promise.all([
      WorkoutSessionModel.find({ userId, status: 'completed' }).sort({ startedAt: -1 }).limit(100).select('startedAt exercises').lean(),
      UserPlanModel.findOne({ userId, active: true }, { weekdays: 1 }).lean(),
      WorkoutSessionModel.countDocuments({ userId, status: 'completed' }),
      WorkoutSessionModel.countDocuments({ userId, status: 'completed', startedAt: { $gte: weekAgo } }),
    ]);
    const byExercise = new Map<string, Progress['exercises'][number]['points']>();
    for (const s of [...sessions].reverse()) {
      for (const e of s.exercises as WorkoutSession['exercises']) {
        const done = completedWorkingSets(e.sets);
        if (!done.length) continue;
        const weights = done.flatMap((x) => (x.weightKg === null ? [] : [x.weightKg]));
        const points = byExercise.get(e.exerciseId) ?? [];
        points.push({
          date: s.startedAt.toISOString(),
          topWeightKg: weights.length ? Math.max(...weights) : null,
          totalReps: done.reduce((n, x) => n + x.reps!, 0),
        });
        byExercise.set(e.exerciseId, points);
      }
    }
    const progress: Progress = {
      totalCompleted,
      completedLast7Days,
      plannedPerWeek: plan?.weekdays.length ?? 0,
      exercises: [...byExercise].map(([exerciseId, points]) => ({ exerciseId, points })),
    };
    res.json({ progress });
  });

  return router;
}
