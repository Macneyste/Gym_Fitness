import type { ApiError, User } from '@gymhage/contracts';

export class RequestError extends Error {
  status: number;
  code: string;
  body: unknown;
  constructor(status: number, code: string, body?: unknown) {
    super(code);
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

export type SessionInfo = { user: User | null; csrfToken: string };
// Held in memory only. The session itself lives in an HttpOnly cookie.
let csrf: string | null = null;

async function raw<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/v1${path}`, {
      method,
      credentials: 'same-origin',
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(csrf ? { 'x-csrf-token': csrf } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new RequestError(0, 'network');
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new RequestError(res.status, (data as ApiError | null)?.error?.code ?? 'server', data);
  if (data && typeof data === 'object' && 'csrfToken' in data) csrf = (data as SessionInfo).csrfToken;
  return data as T;
}

export async function api<T>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<T> {
  if (method !== 'GET' && !csrf) await raw('GET', '/auth/session');
  try {
    return await raw<T>(method, path, body);
  } catch (e) {
    if (!(e instanceof RequestError) || e.code !== 'csrf_failed') throw e;
    // The server session expired or rotated: fetch a fresh token and retry once.
    csrf = null;
    await raw('GET', '/auth/session');
    return raw<T>(method, path, body);
  }
}
export const forgetCsrf = () => { csrf = null; };
