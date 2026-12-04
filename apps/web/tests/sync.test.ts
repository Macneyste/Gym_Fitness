import { describe, expect, it, vi } from 'vitest';
import type { SyncSessionInput, WorkoutSession } from '@gymhage/contracts';
import { RequestError } from '../src/lib/api.ts';
import { freshDraft, SessionSync } from '../src/lib/sync.ts';
import { clock, elapsedSeconds, secondsLeft } from '../src/lib/timer.ts';

const session: WorkoutSession = {
  id: 's1', planId: 'p', dayIndex: 0, dayName: { so: 'A', en: 'A' }, status: 'active', startedAt: '2026-01-01T10:00:00.000Z',
  finishedAt: null, pausedAt: null, pausedMs: 0, restEndsAt: null, feedback: '', revision: 0, exercises: [],
};
const edit = (feedback: string) => (s: WorkoutSession) => ({ ...s, feedback });
let n = 0;
const make = (send: (id: string, op: SyncSessionInput) => Promise<WorkoutSession>) =>
  new SessionSync(freshDraft(session), { send, persist: async () => {}, newId: () => `op-${++n}` });
const ack = (op: SyncSessionInput) => ({ ...session, ...op.state, exercises: [], revision: op.baseRevision + 1 });

describe('SessionSync', () => {
  it('keeps edits while offline and retries with the same operation id', async () => {
    vi.useFakeTimers();
    const sent: SyncSessionInput[] = [];
    let online = false;
    const sync = make(async (_id, op) => {
      sent.push(op);
      if (!online) throw new RequestError(0, 'network');
      return ack(op);
    });
    await sync.update(edit('one'));
    expect(sync.draft.status).toBe('pending');
    await sync.update(edit('two'));
    online = true;
    await sync.flush();
    expect(sent.filter((o) => o.state.feedback === 'one').map((o) => o.operationId)).toEqual(
      Array(sent.length - 1).fill(sent[0]!.operationId),
    );
    expect(sent.at(-1)).toMatchObject({ baseRevision: 1, state: { feedback: 'two' } });
    expect(sync.draft).toMatchObject({ status: 'synced', pending: null, dirty: false });
    vi.useRealTimers();
  });

  it('stops on a conflict until the user chooses a copy', async () => {
    const server = { ...session, revision: 5, feedback: 'server' };
    let reject = true;
    const sync = make(async (_id, op) => {
      if (reject) throw new RequestError(409, 'revision_conflict', { session: server });
      return ack(op);
    });
    await sync.update(edit('mine'));
    expect(sync.draft.status).toBe('conflict');
    await sync.update(edit('ignored'));
    expect(sync.draft.session.feedback).toBe('mine');
    reject = false;
    await sync.resolve('mine');
    expect(sync.draft.session).toMatchObject({ feedback: 'mine', revision: 6 });
  });
});

describe('timers', () => {
  it('derive from timestamps', () => {
    const now = Date.parse('2026-01-01T10:10:00.000Z');
    expect(secondsLeft('2026-01-01T10:10:30.000Z', now)).toBe(30);
    expect(secondsLeft('2026-01-01T10:00:00.000Z', now)).toBe(0);
    expect(elapsedSeconds({ ...session, pausedMs: 60_000 }, now)).toBe(540);
    expect(elapsedSeconds({ ...session, pausedAt: '2026-01-01T10:05:00.000Z' }, now)).toBe(300);
    expect(clock(95)).toBe('1:35');
  });
});
