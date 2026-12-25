import AsyncStorage from '@react-native-async-storage/async-storage';

import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import type { KickSession } from '@/types/database';

const ACTIVE_KEY = 'nneka.kick_session.active.v1';

export type ActiveKickSession = {
  pregnancyId: string;
  startedAt: string;
  kickTimes: string[];
};

export async function listKickSessions(userId: string, limit = 20): Promise<KickSession[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('kick_sessions')
    .select('*')
    .eq('user_id', userId)
    .order('started_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}

export async function saveKickSession(input: {
  userId: string;
  pregnancyId: string;
  startedAt: string;
  endedAt: string;
  kickCount: number;
}): Promise<KickSession> {
  if (!isSupabaseConfigured) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase
    .from('kick_sessions')
    .insert({
      user_id: input.userId,
      pregnancy_id: input.pregnancyId,
      started_at: input.startedAt,
      ended_at: input.endedAt,
      kick_count: input.kickCount,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteKickSession(id: string): Promise<void> {
  if (!isSupabaseConfigured) throw new Error('Supabase is not configured.');
  const { error } = await supabase.from('kick_sessions').delete().eq('id', id);
  if (error) throw error;
}

export async function loadActiveKickSession(): Promise<ActiveKickSession | null> {
  const raw = await AsyncStorage.getItem(ACTIVE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ActiveKickSession;
  } catch {
    await AsyncStorage.removeItem(ACTIVE_KEY);
    return null;
  }
}

export async function storeActiveKickSession(session: ActiveKickSession | null): Promise<void> {
  if (session) {
    await AsyncStorage.setItem(ACTIVE_KEY, JSON.stringify(session));
  } else {
    await AsyncStorage.removeItem(ACTIVE_KEY);
  }
}
