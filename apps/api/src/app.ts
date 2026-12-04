import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import express, { type ErrorRequestHandler } from 'express';
import session, { type Store } from 'express-session';
import helmet from 'helmet';
import mongoose from 'mongoose';
import type { Config } from './config.ts';
import { HttpError, notFound } from './lib/http.ts';
import type { Mailer } from './lib/mail.ts';
import { csrfProtection } from './lib/security.ts';
import { adminRoutes } from './routes/admin.ts';
import { authRoutes } from './routes/auth.ts';
import { nutritionRoutes } from './routes/nutrition.ts';
import { trainingRoutes } from './routes/training.ts';

export function createApp({ config, store, mailer }: { config: Config; store: Store; mailer: Mailer }) {
  const app = express();
  if (config.trustProxy) app.set('trust proxy', config.trustProxy);
  app.use(helmet(config.production ? {} : { contentSecurityPolicy: false, hsts: false }));

  app.get('/api/health', (_req, res) => {
    const ok = mongoose.connection.readyState === 1;
    res.status(ok ? 200 : 503).json({ ok });
  });

  const api = express.Router();
  api.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  api.use(express.json({ limit: '100kb' }));
  api.use(
    session({
      name: 'gh.sid',
      secret: config.sessionSecret,
      store,
      resave: false,
      saveUninitialized: false,
      cookie: { httpOnly: true, sameSite: 'lax', secure: config.production, maxAge: 14 * 86_400_000 },
    }),
  );
  api.use(csrfProtection(config.webOrigin));
  api.use('/auth', authRoutes(config, mailer));
  api.use('/admin', adminRoutes());
  api.use(trainingRoutes());
  api.use(nutritionRoutes());
  api.use(() => {
    throw notFound();
  });
  app.use('/api/v1', api);

  // Production: serve the built web app from the same origin.
  const web = resolve(import.meta.dirname, '../../web/dist');
  if (config.production && existsSync(web)) {
    app.use(express.static(web, { index: false }));
    app.get('/{*path}', (req, res, next) => (req.path.startsWith('/api') ? next() : res.sendFile(resolve(web, 'index.html'))));
  }

  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof HttpError) {
      return void res.status(err.status).json({ error: { code: err.code, message: err.message }, ...err.extra });
    }
    // body-parser errors carry a 4xx status.
    const status = typeof err?.status === 'number' && err.status < 500 ? err.status : 500;
    if (status === 500) console.error('[error]', err?.name, err?.message);
    res.status(status).json({ error: { code: status === 500 ? 'internal_error' : 'bad_request', message: 'The request could not be processed' } });
  };
  app.use(onError);
  return app;
}
