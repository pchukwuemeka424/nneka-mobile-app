import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { format, parseISO } from 'date-fns';

import { VISIT_MODE_LABELS } from '@/features/doctors/api';
import { recordScheduledReminders } from '@/features/notifications/inboxStore';
import { useAuthStore } from '@/stores/authStore';
import type { ProviderBookingRow } from '@/types/database';

import { serverPushActiveForDevice } from './push';
import { NOTIFICATION_SOUND } from './sound';

const DOCTOR_REMINDER_KIND = 'doctor-appointment';
const TEN_MINUTES_MS = 10 * 60 * 1000;
let lastDoctorReminderSignature: string | null = null;

export async function ensureBookingChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('bookings', {
    name: 'Appointment bookings',
    importance: Notifications.AndroidImportance.HIGH,
    sound: NOTIFICATION_SOUND,
  });
}

/**
 * Shows a booking alert on this device when a request arrives over realtime.
 * Skipped when the device already receives server push, so doctors never get two alerts.
 */
export async function notifyNewBookingLocally(booking: {
  id: string;
  scheduled_at: string;
  visit_mode: string | null;
}) {
  if (Platform.OS === 'web') return;
  if (await serverPushActiveForDevice()) return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  await ensureBookingChannel();
  const mode = booking.visit_mode === 'video' ? 'video' : 'in-person';
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'New appointment request',
      body: `A mother requested a ${mode} visit for ${format(parseISO(booking.scheduled_at), "EEE d MMM 'at' h:mm a")}`,
      data: { href: '/provider/schedule', appointmentId: booking.id, kind: 'booking' },
      sound: NOTIFICATION_SOUND,
    },
    trigger: Platform.OS === 'android' ? { channelId: 'bookings' } : null,
  });
}

/**
 * Shows a payment confirmation alert on the doctor's device over realtime.
 * Skipped when server push is active so doctors never get two alerts.
 */
export async function notifyBookingPaidLocally(booking: {
  id: string;
  scheduled_at: string;
  visit_mode: string | null;
}) {
  if (Platform.OS === 'web') return;
  if (await serverPushActiveForDevice()) return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  await ensureBookingChannel();
  const mode = booking.visit_mode === 'video' ? 'video' : 'in-person';
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Booking payment received',
      body: `Payment received for the ${mode} visit on ${format(parseISO(booking.scheduled_at), "EEE d MMM 'at' h:mm a")}. The appointment is now confirmed.`,
      data: { href: '/provider/schedule', appointmentId: booking.id, kind: 'booking-paid' },
      sound: NOTIFICATION_SOUND,
    },
    trigger: Platform.OS === 'android' ? { channelId: 'bookings' } : null,
  });
}

/**
 * Shows a booking decision alert on the mother's device when a doctor accepts, declines or
 * cancels over realtime. Skipped when server push is active so mothers never get two alerts.
 */
export async function notifyBookingDecisionLocally(booking: {
  id: string;
  title?: string | null;
  status: string;
  scheduled_at: string;
  visit_mode?: string | null;
  rejection_reason?: string | null;
  cancelled_by?: string | null;
  payment_status?: string | null;
}) {
  if (Platform.OS === 'web') return;
  if (await serverPushActiveForDevice()) return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  await ensureBookingChannel();

  const isAccepted = booking.status === 'awaiting_payment' || booking.status === 'scheduled';
  const isDeclined = booking.status === 'rejected';
  const isCancelled = booking.status === 'cancelled' && booking.cancelled_by === 'provider';
  if (!isAccepted && !isDeclined && !isCancelled) return;

  const doctorName = booking.title?.trim() || 'Your doctor';
  const mode = booking.visit_mode === 'video' ? 'video' : 'in-person';
  const when = format(parseISO(booking.scheduled_at), "EEE d MMM 'at' h:mm a");

  const title = isCancelled
    ? 'Appointment cancelled'
    : isAccepted
      ? 'Appointment accepted'
      : 'Appointment declined';
  const body = isCancelled
    ? `${doctorName} cancelled your ${mode} visit for ${when}.${
        booking.payment_status === 'paid' ? ' Your refund is being processed.' : ''
      }`
    : isAccepted
      ? booking.status === 'awaiting_payment'
        ? `${doctorName} accepted your ${mode} visit for ${when}. Tap to complete payment.`
        : `${doctorName} confirmed your ${mode} visit for ${when}.`
      : booking.rejection_reason?.trim()
        ? `${doctorName} couldn't accept your request for ${when}: ${booking.rejection_reason.trim()}`
        : `${doctorName} couldn't accept your request for ${when}.`;

  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      data: { href: '/(tabs)/care', appointmentId: booking.id, kind: 'booking-decision' },
      sound: NOTIFICATION_SOUND,
    },
    trigger: Platform.OS === 'android' ? { channelId: 'bookings' } : null,
  });
}

/**
 * Schedules a 10-minute-ahead reminder on the doctor's device for every upcoming
 * confirmed or awaiting-payment appointment, including date and time.
 */
export async function syncDoctorAppointmentReminders(bookings: ProviderBookingRow[]) {
  if (Platform.OS === 'web') return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;

  const now = Date.now();
  const upcoming = bookings
    .filter((b) => {
      if (b.status !== 'scheduled' && b.status !== 'awaiting_payment') return false;
      const fireAt = new Date(b.scheduled_at).getTime() - TEN_MINUTES_MS;
      return Number.isFinite(fireAt) && fireAt > now;
    })
    .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());

  const sig = upcoming.map((b) => `${b.id}:${b.scheduled_at}:${b.status}:${b.patient_name ?? ''}`).join('|');
  if (sig === lastDoctorReminderSignature) return;
  lastDoctorReminderSignature = sig;

  await ensureBookingChannel();

  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((item) => item.content.data?.kind === DOCTOR_REMINDER_KIND)
      .map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier))
  );

  const manifestItems = [];
  for (const b of upcoming) {
    const fireAt = new Date(new Date(b.scheduled_at).getTime() - TEN_MINUTES_MS);
    const patient = b.patient_name?.trim() || 'Patient';
    const mode = b.visit_mode ? ` (${VISIT_MODE_LABELS[b.visit_mode]})` : '';
    const when = format(parseISO(b.scheduled_at), "EEE d MMM 'at' h:mm a");
    const title = 'Appointment in 10 minutes';
    const body = `${patient}${mode} on ${when}`;

    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data: { href: '/provider/schedule', appointmentId: b.id, kind: DOCTOR_REMINDER_KIND },
        sound: NOTIFICATION_SOUND,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: fireAt,
        ...(Platform.OS === 'android' ? { channelId: 'bookings' } : {}),
      },
    });

    manifestItems.push({
      id: `${DOCTOR_REMINDER_KIND}:${b.id}:${b.scheduled_at}`,
      title,
      body,
      href: '/provider/schedule',
      kind: DOCTOR_REMINDER_KIND,
      fireAt: fireAt.toISOString(),
    });
  }

  await recordScheduledReminders(
    useAuthStore.getState().user?.id,
    DOCTOR_REMINDER_KIND,
    manifestItems
  );
}
