import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import type { Appointment, AppointmentStatus, Database, PaymentStatus } from '@/types/database';

export type PaymentResult = { status: AppointmentStatus; paymentStatus: PaymentStatus };
export type BookingRefund = Database['public']['Tables']['booking_refunds']['Row'];

export type BankTransferDetails = {
  account_number: string;
  bank_name: string;
  amount: number;
  expires_at: string | null;
  note: string | null;
};

export type BankTransferInitResult = {
  alreadyPaid?: boolean;
  status?: AppointmentStatus;
  reference?: string;
  method?: 'bank_transfer';
  bank_transfer?: BankTransferDetails;
};

/** Calls an action on the `flutterwave` Edge Function, surfacing its error message. */
export async function flutterwave<T>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  if (!isSupabaseConfigured) throw new Error('Supabase is not configured.');
  await supabase.auth.getSession();
  const { data, error } = await supabase.functions.invoke<T & { error?: string; message?: string }>('flutterwave', {
    body: { action, ...payload },
  });
  if (error) {
    const context = (error as { context?: Response }).context;
    const detail = await context
      ?.json()
      .then((b: { error?: string; message?: string }) => b.error ?? b.message)
      .catch(() => undefined);
    throw new Error(detail ?? error.message);
  }
  if (!data) throw new Error('No response from the payment service.');
  if (data.error) throw new Error(data.error);
  return data;
}

export function verifyBookingPayment(appointmentId: string): Promise<PaymentResult> {
  return flutterwave<PaymentResult>('pay_verify', { appointment_id: appointmentId });
}

/** Generates a one-time Flutterwave virtual bank account for an in-app bank transfer. */
export function startBankTransferPayment(appointmentId: string): Promise<BankTransferInitResult> {
  return flutterwave<BankTransferInitResult>('pay_init', { appointment_id: appointmentId });
}

/** Cancels a doctor booking (patient or doctor). Paid visits get a refund per the cancellation policy. */
export function cancelDoctorBooking(
  appointmentId: string,
  reason?: string
): Promise<{ appointment: Appointment; refund: BookingRefund | null }> {
  return flutterwave('cancel_booking', { appointment_id: appointmentId, reason: reason?.trim() || null });
}

/** Settles payments and refunds that finished while the app was closed. */
export async function syncPaymentsAndRefunds(): Promise<void> {
  await Promise.allSettled([flutterwave('sync_payments'), flutterwave('sync_refunds')]);
}

export async function listMyRefunds(userId: string): Promise<BookingRefund[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('booking_refunds')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}
