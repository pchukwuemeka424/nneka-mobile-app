import { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuthStore } from '@/stores/authStore';

import { listSexualActivity } from './api';
import { loadCycleState } from './sync';

export const cycleKeys = {
  all: (userId: string) => ['cycle', userId] as const,
  snapshot: (userId: string) => ['cycle', userId, 'snapshot'] as const,
  intimacy: (userId: string) => ['cycle', userId, 'intimacy'] as const,
  scoped: (userId: string, scope: string, ...rest: unknown[]) =>
    ['cycle', userId, scope, ...rest] as const,
};

export function useCycleUserId(): string | undefined {
  return useAuthStore((s) => s.user?.id);
}

/** Main cycle snapshot. Refetches on screen focus so predictions stay current. */
export function useCycleSnapshot() {
  const userId = useCycleUserId();
  const query = useQuery({
    queryKey: cycleKeys.snapshot(userId ?? 'anon'),
    queryFn: () => loadCycleState(userId!),
    enabled: !!userId,
  });
  const { refetch } = query;
  useFocusEffect(
    useCallback(() => {
      if (userId) void refetch();
    }, [refetch, userId])
  );
  return query;
}

export function useInvalidateCycle() {
  const userId = useCycleUserId();
  const client = useQueryClient();
  return useCallback(
    () => client.invalidateQueries({ queryKey: cycleKeys.all(userId ?? 'anon') }),
    [client, userId]
  );
}

/** Wraps a cycle write so every successful change recomputes predictions. */
export function useCycleMutation<TInput, TResult>(fn: (input: TInput) => Promise<TResult>) {
  const invalidate = useInvalidateCycle();
  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await invalidate();
    },
  });
}

export function useSexualActivity(enabled: boolean) {
  const userId = useCycleUserId();
  return useQuery({
    queryKey: cycleKeys.intimacy(userId ?? 'anon'),
    queryFn: () => listSexualActivity(200),
    enabled: !!userId && enabled,
    staleTime: 0,
    gcTime: 0,
  });
}
