// Offline-tolerant saving of one workout. Framework-independent so it can be tested.
import type { SessionState, SyncSessionInput, WorkoutSession } from '@gymhage/contracts';
import { RequestError } from './api.ts';

export type SyncStatus = 'synced' | 'pending' | 'saving' | 'conflict' | 'failed' | 'signedOut';
export type Draft = {
  session: WorkoutSession;
  /** an operation that was sent (or is about to be) and not yet acknowledged */
  pending: SyncSessionInput | null;
  /** local edits not yet included in `pending` */
  dirty: boolean;
  status: SyncStatus;
  serverCopy: WorkoutSession | null;
};
export type SyncDeps = {
  persist: (draft: Draft) => Promise<void>;
  send: (id: string, op: SyncSessionInput) => Promise<WorkoutSession>;
  newId?: () => string;
};

export const toState = (s: WorkoutSession): SessionState => ({
  status: s.status, restEndsAt: s.restEndsAt, pausedAt: s.pausedAt, pausedMs: s.pausedMs,
  finishedAt: s.finishedAt, feedback: s.feedback,
  exercises: s.exercises.map(({ key, exerciseId, skipped, pain, effort, note, sets }) => ({ key, exerciseId, skipped, pain, effort, note, sets })),
});

export const freshDraft = (session: WorkoutSession): Draft => ({ session, pending: null, dirty: false, status: 'synced', serverCopy: null });

export class SessionSync {
  private listeners = new Set<() => void>();
  private running: Promise<void> | null = null;
  private retry: ReturnType<typeof setTimeout> | undefined;
  private attempts = 0;
  private stopped = false;
  draft: Draft;
  private deps: SyncDeps;

  constructor(draft: Draft, deps: SyncDeps) {
    // A reload may have interrupted a request; it is safe to send it again.
    this.draft = draft.status === 'saving' ? { ...draft, status: 'pending' } : draft;
    this.deps = deps;
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  snapshot = () => this.draft;

  private async set(patch: Partial<Draft>) {
    if (this.stopped) return;
    this.draft = { ...this.draft, ...patch };
    this.listeners.forEach((fn) => fn());
    await this.deps.persist(this.draft);
  }

  update(change: (s: WorkoutSession) => WorkoutSession) {
    const { status, session } = this.draft;
    if (status === 'conflict' || session.status === 'completed' || session.status === 'abandoned') return Promise.resolve();
    const saved = this.set({ session: change(session), dirty: true, status: status === 'saving' ? 'saving' : 'pending' });
    return saved.then(() => this.flush());
  }

  flush(): Promise<void> {
    return (this.running ??= this.drain().finally(() => (this.running = null)));
  }

  private async drain() {
    clearTimeout(this.retry);
    while (!this.stopped && this.draft.status !== 'conflict' && (this.draft.pending || this.draft.dirty)) {
      let op = this.draft.pending;
      if (!op) {
        op = {
          operationId: (this.deps.newId ?? (() => crypto.randomUUID()))(),
          baseRevision: this.draft.session.revision,
          state: toState(this.draft.session),
        };
        await this.set({ pending: op, dirty: false });
      }
      await this.set({ status: 'saving' });
      try {
        const server = await this.deps.send(this.draft.session.id, op);
        this.attempts = 0;
        // Keep newer local edits; only adopt the acknowledged revision.
        const session = this.draft.dirty ? { ...this.draft.session, revision: server.revision } : server;
        await this.set({ session, pending: null, status: this.draft.dirty ? 'pending' : 'synced' });
      } catch (e) {
        const status = e instanceof RequestError ? e.status : 0;
        if (status === 409) {
          const serverCopy = (e as RequestError).body as { session?: WorkoutSession };
          await this.set({ status: 'conflict', serverCopy: serverCopy.session ?? null });
        } else if (status === 401) {
          await this.set({ status: 'signedOut' });
        } else if (status >= 400 && status < 500 && status !== 429 && status !== 403) {
          await this.set({ status: 'failed' });
        } else {
          // Offline or server trouble: same operation id, exponential backoff.
          await this.set({ status: 'pending' });
          this.retry = setTimeout(() => void this.flush(), Math.min(60_000, 2000 * 2 ** this.attempts++));
        }
        return;
      }
    }
  }

  /** The user chooses which copy wins; nothing is overwritten silently. */
  async resolve(keep: 'mine' | 'server') {
    const server = this.draft.serverCopy;
    if (!server) return;
    const finished = server.status === 'completed' || server.status === 'abandoned';
    if (keep === 'server' || finished) {
      await this.set(freshDraft(server));
    } else {
      await this.set({ session: { ...this.draft.session, revision: server.revision }, pending: null, dirty: true, status: 'pending', serverCopy: null });
      await this.flush();
    }
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.retry);
  }
}
