import { BABY_CLINIC_VISIT_SCHEDULE } from '@/content/babyClinicVisits';
import {
  dueDateForImmunization,
  NIGERIA_IMMUNIZATION_SCHEDULE,
} from '@/content/nigeriaImmunizations';
import {
  ageLabel,
  babyCareMonthFromBirth,
  babyCareWeekFromBirth,
  pickNextUpcoming,
  useWeeklyGuidance,
} from '@/lib/babyCare/age';
import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import type {
  BabyCareProgress,
  BabyClinicVisit,
  BabyFeedKind,
  BabyFeedLog,
  BabyFeedSide,
  BabyGrowthLog,
  BabyIllnessLog,
  BabyImmunization,
} from '@/types/database';

function assertConfigured() {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured.');
  }
}

export async function getBabyCareProgress(
  pregnancyId: string
): Promise<BabyCareProgress | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from('baby_care_progress')
    .select('*')
    .eq('pregnancy_id', pregnancyId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function listImmunizations(pregnancyId: string): Promise<BabyImmunization[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('baby_immunizations')
    .select('*')
    .eq('pregnancy_id', pregnancyId)
    .order('due_date', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function listClinicVisits(pregnancyId: string): Promise<BabyClinicVisit[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('baby_clinic_visits')
    .select('*')
    .eq('pregnancy_id', pregnancyId)
    .order('due_date', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function startBabyCare(input: {
  userId: string;
  pregnancyId: string;
  birthDate: string;
}): Promise<BabyCareProgress> {
  assertConfigured();
  const week = babyCareWeekFromBirth(input.birthDate);
  const month = babyCareMonthFromBirth(input.birthDate);

  const { data: progress, error: progressError } = await supabase
    .from('baby_care_progress')
    .upsert(
      {
        user_id: input.userId,
        pregnancy_id: input.pregnancyId,
        birth_date: input.birthDate,
        current_week: week,
        current_month: month,
      },
      { onConflict: 'pregnancy_id' }
    )
    .select('*')
    .single();
  if (progressError) throw progressError;

  const existingImms = await listImmunizations(input.pregnancyId);
  if (existingImms.length === 0) {
    const rows = NIGERIA_IMMUNIZATION_SCHEDULE.map((item) => ({
      user_id: input.userId,
      pregnancy_id: input.pregnancyId,
      code: item.code,
      label: item.label,
      due_date: dueDateForImmunization(input.birthDate, item.dueAgeDays),
      status: 'upcoming' as const,
      notes: item.notes,
    }));
    const { error } = await supabase.from('baby_immunizations').insert(rows);
    if (error) throw error;
  }

  const existingVisits = await listClinicVisits(input.pregnancyId);
  if (existingVisits.length === 0) {
    const rows = BABY_CLINIC_VISIT_SCHEDULE.map((item) => ({
      user_id: input.userId,
      pregnancy_id: input.pregnancyId,
      code: item.code,
      label: item.label,
      due_date: dueDateForImmunization(input.birthDate, item.dueAgeDays),
      purpose: item.purpose,
      status: 'upcoming' as const,
    }));
    const { error } = await supabase.from('baby_clinic_visits').insert(rows);
    if (error) throw error;
  }

  return progress;
}

export { pickNextUpcoming };

export async function getBabyCareSnapshot(pregnancyId: string): Promise<{
  progress: BabyCareProgress | null;
  ageLabel: string;
  useWeekly: boolean;
  week: number;
  month: number;
  nextImmunization: BabyImmunization | null;
  nextVisit: BabyClinicVisit | null;
  immunizations: BabyImmunization[];
  visits: BabyClinicVisit[];
} | null> {
  if (!isSupabaseConfigured) return null;
  const progress = await getBabyCareProgress(pregnancyId);
  if (!progress) return null;

  const [immunizations, visits] = await Promise.all([
    listImmunizations(pregnancyId),
    listClinicVisits(pregnancyId),
  ]);

  const week = babyCareWeekFromBirth(progress.birth_date);
  const month = babyCareMonthFromBirth(progress.birth_date);

  return {
    progress,
    ageLabel: ageLabel(progress.birth_date),
    useWeekly: useWeeklyGuidance(progress.birth_date),
    week,
    month,
    nextImmunization: pickNextUpcoming(immunizations),
    nextVisit: pickNextUpcoming(visits),
    immunizations,
    visits,
  };
}

export async function markImmunizationDone(id: string): Promise<BabyImmunization> {
  assertConfigured();
  const { data, error } = await supabase
    .from('baby_immunizations')
    .update({ status: 'done', completed_at: new Date().toISOString() })
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function markImmunizationSkipped(id: string): Promise<BabyImmunization> {
  assertConfigured();
  const { data, error } = await supabase
    .from('baby_immunizations')
    .update({ status: 'skipped', completed_at: null })
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function markVisitDone(id: string): Promise<BabyClinicVisit> {
  assertConfigured();
  const { data, error } = await supabase
    .from('baby_clinic_visits')
    .update({ status: 'done', completed_at: new Date().toISOString() })
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function setMilestoneAchieved(input: {
  progressId: string;
  key: string;
  achieved: boolean;
  achievedKeys: string[];
}): Promise<BabyCareProgress> {
  assertConfigured();
  const next = input.achieved
    ? Array.from(new Set([...input.achievedKeys, input.key]))
    : input.achievedKeys.filter((k) => k !== input.key);
  const { data, error } = await supabase
    .from('baby_care_progress')
    .update({ achieved_milestone_keys: next })
    .eq('id', input.progressId)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function listGrowthLogs(pregnancyId: string): Promise<BabyGrowthLog[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('baby_growth_logs')
    .select('*')
    .eq('pregnancy_id', pregnancyId)
    .order('measured_on', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function addGrowthLog(input: {
  userId: string;
  pregnancyId: string;
  measuredOn: string;
  weightKg: number | null;
  lengthCm: number | null;
  headCm: number | null;
  notes?: string | null;
}): Promise<BabyGrowthLog> {
  assertConfigured();
  const { data, error } = await supabase
    .from('baby_growth_logs')
    .insert({
      user_id: input.userId,
      pregnancy_id: input.pregnancyId,
      measured_on: input.measuredOn,
      weight_kg: input.weightKg,
      length_cm: input.lengthCm,
      head_cm: input.headCm,
      notes: input.notes ?? null,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteGrowthLog(id: string): Promise<void> {
  assertConfigured();
  const { error } = await supabase.from('baby_growth_logs').delete().eq('id', id);
  if (error) throw error;
}

export async function listFeedLogs(pregnancyId: string, limit = 50): Promise<BabyFeedLog[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('baby_feed_logs')
    .select('*')
    .eq('pregnancy_id', pregnancyId)
    .order('fed_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}

export async function addFeedLog(input: {
  userId: string;
  pregnancyId: string;
  kind: BabyFeedKind;
  side?: BabyFeedSide | null;
  durationMin?: number | null;
  amountMl?: number | null;
  notes?: string | null;
}): Promise<BabyFeedLog> {
  assertConfigured();
  const { data, error } = await supabase
    .from('baby_feed_logs')
    .insert({
      user_id: input.userId,
      pregnancy_id: input.pregnancyId,
      kind: input.kind,
      side: input.side ?? null,
      duration_min: input.durationMin ?? null,
      amount_ml: input.amountMl ?? null,
      notes: input.notes ?? null,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteFeedLog(id: string): Promise<void> {
  assertConfigured();
  const { error } = await supabase.from('baby_feed_logs').delete().eq('id', id);
  if (error) throw error;
}

export async function listIllnessLogs(pregnancyId: string, limit = 20): Promise<BabyIllnessLog[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('baby_illness_logs')
    .select('*')
    .eq('pregnancy_id', pregnancyId)
    .order('logged_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}

export async function addIllnessLog(input: {
  userId: string;
  pregnancyId: string;
  temperatureC: number | null;
  symptoms: string[];
  notes?: string | null;
}): Promise<BabyIllnessLog> {
  assertConfigured();
  const { data, error } = await supabase
    .from('baby_illness_logs')
    .insert({
      user_id: input.userId,
      pregnancy_id: input.pregnancyId,
      temperature_c: input.temperatureC,
      symptoms: input.symptoms,
      notes: input.notes ?? null,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteIllnessLog(id: string): Promise<void> {
  assertConfigured();
  const { error } = await supabase.from('baby_illness_logs').delete().eq('id', id);
  if (error) throw error;
}

export async function markGuidanceComplete(input: {
  progressId: string;
  key: string;
  completedKeys: string[];
}): Promise<BabyCareProgress> {
  assertConfigured();
  const next = Array.from(new Set([...input.completedKeys, input.key]));
  const { data, error } = await supabase
    .from('baby_care_progress')
    .update({ completed_guidance_keys: next })
    .eq('id', input.progressId)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}
