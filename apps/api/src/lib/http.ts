import type { z } from 'zod';

export class HttpError extends Error {
  status: number;
  code: string;
  extra?: object;
  constructor(status: number, code: string, message: string, extra?: object) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export function parse<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  const r = schema.safeParse(value ?? {});
  if (r.success) return r.data;
  const fields = Object.fromEntries(r.error.issues.map((i) => [i.path.join('.') || '_', i.message]));
  throw new HttpError(400, 'validation_failed', 'Request validation failed', { fields });
}

export const notFound = () => new HttpError(404, 'not_found', 'Not found');
export const isDuplicateKey = (e: unknown) => (e as { code?: number } | null)?.code === 11000;
