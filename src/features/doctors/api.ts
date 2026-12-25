import { cancelDoctorBooking } from '@/features/payments/api';
import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import type {
  Appointment,
  Provider,
  ProviderAvailability,
  ProviderBookingRow,
  VisitMode,
} from '@/types/database';

export const VISIT_MODE_LABELS: Record<VisitMode, string> = {
  in_person: 'In-person',
  video: 'Video / Phone',
};

export const WEEKDAY_LABELS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Statuses where payment is confirmed and chat is open. */
export const CHAT_OPEN_STATUSES = new Set(['scheduled', 'completed']);

export function doctorInitials(name: string) {
  const cleaned = name.replace(/^(Dr\.|Mr\.|Mrs\.|Ms\.)\s*/i, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || 'D';
}

function assertConfigured() {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase is not configured.');
  }
}

export async function listBookableDoctors(): Promise<Provider[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('providers')
    .select('*')
    .eq('is_verified', true)
    .eq('is_bookable', true)
    .order('full_name');
  if (error) throw error;
  return data ?? [];
}

export async function getDoctor(providerId: string): Promise<Provider | null> {
  assertConfigured();
  const { data, error } = await supabase
    .from('providers')
    .select('*')
    .eq('id', providerId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getMyProvider(userId: string): Promise<Provider | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from('providers')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateMyProvider(
  providerId: string,
  patch: Partial<
    Pick<
      Provider,
      'price_kobo' | 'bio' | 'visit_modes' | 'slot_minutes' | 'is_bookable' | 'clinic_name' | 'city'
    >
  >
): Promise<Provider> {
  assertConfigured();
  const { data, error } = await supabase
    .from('providers')
    .update(patch)
    .eq('id', providerId)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function listAvailability(providerId: string): Promise<ProviderAvailability[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('provider_availability')
    .select('*')
    .eq('provider_id', providerId)
    .order('weekday')
    .order('start_time');
  if (error) throw error;
  return data ?? [];
}

export async function addAvailability(input: {
  providerId: string;
  weekday: number;
  startTime: string;
  endTime: string;
}): Promise<ProviderAvailability> {
  assertConfigured();
  const { data, error } = await supabase
    .from('provider_availability')
    .insert({
      provider_id: input.providerId,
      weekday: input.weekday,
      start_time: input.startTime,
      end_time: input.endTime,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function removeAvailability(id: string): Promise<void> {
  assertConfigured();
  const { error } = await supabase.from('provider_availability').delete().eq('id', id);
  if (error) throw error;
}

/** Free slots between two calendar days (yyyy-MM-dd, inclusive, doctor's timezone). */
export async function getProviderSlots(
  providerId: string,
  fromDay: string,
  toDay: string
): Promise<{ starts_at: string; ends_at: string }[]> {
  assertConfigured();
  const { data, error } = await supabase.rpc('get_provider_slots', {
    p_provider_id: providerId,
    p_from: fromDay,
    p_to: toDay,
  });
  if (error) throw error;
  return data ?? [];
}

export async function requestDoctorBooking(input: {
  providerId: string;
  startsAt: string;
  visitMode: VisitMode;
  notes?: string;
}): Promise<Appointment> {
  assertConfigured();
  const { data, error } = await supabase.rpc('request_doctor_booking', {
    p_provider_id: input.providerId,
    p_starts_at: input.startsAt,
    p_visit_mode: input.visitMode,
    p_notes: input.notes?.trim() || null,
  });
  if (error) throw error;
  // Fire-and-forget push notification to the doctor; never fail the booking if push fails.
  void supabase.functions
    .invoke('notify-doctor-booking', { body: { appointmentId: data.id } })
    .catch((err) => {
      console.warn('notify-doctor-booking failed:', err);
    });
  return data;
}

export async function respondToBooking(
  appointmentId: string,
  accept: boolean,
  reason?: string
): Promise<Appointment> {
  assertConfigured();
  const { data, error } = await supabase.rpc('respond_to_booking', {
    p_appointment_id: appointmentId,
    p_accept: accept,
    p_reason: reason?.trim() || null,
  });
  if (error) throw error;
  // Fire-and-forget push notification to the mother; never fail the decision if push fails.
  void supabase.functions
    .invoke('notify-booking-decision', { body: { appointmentId: data.id } })
    .catch((err) => {
      console.warn('notify-booking-decision failed:', err);
    });
  return data;
}

export async function cancelBooking(appointmentId: string, reason?: string) {
  assertConfigured();
  const result = await cancelDoctorBooking(appointmentId, reason);
  if (result.appointment?.cancelled_by === 'provider') {
    // Fire-and-forget push notification to the mother; never fail the cancellation if push fails.
    void supabase.functions
      .invoke('notify-booking-decision', { body: { appointmentId } })
      .catch((err) => {
        console.warn('notify-booking-decision failed:', err);
      });
  }
  return result;
}

export async function markBookingOutcome(
  appointmentId: string,
  status: 'completed' | 'missed'
): Promise<Appointment> {
  assertConfigured();
  const { data, error } = await supabase.rpc('mark_booking_outcome', {
    p_appointment_id: appointmentId,
    p_status: status,
  });
  if (error) throw error;
  return data;
}

export async function listProviderBookings(): Promise<ProviderBookingRow[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase.rpc('list_provider_bookings');
  if (error) throw error;
  return data ?? [];
}
