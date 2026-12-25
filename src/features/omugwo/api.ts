import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import { omugwoDayFromBirth } from '@/content/omugwoDays';
import type { CaregiverInvite, OmugwoProgress, PostpartumMoodLog } from '@/types/database';

function assertConfigured() {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured.');
  }
}

export async function getOmugwoProgress(pregnancyId: string): Promise<OmugwoProgress | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from('omugwo_progress')
    .select('*')
    .eq('pregnancy_id', pregnancyId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function startOmugwo(input: {
  userId: string;
  pregnancyId: string;
  birthDate: string;
}): Promise<OmugwoProgress> {
  assertConfigured();
  const currentDay = omugwoDayFromBirth(input.birthDate);
  const { data, error } = await supabase
    .from('omugwo_progress')
    .upsert(
      {
        user_id: input.userId,
        pregnancy_id: input.pregnancyId,
        start_date: input.birthDate,
        current_day: currentDay,
      },
      { onConflict: 'pregnancy_id' }
    )
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function markOmugwoDayComplete(input: {
  progressId: string;
  day: number;
  completedDays: number[];
}): Promise<OmugwoProgress> {
  assertConfigured();
  const next = Array.from(new Set([...input.completedDays, input.day])).sort((a, b) => a - b);
  const { data, error } = await supabase
    .from('omugwo_progress')
    .update({
      completed_days: next,
      current_day: Math.max(input.day, ...next),
    })
    .eq('id', input.progressId)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

function inviteCode(): string {
  const chunk = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `OMG-${chunk}`;
}

export async function createCaregiverInvite(input: {
  motherUserId: string;
  pregnancyId: string;
  caregiverName: string;
  caregiverPhone?: string;
  relationship?: string;
}): Promise<CaregiverInvite> {
  assertConfigured();
  const { data, error } = await supabase
    .from('caregiver_invites')
    .insert({
      mother_user_id: input.motherUserId,
      pregnancy_id: input.pregnancyId,
      invite_code: inviteCode(),
      caregiver_name: input.caregiverName,
      caregiver_phone: input.caregiverPhone ?? null,
      relationship: input.relationship ?? null,
      status: 'active',
    })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function listCaregiverInvites(motherUserId: string): Promise<CaregiverInvite[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('caregiver_invites')
    .select('*')
    .eq('mother_user_id', motherUserId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function revokeCaregiverInvite(id: string): Promise<void> {
  assertConfigured();
  const { error } = await supabase
    .from('caregiver_invites')
    .update({ status: 'revoked' })
    .eq('id', id);
  if (error) throw error;
}

export async function fetchCaregiverInviteByCode(code: string): Promise<CaregiverInvite | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from('caregiver_invites')
    .select('*')
    .eq('invite_code', code.trim().toUpperCase())
    .in('status', ['pending', 'active'])
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function logPostpartumMood(input: {
  userId: string;
  pregnancyId: string;
  omugwoDay?: number;
  mood: number;
  anxiety?: number;
  sleepOk?: boolean;
  bondingOk?: boolean;
  notes?: string;
}): Promise<PostpartumMoodLog> {
  assertConfigured();
  const needsSupport = input.mood <= 2 || (input.anxiety != null && input.anxiety >= 4);
  const { data, error } = await supabase
    .from('postpartum_mood_logs')
    .insert({
      user_id: input.userId,
      pregnancy_id: input.pregnancyId,
      omugwo_day: input.omugwoDay ?? null,
      mood: input.mood,
      anxiety: input.anxiety ?? null,
      sleep_ok: input.sleepOk ?? null,
      bonding_ok: input.bondingOk ?? null,
      notes: input.notes ?? null,
      needs_support: needsSupport,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function listPostpartumMoodLogs(
  userId: string,
  limit = 10
): Promise<PostpartumMoodLog[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('postpartum_mood_logs')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}
