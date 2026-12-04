// Time is always derived from stored timestamps, so refreshes and background tabs stay correct.
export const secondsLeft = (endsAt: string | null, now = Date.now()) =>
  endsAt ? Math.max(0, Math.ceil((Date.parse(endsAt) - now) / 1000)) : 0;

export const elapsedSeconds = (
  s: { startedAt: string; pausedAt: string | null; pausedMs: number; finishedAt: string | null },
  now = Date.now(),
) => {
  const end = s.finishedAt ? Date.parse(s.finishedAt) : s.pausedAt ? Date.parse(s.pausedAt) : now;
  return Math.max(0, Math.floor((end - Date.parse(s.startedAt) - s.pausedMs) / 1000));
};

export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
