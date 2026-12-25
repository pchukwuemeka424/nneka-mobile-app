import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { BankTransferSheet } from '@/components/doctors/BankTransferSheet';
import { BookingStatusBadge } from '@/components/doctors/BookingStatusBadge';
import { appAlert, Button, SectionCard, Text } from '@/components/ui';
import { brand } from '@/constants/theme';
import { useMyConversations } from '@/features/chat/useChatMessages';
import { cancelBooking, VISIT_MODE_LABELS } from '@/features/doctors/api';
import { startBankTransferPayment, type BankTransferDetails } from '@/features/payments/api';
import { formatFriendlyDateTime, formatNaira } from '@/lib/format';
import type { Appointment } from '@/types/database';

/** Doctor bookings that still need something: a reply, a payment, or showing a decline. */
export function DoctorBookingsCard({
  bookings,
  onChanged,
}: {
  bookings: Appointment[];
  onChanged: () => void | Promise<void>;
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [transfer, setTransfer] = useState<{
    booking: Appointment;
    details: BankTransferDetails;
  } | null>(null);
  const conversations = useMyConversations(bookings.some((b) => b.status === 'awaiting_payment'));

  if (bookings.length === 0) return null;

  const conversationFor = (providerId: string | null) =>
    conversations.data?.find((c) => c.provider_id === providerId)?.id;

  const pay = async (booking: Appointment) => {
    setBusyId(booking.id);
    try {
      const init = await startBankTransferPayment(booking.id);
      if (init.alreadyPaid) {
        appAlert(
          'Appointment confirmed',
          `${booking.title} on ${formatFriendlyDateTime(booking.scheduled_at)} is paid and confirmed.`,
          undefined,
          { tone: 'success' }
        );
        await onChanged();
        return;
      }
      if (!init.bank_transfer) {
        throw new Error('Could not generate a bank transfer account. Please try again.');
      }
      setTransfer({ booking, details: init.bank_transfer });
    } catch (e) {
      appAlert('Payment failed', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusyId(null);
    }
  };

  const cancel = (booking: Appointment) =>
    appAlert('Cancel this request?', `${booking.title} on ${formatFriendlyDateTime(booking.scheduled_at)}`, [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Cancel request',
        style: 'destructive',
        onPress: async () => {
          try {
            await cancelBooking(booking.id);
            await onChanged();
          } catch (e) {
            appAlert('Could not cancel', e instanceof Error ? e.message : 'Please try again.');
          }
        },
      },
    ]);

  return (
    <SectionCard title="Doctor bookings" icon={{ ios: 'stethoscope', android: 'stethoscope' }}>
      {bookings.map((b, index) => {
        const conversationId = conversationFor(b.provider_id);
        return (
          <View key={b.id} style={[styles.row, index < bookings.length - 1 && styles.divider]}>
            <View style={styles.head}>
              <Text style={styles.title} numberOfLines={1}>
                {b.title}
              </Text>
              <BookingStatusBadge status={b.status} />
            </View>
            <Text style={styles.caption}>
              {[
                formatFriendlyDateTime(b.scheduled_at),
                b.visit_mode ? VISIT_MODE_LABELS[b.visit_mode] : null,
                formatNaira(b.price_kobo),
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>

            {b.status === 'requested' ? (
              <>
                <Text style={styles.caption}>The doctor will accept or decline. You pay only after they accept.</Text>
                <Button title="Cancel request" variant="outline" onPress={() => cancel(b)} />
              </>
            ) : null}

            {b.status === 'awaiting_payment' ? (
              <>
                <Text style={styles.caption}>
                  Accepted. Pay in-app by bank transfer (via Flutterwave) to confirm your appointment. Cancel 24+ hours
                  ahead for a full refund.
                </Text>
                <Button
                  title={`Pay ${formatNaira(b.price_kobo)}`}
                  loading={busyId === b.id}
                  onPress={() => void pay(b)}
                />
                <Button title="Cancel" variant="ghost" onPress={() => cancel(b)} />
              </>
            ) : null}

            {b.status === 'rejected' ? (
              <Text style={styles.caption}>
                {b.rejection_reason ? `Doctor's note: ${b.rejection_reason}` : 'The doctor could not take this slot.'} You can
                book another time.
              </Text>
            ) : null}
          </View>
        );
      })}
      <BankTransferSheet
        visible={!!transfer}
        appointmentId={transfer?.booking.id ?? null}
        title={transfer?.booking.title ?? ''}
        transfer={transfer?.details ?? null}
        onClose={() => setTransfer(null)}
        onConfirmed={async () => {
          const booking = transfer?.booking;
          setTransfer(null);
          await onChanged();
          if (booking) {
            appAlert(
              'Appointment confirmed',
              `${booking.title} on ${formatFriendlyDateTime(booking.scheduled_at)} is paid and confirmed.`,
              undefined,
              { tone: 'success' }
            );
          }
        }}
      />
    </SectionCard>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { gap: 8, paddingVertical: 8 },
  divider: { borderBottomWidth: 1, borderBottomColor: brand.border },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'space-between' },
  title: { flex: 1, fontSize: 15, lineHeight: 20, fontWeight: '800', color: brand.ink },
  caption: { fontSize: 12.5, lineHeight: 18, color: brand.muted },
  actions: { flexDirection: 'row', gap: 10 },
});
