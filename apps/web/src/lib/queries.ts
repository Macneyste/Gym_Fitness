import { useQuery } from '@tanstack/react-query';
import type { Exercise, Plan, ProfileInput, Progress, SessionSummary } from '@gymhage/contracts';
import { api, type SessionInfo } from './api.ts';

export const useSession = () => useQuery({ queryKey: ['session'], queryFn: () => api<SessionInfo>('GET', '/auth/session'), staleTime: 60_000 });
export const useExercises = () => useQuery({ queryKey: ['exercises'], queryFn: async () => (await api<{ items: Exercise[] }>('GET', '/exercises')).items, staleTime: 5 * 60_000 });

// Private keys include the user id so one account never sees another's cache.
export const useProfile = (uid: string) => useQuery({ queryKey: ['private', uid, 'profile'], queryFn: async () => (await api<{ profile: ProfileInput | null }>('GET', '/profile')).profile });
export const useCurrentPlan = (uid: string) => useQuery({ queryKey: ['private', uid, 'plan'], queryFn: () => api<{ plan: Plan | null; nextDayIndex: number; openSessionId: string | null }>('GET', '/plans/current') });
export const useHistory = (uid: string) => useQuery({ queryKey: ['private', uid, 'history'], queryFn: async () => (await api<{ items: SessionSummary[] }>('GET', '/workout-sessions')).items });
export const useProgress = (uid: string) => useQuery({ queryKey: ['private', uid, 'progress'], queryFn: async () => (await api<{ progress: Progress }>('GET', '/progress')).progress });
