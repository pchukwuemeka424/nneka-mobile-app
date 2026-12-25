import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import type { BabySex, DatingMethod, Pregnancy } from '@/types/database';

export async function fetchActivePregnancy(userId: string): Promise<Pregnancy | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from('pregnancies')
    .select('*')
    .eq('user_id', userId)
    .eq('is_active', true)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function fetchLatestDeliveredPregnancy(userId: string): Promise<Pregnancy | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from('pregnancies')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'delivered')
    .order('birth_date', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function createPregnancy(input: {
  userId: string;
  datingMethod: DatingMethod;
  lastMenstrualPeriod?: string | null;
  estimatedDueDate: string;
  notes?: string;
}): Promise<Pregnancy> {
  assertConfigured();

  await supabase
    .from('pregnancies')
    .update({ is_active: false, status: 'archived' })
    .eq('user_id', input.userId)
    .eq('is_active', true);

  const { data, error } = await supabase
    .from('pregnancies')
    .insert({
      user_id: input.userId,
      dating_method: input.datingMethod,
      last_menstrual_period: input.lastMenstrualPeriod ?? null,
      estimated_due_date: input.estimatedDueDate,
      is_active: true,
      status: 'active',
      notes: input.notes ?? null,
    })
    .select('*')
    .single();

  if (error) throw error;
  return data;
}

export async function updatePregnancy(
  pregnancyId: string,
  patch: Partial<{
    dating_method: DatingMethod;
    last_menstrual_period: string | null;
    estimated_due_date: string;
    notes: string | null;
  }>
): Promise<Pregnancy> {
  assertConfigured();
  const { data, error } = await supabase
    .from('pregnancies')
    .update(patch)
    .eq('id', pregnancyId)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function recordBirth(input: {
  pregnancyId: string;
  birthDate: string;
  birthWeightKg?: number | null;
  birthLengthCm?: number | null;
  babySex?: BabySex | null;
  birthHospitalId?: string | null;
  birthNotes?: string | null;
}): Promise<Pregnancy> {
  assertConfigured();
  const { data, error } = await supabase
    .from('pregnancies')
    .update({
      is_active: false,
      status: 'delivered',
      birth_date: input.birthDate,
      birth_weight_kg: input.birthWeightKg ?? null,
      birth_length_cm: input.birthLengthCm ?? null,
      baby_sex: input.babySex ?? null,
      birth_hospital_id: input.birthHospitalId ?? null,
      birth_notes: input.birthNotes ?? null,
    })
    .eq('id', input.pregnancyId)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

/** For mothers who join after birth: creates an already-delivered pregnancy record. */
export async function addDeliveredBaby(input: {
  userId: string;
  birthDate: string;
  birthWeightKg?: number | null;
  birthLengthCm?: number | null;
  babySex?: BabySex | null;
}): Promise<Pregnancy> {
  assertConfigured();
  const { data, error } = await supabase
    .from('pregnancies')
    .insert({
      user_id: input.userId,
      dating_method: 'edd',
      estimated_due_date: input.birthDate,
      is_active: false,
      status: 'delivered',
      birth_date: input.birthDate,
      birth_weight_kg: input.birthWeightKg ?? null,
      birth_length_cm: input.birthLengthCm ?? null,
      baby_sex: input.babySex ?? null,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

function assertConfigured() {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Supabase is not configured. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to .env'
    );
  }
}
