import { randomUUID } from 'node:crypto';
import session from 'express-session';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { SessionState, WorkoutSession } from '@gymhage/contracts';
import { createApp } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';
import { FoodModel, UserModel } from '../src/models/index.ts';
import { seedContent } from '../src/seed/run.ts';

let mongo: MongoMemoryServer;
let app: ReturnType<typeof createApp>;
const mail: string[] = [];

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await mongoose.syncIndexes();
  await seedContent();
  app = createApp({
    config: { ...loadConfig({ NODE_ENV: 'test' }), authRateLimit: 1000 },
    store: new session.MemoryStore(),
    mailer: { send: async (_to, _subject, body) => void mail.push(body) },
  });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

const profile = {
  language: 'en', isAdult: true, goal: 'general', experience: 'beginner', weekdays: [1, 4],
  sessionMinutes: 45, equipment: ['dumbbell', 'bench'], excludedMovements: [],
};
const password = 'a-long-test-password';

async function client() {
  const agent = request.agent(app);
  let token = (await agent.get('/api/v1/auth/session')).body.csrfToken as string;
  const send = async (method: 'post' | 'put' | 'delete', url: string, body?: object) => {
    const res = await agent[method](`/api/v1${url}`).set('x-csrf-token', token).send(body);
    if (res.body.csrfToken) token = res.body.csrfToken;
    return res;
  };
  return { agent, send, get: (url: string) => agent.get(`/api/v1${url}`) };
}
async function member(email: string) {
  const c = await client();
  expect((await c.send('post', '/auth/register', { email, password, name: 'Test' })).status).toBe(201);
  return c;
}
const toState = (s: WorkoutSession): SessionState => ({
  status: s.status, restEndsAt: s.restEndsAt, pausedAt: s.pausedAt, pausedMs: s.pausedMs, finishedAt: s.finishedAt, feedback: s.feedback,
  exercises: s.exercises.map(({ key, exerciseId, skipped, pain, effort, note, sets }) => ({ key, exerciseId, skipped, pain, effort, note, sets })),
});

describe('auth and security', () => {
  it('registers, sets a protected cookie on login, and logs out', async () => {
    const c = await member('auth@example.test');
    expect((await c.get('/auth/session')).body.user).toMatchObject({ email: 'auth@example.test', role: 'member' });
    await c.send('post', '/auth/logout');
    expect((await c.get('/profile')).status).toBe(401);

    const again = await client();
    const login = await again.send('post', '/auth/login', { email: 'auth@example.test', password });
    expect(login.status).toBe(200);
    const cookie = String(login.headers['set-cookie']);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
  });
  it('gives one generic error for wrong password and unknown email', async () => {
    const c = await client();
    const a = await c.send('post', '/auth/login', { email: 'auth@example.test', password: 'nope-nope-nope' });
    const b = await c.send('post', '/auth/login', { email: 'nobody@example.test', password: 'nope-nope-nope' });
    expect(a.status).toBe(401);
    expect(b.body).toEqual(a.body);
  });
  it('rejects writes without a CSRF token or from another origin', async () => {
    const c = await member('csrf@example.test');
    expect((await c.agent.put('/api/v1/profile').send(profile)).body.error.code).toBe('csrf_failed');
    const res = await c.agent.put('/api/v1/profile').set('origin', 'https://evil.example').send(profile);
    expect(res.body.error.code).toBe('bad_origin');
  });
  it('rejects role injection and operator injection', async () => {
    const c = await client();
    expect((await c.send('post', '/auth/register', { email: 'x@example.test', password, name: 'X', role: 'admin' })).status).toBe(400);
    expect((await c.send('post', '/auth/login', { email: { $ne: null }, password })).status).toBe(400);
  });
  it('keeps members out of admin routes until the database says otherwise', async () => {
    const c = await member('role@example.test');
    expect((await (await client()).get('/admin/overview')).status).toBe(401);
    expect((await c.get('/admin/overview')).status).toBe(403);
    await UserModel.updateOne({ email: 'role@example.test' }, { role: 'admin' });
    expect((await c.get('/admin/overview')).status).toBe(200);
  });
  it('resets the password once, without exposing the link, and revokes old sessions', async () => {
    const old = await member('reset@example.test');
    const c = await client();
    const res = await c.send('post', '/auth/forgot-password', { email: 'reset@example.test' });
    expect(res.body).toEqual({ ok: true });
    const token = mail.at(-1)!.split('#')[1]!;
    expect((await c.send('post', '/auth/reset-password', { token, password: 'a-brand-new-password' })).status).toBe(200);
    expect((await c.send('post', '/auth/reset-password', { token, password: 'a-brand-new-password' })).status).toBe(400);
    expect((await old.get('/profile')).status).toBe(401);
  });
});

describe('workout flow', () => {
  it('onboards, trains, syncs idempotently, preserves history and isolates users', async () => {
    const a = await member('a@example.test');
    const b = await member('b@example.test');
    expect((await a.send('put', '/profile', { ...profile, isAdult: false })).status).toBe(400);
    expect((await a.send('put', '/profile', profile)).status).toBe(200);

    const started = await a.send('post', '/workout-sessions', { dayIndex: 0 });
    expect(started.status).toBe(201);
    const s: WorkoutSession = started.body.session;
    expect((await a.send('post', '/workout-sessions', { dayIndex: 1 })).body.session.id).toBe(s.id);

    // another user can neither read nor write it
    expect((await b.get(`/workout-sessions/${s.id}`)).status).toBe(404);
    const hijack = { operationId: randomUUID(), baseRevision: 0, state: toState(s) };
    expect((await b.send('put', `/workout-sessions/${s.id}`, hijack)).status).toBe(404);
    expect((await b.get('/workout-sessions')).body.items).toEqual([]);

    const state = toState(s);
    state.exercises[0]!.sets = state.exercises[0]!.sets.map(() => ({ reps: 12, weightKg: 10, warmup: false, completedAt: new Date().toISOString() }));
    const op = { operationId: randomUUID(), baseRevision: 0, state };
    expect((await a.send('put', `/workout-sessions/${s.id}`, op)).body.session.revision).toBe(1);
    expect((await a.send('put', `/workout-sessions/${s.id}`, op)).body.session.revision).toBe(1);

    const stale = await a.send('put', `/workout-sessions/${s.id}`, { ...op, operationId: randomUUID() });
    expect(stale.status).toBe(409);
    expect(stale.body.session.revision).toBe(1);

    const finish = { operationId: randomUUID(), baseRevision: 1, state: { ...state, status: 'completed', finishedAt: new Date().toISOString() } };
    expect((await a.send('put', `/workout-sessions/${s.id}`, finish)).body.session.status).toBe('completed');
    expect((await a.send('put', `/workout-sessions/${s.id}`, { ...finish, operationId: randomUUID(), baseRevision: 2 })).status).toBe(409);

    // a new plan must not rewrite completed history
    await a.send('put', '/profile', { ...profile, equipment: ['bodyweight'] });
    const kept: WorkoutSession = (await a.get(`/workout-sessions/${s.id}`)).body.session;
    expect(kept.exercises.map((e) => e.exerciseId)).toEqual(s.exercises.map((e) => e.exerciseId));

    const progress = (await a.get('/progress')).body.progress;
    expect(progress.totalCompleted).toBe(1);
    expect(progress.exercises[0].points[0]).toMatchObject({ topWeightKg: 10 });

    // next time, the suggestion is based on the logged sets
    await a.send('put', '/profile', profile);
    const next: WorkoutSession = (await a.send('post', '/workout-sessions', { dayIndex: 0 })).body.session;
    expect(next.exercises[0]!.suggestion).toMatchObject({ kind: 'increase', weightKg: 12.5 });
    expect(next.exercises[0]!.previous?.sets).toHaveLength(2);
  });
});

describe('nutrition, weight and check-ins', () => {
  const today = new Date().toISOString().slice(0, 10);
  const body = { sex: 'female', age: 28, heightCm: 165, weightKg: 62, activity: 'light', goal: 'maintenance', needsIndividualCare: false };

  it('stores targets, keeps food snapshots and isolates users', async () => {
    const a = await member('food-a@example.test');
    const b = await member('food-b@example.test');
    expect((await a.send('post', '/nutrition-targets', { ...body, age: 16 })).status).toBe(400);
    expect((await a.send('post', '/nutrition-targets', { ...body, needsIndividualCare: true })).body.target).toBeNull();
    expect((await a.send('post', '/nutrition-targets', body)).body.target.formulaVersion).toBe('msj-1');
    expect((await b.get('/nutrition-targets/current')).body.target).toBeNull();

    const log = { clientId: randomUUID(), date: today, meal: 'lunch', kind: 'food', refId: 'banana', grams: 200 };
    expect((await a.send('post', '/meal-logs', { ...log, nutrients: { kcal: 1 } })).status).toBe(400);
    const first = await a.send('post', '/meal-logs', log);
    expect(first.body.item.nutrients.kcal).toBe(178);
    expect((await a.send('post', '/meal-logs', log)).body.item.id).toBe(first.body.item.id);

    await FoodModel.updateOne({ id: 'banana' }, { 'per100g.kcal': 999 });
    const items = (await a.get(`/meal-logs?from=${today}&to=${today}`)).body.items;
    expect(items).toHaveLength(1);
    expect(items[0].nutrients.kcal).toBe(178);

    expect((await b.get(`/meal-logs?from=${today}&to=${today}`)).body.items).toEqual([]);
    expect((await b.send('delete', `/meal-logs/${items[0].id}`)).status).toBe(404);
    expect((await a.send('delete', `/meal-logs/${items[0].id}`)).status).toBe(204);

    await a.send('put', '/weight-logs', { date: today, weightKg: 62 });
    await a.send('put', '/weight-logs', { date: today, weightKg: 61.5 });
    expect((await a.get('/weight-logs')).body.items).toEqual([{ date: today, weightKg: 61.5 }]);
    expect((await b.get('/weight-logs')).body.items).toEqual([]);
    expect((await a.send('put', '/weight-logs', { date: '2999-01-01', weightKg: 60 })).status).toBe(400);

    const checkIn = { weekStart: today, adherence: 4, energy: 3, hunger: 2, recovery: 4, difficulty: 3, note: '' };
    expect((await a.send('put', '/check-ins', checkIn)).status).toBe(200);
    expect((await a.get('/check-ins')).body.items).toHaveLength(1);
    expect((await a.send('post', '/nutrition-targets/proposal/accept')).status).toBe(409);
  });
});
