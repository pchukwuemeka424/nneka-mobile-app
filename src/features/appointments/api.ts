import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import type { Appointment, AppointmentStatus } from '@/types/database';

export async function listAppointments(userId: string): Promise<Appointment[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('appointments')
    .select('*')
    .eq('user_id', userId)
    .order('scheduled_at', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function createAppointment(input: {
  userId: string;
  pregnancyId: string;
  title: string;
  scheduledAt: string;
  location?: string;
  notes?: string;
  reminderHoursBefore?: number[];
}): Promise<Appointment> {
  assertConfigured();
  const { data, error } = await supabase
    .from('appointments')
    .insert({
      user_id: input.userId,
      pregnancy_id: input.pregnancyId,
      title: input.title,
      scheduled_at: input.scheduledAt,
      location: input.location ?? null,
      notes: input.notes ?? null,
      reminder_hours_before: input.reminderHoursBefore ?? [24, 3],
    })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function updateAppointmentStatus(
  id: string,
  status: AppointmentStatus
): Promise<void> {
  assertConfigured();
  const { error } = await supabase
    .from('appointments')
    .update({ status })
    .eq('id', id);
  if (error) throw error;
}

function assertConfigured() {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured.');
  }
}
