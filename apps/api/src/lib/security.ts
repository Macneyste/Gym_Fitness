import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { Request, RequestHandler } from 'express';
import type { User } from '@gymhage/contracts';
import { UserModel } from '../models/index.ts';
import { HttpError } from './http.ts';

declare module 'express-session' {
  interface SessionData {
    userId?: string;
    sessionVersion?: number;
    csrfToken?: string;
  }
}
declare global {
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

export function csrfToken(req: Request): string {
  return (req.session.csrfToken ??= randomBytes(32).toString('hex'));
}

export function csrfProtection(webOrigin: string): RequestHandler {
  return (req, _res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const origin = req.get('origin');
    if (origin && origin !== webOrigin) return next(new HttpError(403, 'bad_origin', 'Origin not allowed'));
    const sent = Buffer.from(req.get('x-csrf-token') ?? '');
    const expected = Buffer.from(req.session.csrfToken ?? '');
    if (!expected.length || sent.length !== expected.length || !timingSafeEqual(sent, expected)) {
      return next(new HttpError(403, 'csrf_failed', 'Missing or invalid CSRF token'));
    }
    next();
  };
}

/** The role and identity always come from the database, never from the request. */
export async function currentUser(req: Request): Promise<User | null> {
  if (!req.session.userId) return null;
  const user = await UserModel.findById(req.session.userId).lean();
  // A changed password bumps sessionVersion, which revokes older sessions.
  if (!user || user.sessionVersion !== req.session.sessionVersion) return null;
  return { id: String(user._id), email: user.email, name: user.name, role: user.role, language: user.language };
}

export const requireUser: RequestHandler = async (req, _res, next) => {
  const user = await currentUser(req);
  if (!user) throw new HttpError(401, 'unauthenticated', 'Sign in required');
  req.user = user;
  next();
};

export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (req.user?.role !== 'admin') throw new HttpError(403, 'forbidden', 'Not allowed');
  next();
};
