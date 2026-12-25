import * as Location from 'expo-location';

import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import type {
  Database,
  EmergencyContact,
  EmergencyProfile,
  SosStatus,
} from '@/types/database';

export async function listEmergencyContacts(userId: string): Promise<EmergencyContact[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('emergency_contacts')
    .select('*')
    .eq('user_id', userId)
    .order('is_primary', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function upsertEmergencyContact(input: {
  userId: string;
  name: string;
  phone: string;
  relationship?: string;
  isPrimary?: boolean;
}): Promise<EmergencyContact> {
  assertConfigured();
  const { data, error } = await supabase
    .from('emergency_contacts')
    .insert({
      user_id: input.userId,
      name: input.name,
      phone: input.phone,
      relationship: input.relationship ?? null,
      is_primary: input.isPrimary ?? false,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function updateEmergencyContact(input: {
  id: string;
  name: string;
  phone: string;
  relationship?: string | null;
}): Promise<EmergencyContact> {
  assertConfigured();
  const { data, error } = await supabase
    .from('emergency_contacts')
    .update({
      name: input.name,
      phone: input.phone,
      relationship: input.relationship ?? null,
    })
    .eq('id', input.id)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteEmergencyContact(id: string): Promise<void> {
  assertConfigured();
  const { error } = await supabase.from('emergency_contacts').delete().eq('id', id);
  if (error) throw error;
}

export async function getEmergencyProfile(userId: string): Promise<EmergencyProfile | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from('emergency_profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function upsertEmergencyProfile(input: {
  userId: string;
  bloodGroup?: string | null;
  allergies?: string | null;
  notes?: string | null;
  hospitalId?: string | null;
}): Promise<EmergencyProfile> {
  assertConfigured();
  // Omitted fields must stay untouched so a partial save never wipes the rest of the profile.
  const row: Database['public']['Tables']['emergency_profiles']['Insert'] = {
    user_id: input.userId,
  };
  if (input.bloodGroup !== undefined) row.blood_group = input.bloodGroup;
  if (input.allergies !== undefined) row.allergies = input.allergies;
  if (input.notes !== undefined) row.notes = input.notes;
  if (input.hospitalId !== undefined) row.hospital_id = input.hospitalId;
  const { data, error } = await supabase
    .from('emergency_profiles')
    .upsert(row)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function triggerSos(input: {
  userId: string;
  pregnancyId?: string | null;
}): Promise<{ id: string; status: SosStatus; deliveryLog: unknown }> {
  assertConfigured();

  let latitude: number | null = null;
  let longitude: number | null = null;

  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.granted) {
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      latitude = position.coords.latitude;
      longitude = position.coords.longitude;
    }
  } catch {
    // Location is optional; SOS still proceeds without it.
  }

  const { data, error } = await supabase
    .from('sos_events')
    .insert({
      user_id: input.userId,
      pregnancy_id: input.pregnancyId ?? null,
      latitude,
      longitude,
      status: 'pending',
      delivery_log: [],
    })
    .select('*')
    .single();

  if (error) throw error;

  try {
    const { data: fnData, error: fnError } = await supabase.functions.invoke('sos-alert', {
      body: { sosEventId: data.id },
    });
    if (fnError) {
      await supabase
        .from('sos_events')
        .update({
          status: 'failed',
          delivery_log: [{ channel: 'edge', ok: false, error: fnError.message }],
        })
        .eq('id', data.id);
      return { id: data.id, status: 'failed', deliveryLog: [{ error: fnError.message }] };
    }
    return {
      id: data.id,
      status: (fnData?.status as SosStatus) ?? 'sent',
      deliveryLog: fnData?.deliveryLog ?? [],
    };
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Delivery unavailable';
    await supabase
      .from('sos_events')
      .update({
        status: 'failed',
        delivery_log: [{ channel: 'edge', ok: false, error: message }],
      })
      .eq('id', data.id);
    return { id: data.id, status: 'failed', deliveryLog: [{ error: message }] };
  }
}

function assertConfigured() {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured.');
  }
}
