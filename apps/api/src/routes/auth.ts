import { createHash, randomBytes } from 'node:crypto';
import { Router, type Request } from 'express';
import { rateLimit } from 'express-rate-limit';
import argon2 from 'argon2';
import { z } from 'zod';
import { forgotSchema, loginSchema, registerSchema, resetSchema } from '@gymhage/contracts';
import type { Config } from '../config.ts';
import { HttpError, isDuplicateKey, parse } from '../lib/http.ts';
import type { Mailer } from '../lib/mail.ts';
import { csrfToken, currentUser, requireUser } from '../lib/security.ts';
import { ResetTokenModel, UserModel } from '../models/index.ts';

const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');
const passwordChange = z.strictObject({ currentPassword: z.string().max(128), newPassword: z.string().min(10).max(128) });

/** Regenerate the session id on sign-in to prevent session fixation. */
async function signIn(req: Request, user: { _id: unknown; sessionVersion: number }) {
  await new Promise<void>((ok, fail) => req.session.regenerate((e) => (e ? fail(e) : ok())));
  req.session.userId = String(user._id);
  req.session.sessionVersion = user.sessionVersion;
}

export function authRoutes(config: Config, mailer: Mailer) {
  const router = Router();
  const limit = rateLimit({
    windowMs: 15 * 60_000,
    limit: config.authRateLimit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: { code: 'rate_limited', message: 'Too many attempts. Try again later.' } },
  });
  // Verified against unknown emails so response timing does not reveal accounts.
  const dummyHash = argon2.hash(randomBytes(16).toString('hex'));
  const respond = async (req: Request) => ({ user: await currentUser(req), csrfToken: csrfToken(req) });

  router.get('/session', async (req, res) => {
    res.json(await respond(req));
  });

  router.post('/register', limit, async (req, res) => {
    const { password, ...data } = parse(registerSchema, req.body);
    let user;
    try {
      user = await UserModel.create({ ...data, passwordHash: await argon2.hash(password) });
    } catch (e) {
      if (isDuplicateKey(e)) throw new HttpError(409, 'registration_failed', 'Could not register with these details');
      throw e;
    }
    await signIn(req, user);
    res.status(201).json(await respond(req));
  });

  router.post('/login', limit, async (req, res) => {
    const { email, password } = parse(loginSchema, req.body);
    const user = await UserModel.findOne({ email }).lean();
    const ok = await argon2.verify(user?.passwordHash ?? (await dummyHash), password);
    if (!user || !ok) throw new HttpError(401, 'invalid_credentials', 'Email or password is incorrect');
    await signIn(req, user);
    res.json(await respond(req));
  });

  router.post('/logout', async (req, res) => {
    await new Promise<void>((ok, fail) => req.session.destroy((e) => (e ? fail(e) : ok())));
    res.clearCookie('gh.sid').status(204).end();
  });

  router.post('/forgot-password', limit, async (req, res) => {
    const { email } = parse(forgotSchema, req.body);
    const user = await UserModel.findOne({ email }, { _id: 1 }).lean();
    if (user) {
      const token = randomBytes(32).toString('hex');
      await ResetTokenModel.deleteMany({ userId: user._id });
      await ResetTokenModel.create({ userId: user._id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 30 * 60_000) });
      // The token goes in the URL fragment so it never reaches server logs.
      await mailer.send(email, 'GymHage password reset', `${config.webOrigin}/reset-password#${token}`);
    }
    // Identical response whether or not the account exists.
    res.status(202).json({ ok: true });
  });

  router.post('/reset-password', limit, async (req, res) => {
    const { token, password } = parse(resetSchema, req.body);
    const record = await ResetTokenModel.findOneAndDelete({ tokenHash: sha256(token), expiresAt: { $gt: new Date() } });
    if (!record) throw new HttpError(400, 'invalid_token', 'This reset link is invalid or expired');
    await UserModel.updateOne({ _id: record.userId }, { passwordHash: await argon2.hash(password), $inc: { sessionVersion: 1 } });
    res.json({ ok: true });
  });

  router.post('/change-password', limit, requireUser, async (req, res) => {
    const { currentPassword, newPassword } = parse(passwordChange, req.body);
    const user = await UserModel.findById(req.user!.id);
    if (!user || !(await argon2.verify(user.passwordHash, currentPassword))) {
      throw new HttpError(400, 'invalid_credentials', 'Current password is incorrect');
    }
    user.passwordHash = await argon2.hash(newPassword);
    user.sessionVersion += 1;
    await user.save();
    await signIn(req, user);
    res.json(await respond(req));
  });

  return router;
}
