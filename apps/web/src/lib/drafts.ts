// IndexedDB storage for workout drafts, partitioned by account.
import { openDB } from 'idb';
import type { WorkoutSession } from '@gymhage/contracts';
import { api, RequestError } from './api.ts';
import { freshDraft, SessionSync, type Draft } from './sync.ts';

const db = () => openDB('gymhage', 1, { upgrade: (d) => void d.createObjectStore('drafts') });
const key = (userId: string, id: string) => `${userId}:${id}`;
const range = (userId: string) => IDBKeyRange.bound(`${userId}:`, `${userId}:\uffff`);
const open = new Map<string, SessionSync>();

function create(userId: string, draft: Draft) {
  const k = key(userId, draft.session.id);
  const sync = new SessionSync(draft, {
    persist: async (d) => void (await (await db()).put('drafts', d, k)),
    send: async (id, op) => (await api<{ session: WorkoutSession }>('PUT', `/workout-sessions/${id}`, op)).session,
  });
  open.set(k, sync);
  return sync;
}

export async function loadSync(userId: string, id: string): Promise<SessionSync> {
  const k = key(userId, id);
  const local: Draft | undefined = await (await db()).get('drafts', k);
  const existing = open.get(k);
  const unsynced = existing ? existing.draft.status !== 'synced' : !!local && (local.dirty || !!local.pending);
  if (unsynced) {
    const sync = existing ?? create(userId, local!);
    void sync.flush();
    return sync;
  }
  try {
    const { session } = await api<{ session: WorkoutSession }>('GET', `/workout-sessions/${id}`);
    existing?.stop();
    const sync = create(userId, freshDraft(session));
    await (await db()).put('drafts', sync.draft, k);
    return sync;
  } catch (e) {
    const offline = e instanceof RequestError && (e.status === 0 || e.status >= 500);
    if (offline && (existing || local)) return existing ?? create(userId, local!);
    throw e;
  }
}

/** Called on app start and when the network returns. */
export async function syncAll(userId: string) {
  const d = await db();
  const drafts: Draft[] = await d.getAll('drafts', range(userId));
  await Promise.all(
    drafts
      .filter((x) => x.dirty || x.pending)
      .map((x) => (open.get(key(userId, x.session.id)) ?? create(userId, x)).flush()),
  );
}

export async function unsyncedCount(userId: string) {
  const drafts: Draft[] = await (await db()).getAll('drafts', range(userId));
  return drafts.filter((x) => x.dirty || x.pending).length;
}

/** On logout: remove this account's private data from the device. */
export async function clearDrafts(userId: string) {
  for (const [k, sync] of open) if (k.startsWith(`${userId}:`)) { sync.stop(); open.delete(k); }
  await (await db()).delete('drafts', range(userId));
}
