import { useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, Text as RNText, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';

import { BookingStatusBadge } from '@/components/doctors/BookingStatusBadge';
import { DoctorCalendar } from '@/components/doctors/DoctorCalendar';
import {
  AppointmentRow,
  Avatar,
  bookingDayLabel,
  bookingTime,
  ModeChip,
  Panel,
  SectionHeader,
  Segmented,
  TabHeader,
} from '@/components/doctors/dashboard';
import { appAlert, Button, EmptyState, LoadingState, Screen, StatusMessage, TextInput } from '@/components/ui';
import { brand, cardShadow } from '@/constants/theme';
import { conversationsKey } from '@/features/chat/useChatMessages';
import { cancelBooking, markBookingOutcome, respondToBooking } from '@/features/doctors/api';
import { useBookingBuckets, useProviderDashboard } from '@/features/doctors/useProviderDashboard';
import { splitEarning } from '@/features/payouts/money';
import { formatNaira } from '@/lib/format';
import type { ProviderBookingRow } from '@/types/database';

type Segment = 'requests' | 'upcoming' | 'confirm' | 'history';

const CANCELLABLE = new Set(['awaiting_payment', 'scheduled']);

export default function ProviderSchedule() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data, isLoading, isRefetching, error, refetch } = useProviderDashboard();
  const { requests, awaitingPayment, upcoming, needsOutcome, history } = useBookingBuckets(data?.bookings);

  const [segment, setSegment] = useState<Segment>('requests');
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState('');

  const allBookings = data?.bookings ?? [];
  const dayBookings = useMemo(() => {
    if (!selectedDay) return [];
    return allBookings
      .filter((b) => format(parseISO(b.scheduled_at), 'yyyy-MM-dd') === selectedDay)
      .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());
  }, [allBookings, selectedDay]);

  const confirmed = [...upcoming, ...awaitingPayment].sort(
    (a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()
  );

  const run = async (id: string, action: () => Promise<unknown>) => {
    setBusyId(id);
    try {
      await action();
      setRejecting(null);
      setReason('');
      await refetch();
      void queryClient.invalidateQueries({ queryKey: conversationsKey });
    } catch (e) {
      appAlert('Could not update booking', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusyId(null);
    }
  };

  const openChat = (b: ProviderBookingRow) =>
    b.conversation_id ? () => router.push(`/chat/${b.conversation_id}`) : undefined;

  const cancelVisit = (b: ProviderBookingRow) =>
    appAlert(
      'Cancel this visit?',
      `${b.patient_name ?? 'Patient'} · ${bookingDayLabel(b.scheduled_at)} ${bookingTime(b.scheduled_at)}${
        b.payment_status === 'paid' ? `\n\nThe patient will be refunded ${formatNaira(b.price_kobo)} in full.` : ''
      }`,
      [
        { text: 'Keep visit', style: 'cancel' },
        {
          text: 'Cancel visit',
          style: 'destructive',
          onPress: () => void run(b.id, () => cancelBooking(b.id)),
        },
      ]
    );

  const completeVisit = (b: ProviderBookingRow) =>
    void run(b.id, async () => {
      await markBookingOutcome(b.id, 'completed');
      void queryClient.invalidateQueries({ queryKey: ['provider', 'earnings'] });
      if (b.payment_status === 'paid' && b.price_kobo) {
        const { netKobo } = splitEarning(b.price_kobo);
        appAlert('Visit completed', `${formatNaira(netKobo)} has been added to your earnings.`, undefined, {
          tone: 'success',
        });
      }
    });

  const bookingCard = (b: ProviderBookingRow, actions: ReactNode) => (
    <View key={b.id} style={styles.card}>
      <View style={styles.cardTop}>
        <Avatar name={b.patient_name ?? 'Patient'} size={44} />
        <View style={styles.flex}>
          <RNText style={styles.cardName}>{b.patient_name ?? 'Patient'}</RNText>
          <RNText style={styles.cardMeta}>
            {bookingDayLabel(b.scheduled_at)} · {bookingTime(b.scheduled_at)}
            {b.duration_minutes ? ` · ${b.duration_minutes} min` : ''}
          </RNText>
        </View>
        <ModeChip mode={b.visit_mode} />
      </View>
      {b.notes ? <RNText style={styles.notes}>“{b.notes}”</RNText> : null}
      {b.price_kobo ? <RNText style={styles.price}>{formatNaira(b.price_kobo)}</RNText> : null}
      {actions}
    </View>
  );

  const renderRequests = () =>
    requests.length === 0 ? (
      <EmptyState icon={{ ios: 'tray', android: 'inbox' }} title="All caught up" description="No booking requests waiting for you." />
    ) : (
      requests.map((b) =>
        bookingCard(
          b,
          rejecting === b.id ? (
            <>
              <TextInput
                value={reason}
                onChangeText={setReason}
                placeholder="Reason (optional, shared with the mother)"
                accessibilityLabel="Reason for declining"
              />
              <View style={styles.actions}>
                <Button title="Back" variant="outline" style={styles.flex} onPress={() => setRejecting(null)} />
                <Button
                  title="Decline"
                  variant="danger"
                  style={styles.flex}
                  loading={busyId === b.id}
                  onPress={() => void run(b.id, () => respondToBooking(b.id, false, reason))}
                />
              </View>
            </>
          ) : (
            <View style={styles.actions}>
              <Button
                title="Decline"
                variant="outline"
                style={styles.flex}
                disabled={busyId === b.id}
                onPress={() => {
                  setReason('');
                  setRejecting(b.id);
                }}
              />
              <Button
                title="Accept"
                style={styles.flex}
                loading={busyId === b.id}
                onPress={() => void run(b.id, () => respondToBooking(b.id, true))}
              />
            </View>
          )
        )
      )
    );

  const renderConfirm = () =>
    needsOutcome.length === 0 ? (
      <EmptyState icon={{ ios: 'checkmark.seal', android: 'verified' }} title="Nothing to confirm" description="Past visits you still need to mark will show here." />
    ) : (
      needsOutcome.map((b) =>
        bookingCard(
          b,
          <View style={styles.actions}>
            <Button
              title="Missed"
              variant="outline"
              style={styles.flex}
              disabled={busyId === b.id}
              onPress={() => void run(b.id, () => markBookingOutcome(b.id, 'missed'))}
            />
            <Button
              title="Completed"
              style={styles.flex}
              loading={busyId === b.id}
              onPress={() => completeVisit(b)}
            />
          </View>
        )
      )
    );

  const renderUpcomingActions = (b: ProviderBookingRow) => (
    <View style={styles.actions}>
      <Button
        title="Cancel visit"
        variant="danger"
        style={styles.flex}
        loading={busyId === b.id}
        onPress={() => cancelVisit(b)}
      />
      {b.conversation_id ? (
        <Button
          title="Message"
          variant="outline"
          style={styles.flex}
          disabled={busyId === b.id}
          onPress={() => router.push(`/chat/${b.conversation_id}`)}
        />
      ) : null}
    </View>
  );

  const renderUpcoming = () =>
    confirmed.length === 0 ? (
      <EmptyState
        icon={{ ios: 'calendar', android: 'calendar_month' }}
        title="No upcoming appointments"
        description="Accepted bookings show here."
      />
    ) : (
      confirmed.map((b) =>
        bookingCard(
          b,
          <>
            {b.status !== 'scheduled' ? (
              <View style={styles.badgeRow}>
                <BookingStatusBadge status={b.status} />
              </View>
            ) : null}
            {renderUpcomingActions(b)}
          </>
        )
      )
    );

  const renderList = (list: ProviderBookingRow[], empty: { title: string; description: string }, withStatus: boolean) =>
    list.length === 0 ? (
      <EmptyState icon={{ ios: 'calendar', android: 'calendar_month' }} {...empty} />
    ) : (
      <Panel>
        {list.map((b, i) => (
          <AppointmentRow
            key={b.id}
            booking={b}
            last={i === list.length - 1}
            onPress={openChat(b)}
            right={withStatus || b.status !== 'scheduled' ? <BookingStatusBadge status={b.status} /> : undefined}
          />
        ))}
      </Panel>
    );

  const renderRequestActions = (b: ProviderBookingRow) =>
    rejecting === b.id ? (
      <>
        <TextInput
          value={reason}
          onChangeText={setReason}
          placeholder="Reason (optional, shared with the mother)"
          accessibilityLabel="Reason for declining"
        />
        <View style={styles.actions}>
          <Button title="Back" variant="outline" style={styles.flex} onPress={() => setRejecting(null)} />
          <Button
            title="Decline"
            variant="danger"
            style={styles.flex}
            loading={busyId === b.id}
            onPress={() => void run(b.id, () => respondToBooking(b.id, false, reason))}
          />
        </View>
      </>
    ) : (
      <View style={styles.actions}>
        <Button
          title="Decline"
          variant="outline"
          style={styles.flex}
          disabled={busyId === b.id}
          onPress={() => {
            setReason('');
            setRejecting(b.id);
          }}
        />
        <Button
          title="Accept"
          style={styles.flex}
          loading={busyId === b.id}
          onPress={() => void run(b.id, () => respondToBooking(b.id, true))}
        />
      </View>
    );

  const renderDay = () => {
    if (!selectedDay) return null;
    const label = format(parseISO(`${selectedDay}T00:00:00`), 'EEE, d MMM');
    return (
      <>
        <SectionHeader title={label} action="Show all" onAction={() => setSelectedDay(null)} />
        {dayBookings.length === 0 ? (
          <EmptyState
            icon={{ ios: 'calendar', android: 'calendar_month' }}
            title="No appointments on this day"
            description="Tap another date or clear the day filter to view your full schedule."
          />
        ) : (
          dayBookings.map((b) =>
            b.status === 'requested' ? (
              bookingCard(b, renderRequestActions(b))
            ) : CANCELLABLE.has(b.status) ? (
              bookingCard(
                b,
                <>
                  <View style={styles.badgeRow}>
                    <BookingStatusBadge status={b.status} />
                  </View>
                  {renderUpcomingActions(b)}
                </>
              )
            ) : (
              <Panel key={b.id}>
                <AppointmentRow
                  booking={b}
                  last
                  onPress={openChat(b)}
                  right={<BookingStatusBadge status={b.status} />}
                />
              </Panel>
            )
          )
        )}
      </>
    );
  };

  return (
    <Screen refreshing={isRefetching} onRefresh={() => void refetch()}>
      <TabHeader eyebrow="Doctor" title="Schedule" />

      <DoctorCalendar bookings={allBookings} selectedDay={selectedDay} onSelectDay={setSelectedDay} />

      {!selectedDay ? (
        <Segmented
          value={segment}
          onChange={setSegment}
          options={[
            { value: 'requests', label: 'Requests', count: requests.length },
            { value: 'upcoming', label: 'Upcoming', count: confirmed.length },
            { value: 'confirm', label: 'Confirm', count: needsOutcome.length },
            { value: 'history', label: 'Past' },
          ]}
        />
      ) : null}

      <StatusMessage kind="danger" message={error instanceof Error ? error.message : null} />

      {isLoading ? (
        <LoadingState label="Loading bookings…" />
      ) : selectedDay ? (
        renderDay()
      ) : segment === 'requests' ? (
        renderRequests()
      ) : segment === 'confirm' ? (
        renderConfirm()
      ) : segment === 'upcoming' ? (
        renderUpcoming()
      ) : (
        renderList(history, { title: 'No past appointments', description: 'Completed and missed visits show here.' }, true)
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    backgroundColor: brand.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: brand.border,
    padding: 16,
    gap: 10,
    ...cardShadow,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardName: { fontSize: 16, fontWeight: '800', color: brand.ink },
  cardMeta: { fontSize: 13, color: brand.muted, marginTop: 2 },
  notes: {
    fontSize: 14,
    lineHeight: 21,
    color: brand.ink,
    backgroundColor: brand.sand,
    borderRadius: 12,
    padding: 12,
  },
  price: { fontSize: 13.5, fontWeight: '700', color: brand.burgundyDeep },
  badgeRow: { alignSelf: 'flex-start' },
  actions: { flexDirection: 'row', gap: 10 },
});
