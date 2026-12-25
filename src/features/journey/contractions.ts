import AsyncStorage from '@react-native-async-storage/async-storage';

import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import type { Contraction } from '@/types/database';

const ACTIVE_KEY = 'nneka.contraction.active.v1';

export async function listContractions(
  userId: string,
  sinceHours = 24
): Promise<Contraction[]> {
  if (!isSupabaseConfigured) return [];
  const since = new Date(Date.now() - sinceHours * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from('contractions')
    .select('*')
    .eq('user_id', userId)
    .gte('started_at', since)
    .order('started_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return data ?? [];
}

export async function saveContraction(input: {
  userId: string;
  pregnancyId: string;
  startedAt: string;
  endedAt: string;
}): Promise<Contraction> {
  if (!isSupabaseConfigured) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase
    .from('contractions')
    .insert({
      user_id: input.userId,
      pregnancy_id: input.pregnancyId,
      started_at: input.startedAt,
      ended_at: input.endedAt,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteContraction(id: string): Promise<void> {
  if (!isSupabaseConfigured) throw new Error('Supabase is not configured.');
  const { error } = await supabase.from('contractions').delete().eq('id', id);
  if (error) throw error;
}

/** ISO start time of a contraction currently being timed, if any. */
export async function loadActiveContractionStart(): Promise<string | null> {
  return AsyncStorage.getItem(ACTIVE_KEY);
}

export async function storeActiveContractionStart(startedAt: string | null): Promise<void> {
  if (startedAt) {
    await AsyncStorage.setItem(ACTIVE_KEY, startedAt);
  } else {
    await AsyncStorage.removeItem(ACTIVE_KEY);
  }
}
