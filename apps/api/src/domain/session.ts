// Rules for applying a client's workout state to the server copy.
import type { SessionState } from '@gymhage/contracts';
import { HttpError } from '../lib/http.ts';

type Stored = { status: string; revision: number; recentOps: string[] };
type Slot = { key: string; exerciseId: string; plannedExerciseId: string; planned: { alternatives: string[] } };

/** Conflict policy: replayed operations are ignored; stale revisions are rejected, never merged silently. */
export function syncDecision(stored: Stored, operationId: string, baseRevision: number): 'apply' | 'duplicate' | 'conflict' {
  if (stored.recentOps.includes(operationId)) return 'duplicate';
  if (stored.status === 'completed' || stored.status === 'abandoned') return 'conflict';
  return stored.revision === baseRevision ? 'apply' : 'conflict';
}

/** Planned targets stay server-owned; the client may only change its logs. */
export function mergeExercises(stored: Slot[], incoming: SessionState['exercises']) {
  const byKey = new Map(incoming.map((e) => [e.key, e]));
  if (incoming.length !== stored.length || byKey.size !== stored.length) {
    throw new HttpError(400, 'validation_failed', 'Exercise list does not match the session');
  }
  return stored.map((slot) => {
    const log = byKey.get(slot.key);
    if (!log || ![slot.plannedExerciseId, ...slot.planned.alternatives].includes(log.exerciseId)) {
      throw new HttpError(400, 'validation_failed', 'Exercise or substitute not allowed for this session');
    }
    return { ...slot, ...log };
  });
}
