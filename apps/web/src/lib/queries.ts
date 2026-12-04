import { useQuery } from '@tanstack/react-query';
import type {
  Allergen, CheckIn, Exercise, Food, MealLog, NutritionTarget, Plan, ProfileInput, Progress, Proposal, Recipe, SessionSummary, WeightTrend,
} from '@gymhage/contracts';
import { api, type SessionInfo } from './api.ts';

export const useSession = () => useQuery({ queryKey: ['session'], queryFn: () => api<SessionInfo>('GET', '/auth/session'), staleTime: 60_000 });
export const useExercises = () => useQuery({ queryKey: ['exercises'], queryFn: async () => (await api<{ items: Exercise[] }>('GET', '/exercises')).items, staleTime: 5 * 60_000 });

// Private keys include the user id so one account never sees another's cache.
export const useProfile = (uid: string) => useQuery({ queryKey: ['private', uid, 'profile'], queryFn: async () => (await api<{ profile: ProfileInput | null }>('GET', '/profile')).profile });
export const useCurrentPlan = (uid: string) => useQuery({ queryKey: ['private', uid, 'plan'], queryFn: () => api<{ plan: Plan | null; nextDayIndex: number; openSessionId: string | null }>('GET', '/plans/current') });
export const useHistory = (uid: string) => useQuery({ queryKey: ['private', uid, 'history'], queryFn: async () => (await api<{ items: SessionSummary[] }>('GET', '/workout-sessions')).items });
export const useProgress = (uid: string) => useQuery({ queryKey: ['private', uid, 'progress'], queryFn: async () => (await api<{ progress: Progress }>('GET', '/progress')).progress });

export const useFoods = () => useQuery({ queryKey: ['foods'], queryFn: async () => (await api<{ items: Food[] }>('GET', '/foods')).items, staleTime: 5 * 60_000 });
export const useRecipes = () => useQuery({ queryKey: ['recipes'], queryFn: async () => (await api<{ items: Recipe[] }>('GET', '/recipes')).items, staleTime: 5 * 60_000 });
export const useTarget = (uid: string) => useQuery({ queryKey: ['private', uid, 'target'], queryFn: () => api<{ target: NutritionTarget | null; proposal: Proposal }>('GET', '/nutrition-targets/current') });
export const useAllergies = (uid: string) => useQuery({ queryKey: ['private', uid, 'allergies'], queryFn: async () => (await api<{ allergies: Allergen[] }>('GET', '/allergies')).allergies });
export const useMealLogs = (uid: string, from: string, to: string) => useQuery({ queryKey: ['private', uid, 'meals', from, to], queryFn: async () => (await api<{ items: MealLog[] }>('GET', `/meal-logs?from=${from}&to=${to}`)).items });
export const useWeights = (uid: string) => useQuery({ queryKey: ['private', uid, 'weights'], queryFn: () => api<{ items: { date: string; weightKg: number }[]; trend: WeightTrend }>('GET', '/weight-logs') });
export const useCheckIns = (uid: string) => useQuery({ queryKey: ['private', uid, 'checkins'], queryFn: async () => (await api<{ items: CheckIn[] }>('GET', '/check-ins')).items });
