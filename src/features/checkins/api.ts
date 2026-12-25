import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import type { CheckIn } from '@/types/database';

export async function listCheckIns(userId: string, limit = 30): Promise<CheckIn[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('check_ins')
    .select('*')
    .eq('user_id', userId)
    .order('logged_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}

export async function createCheckIn(input: {
  userId: string;
  pregnancyId: string;
  mood?: number;
  energy?: number;
  pain?: number;
  wellbeingNote?: string;
  symptoms?: string[];
  systolicBp?: number;
  diastolicBp?: number;
  weightKg?: number;
  shareWithProvider?: boolean;
}): Promise<CheckIn> {
  assertConfigured();
  const { data, error } = await supabase
    .from('check_ins')
    .insert({
      user_id: input.userId,
      pregnancy_id: input.pregnancyId,
      mood: input.mood ?? null,
      energy: input.energy ?? null,
      pain: input.pain ?? null,
      wellbeing_note: input.wellbeingNote ?? null,
      symptoms: input.symptoms ?? [],
      systolic_bp: input.systolicBp ?? null,
      diastolic_bp: input.diastolicBp ?? null,
      weight_kg: input.weightKg ?? null,
      share_with_provider: input.shareWithProvider ?? false,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

function assertConfigured() {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured.');
  }
}
