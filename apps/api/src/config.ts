import { existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';

if (existsSync('.env')) process.loadEnvFile('.env');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().startsWith('mongodb').default('mongodb://127.0.0.1:27017/gymhage'),
  SESSION_SECRET: z.string().optional(),
  WEB_ORIGIN: z.url().default('http://localhost:5173'),
  EMAIL_PROVIDER: z.literal('dev').default('dev'),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
});

export function loadConfig(env: NodeJS.ProcessEnv = process.env) {
  // Empty strings (as in a copied .env.example) count as unset.
  const c = schema.parse(Object.fromEntries(Object.entries(env).filter(([, v]) => v !== '')));
  const production = c.NODE_ENV === 'production';
  if (production && (c.SESSION_SECRET?.length ?? 0) < 32) {
    throw new Error('SESSION_SECRET of at least 32 characters is required in production');
  }
  return {
    production,
    port: c.API_PORT,
    mongoUri: c.MONGODB_URI,
    // Development without a secret gets a random one: sessions reset on restart.
    sessionSecret: c.SESSION_SECRET ?? randomBytes(32).toString('hex'),
    webOrigin: new URL(c.WEB_ORIGIN).origin,
    trustProxy: c.TRUST_PROXY,
    authRateLimit: 20,
  };
}
export type Config = ReturnType<typeof loadConfig>;
