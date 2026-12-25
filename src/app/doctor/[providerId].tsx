import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { addDays, format } from 'date-fns';

import { AvailabilityCalendar } from '@/components/doctors/AvailabilityCalendar';
import {
  appAlert,
  Button,
  ChoicePills,
  EmptyState,
  InfoNote,
  LoadingState,
  PageHeader,
  Screen,
  SectionCard,
  StatusMessage,
  Text,
  TextInput,
} from '@/components/ui';
import { brand } from '@/constants/theme';
import {
  doctorInitials,
  getDoctor,
  getProviderSlots,
  requestDoctorBooking,
  VISIT_MODE_LABELS,
} from '@/features/doctors/api';
import { formatFriendlyDateTime, formatNaira } from '@/lib/format';
import type { VisitMode } from '@/types/database';

// get_provider_slots returns at most ~32 days per call.
const DAYS_AHEAD = 30;

export default function DoctorDetailScreen() {
  const { providerId } = useLocalSearchParams<{ providerId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();

  const fromDay = format(new Date(), 'yyyy-MM-dd');
  const toDay = format(addDays(new Date(), DAYS_AHEAD - 1), 'yyyy-MM-dd');

  const doctorQuery = useQuery({
    queryKey: ['doctor', providerId],
    queryFn: () => getDoctor(providerId),
    enabled: !!providerId,
  });
  const slotsQuery = useQuery({
    queryKey: ['doctor', providerId, 'slots', fromDay],
    queryFn: () => getProviderSlots(providerId, fromDay, toDay),
    enabled: !!providerId,
  });

  const doctor = doctorQuery.data;
  const [day, setDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [mode, setMode] = useState<VisitMode | null>(null);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const slotsByDay = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const s of slotsQuery.data ?? []) {
      const key = format(new Date(s.starts_at), 'yyyy-MM-dd');
      map.set(key, [...(map.get(key) ?? []), s.starts_at]);
    }
    return map;
  }, [slotsQuery.data]);

  const windowStart = useMemo(() => new Date(), []);
  const windowEnd = useMemo(() => addDays(windowStart, DAYS_AHEAD - 1), [windowStart]);
  const firstOpenDay = [...slotsByDay.keys()].sort()[0] ?? null;
  const selectedDay = day ?? firstOpenDay;
  const daySlots = selectedDay ? (slotsByDay.get(selectedDay) ?? []) : [];
  const selectedMode = mode ?? doctor?.visit_modes[0] ?? null;

  const submit = async () => {
    if (!doctor || !slot || !selectedMode) {
      setError('Choose a time first.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const booking = await requestDoctorBooking({
        providerId: doctor.id,
        startsAt: slot,
        visitMode: selectedMode,
        notes,
      });
      void queryClient.invalidateQueries({ queryKey: ['doctor', providerId, 'slots'] });
      appAlert(
        'Request sent',
        `${doctor.full_name} will accept or decline your request for ${formatFriendlyDateTime(
          booking.scheduled_at
        )}. You'll pay ${formatNaira(booking.price_kobo)} once it's accepted.`,
        [{ text: 'View my bookings', onPress: () => router.replace('/(tabs)/care') }],
        { tone: 'success' }
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send your request.');
      void slotsQuery.refetch();
      setSlot(null);
    } finally {
      setSaving(false);
    }
  };

  if (doctorQuery.isLoading) {
    return (
      <Screen>
        <PageHeader title="Doctor" />
        <LoadingState label="Loading doctor…" />
      </Screen>
    );
  }

  if (!doctor || !doctor.is_bookable) {
    return (
      <Screen>
        <PageHeader title="Doctor" />
        <EmptyState
          icon={{ ios: 'calendar.badge.exclamationmark', android: 'event_busy' }}
          title="Not taking bookings"
          description="This doctor isn't accepting new bookings right now."
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <PageHeader eyebrow={doctor.specialty ?? 'Doctor'} title={doctor.full_name} />

      <SectionCard>
        <View style={styles.headRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{doctorInitials(doctor.full_name)}</Text>
          </View>
          <View style={styles.flex}>
            <Text style={styles.name}>{doctor.full_name}</Text>
            <Text style={styles.caption}>
              {[doctor.clinic_name, doctor.city].filter(Boolean).join(' · ')}
            </Text>
          </View>
          <View style={styles.price}>
            <Text style={styles.priceText}>{formatNaira(doctor.price_kobo)}</Text>
            <Text style={styles.caption}>{doctor.slot_minutes} min</Text>
          </View>
        </View>
        {doctor.bio ? <Text style={styles.body}>{doctor.bio}</Text> : null}
        {doctor.languages.length ? (
          <Text style={styles.caption}>Speaks {doctor.languages.join(', ')}</Text>
        ) : null}
      </SectionCard>

      <SectionCard title="Doctor's availability" icon={{ ios: 'calendar', android: 'calendar_month' }}>
        {slotsQuery.isLoading ? (
          <LoadingState label="Checking availability…" />
        ) : slotsByDay.size === 0 ? (
          <Text style={styles.caption}>No free times in the next 30 days. Please check back later.</Text>
        ) : (
          <AvailabilityCalendar
            slotsByDay={slotsByDay}
            windowStart={windowStart}
            windowEnd={windowEnd}
            selectedDay={selectedDay}
            onSelectDay={(key) => {
              setDay(key);
              setSlot(null);
            }}
            selectedSlot={slot}
            onSelectSlot={setSlot}
          />
        )}
      </SectionCard>

      <SectionCard title="Details" icon={{ ios: 'text.bubble', android: 'notes' }} tone="teal">
        {doctor.visit_modes.length > 1 ? (
          <>
            <Text style={styles.label}>Consultation type</Text>
            <ChoicePills
              options={doctor.visit_modes.map((m) => ({ value: m, label: VISIT_MODE_LABELS[m] }))}
              value={selectedMode ?? doctor.visit_modes[0]}
              onChange={setMode}
            />
          </>
        ) : selectedMode ? (
          <Text style={styles.caption}>{VISIT_MODE_LABELS[selectedMode]} consultation</Text>
        ) : null}
        <TextInput
          label="Notes for the doctor (optional)"
          value={notes}
          onChangeText={setNotes}
          placeholder="What would you like to discuss?"
          multiline
          style={styles.notes}
        />
      </SectionCard>

      <StatusMessage kind="danger" message={error} />

      <InfoNote>
        {slot
          ? `Requesting ${formatFriendlyDateTime(slot)}. You'll pay ${formatNaira(doctor.price_kobo)} with Flutterwave after ${doctor.full_name} accepts, and can chat with them once payment is confirmed.`
          : 'Your request goes to the doctor first. You only pay after they accept.'}
      </InfoNote>

      <Button title="Request booking" loading={saving} disabled={!slot} onPress={() => void submit()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  caption: { fontSize: 12.5, lineHeight: 18, color: brand.muted },
  body: { fontSize: 14, lineHeight: 21, color: brand.ink },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '800', color: brand.ink },
  name: { fontSize: 16, lineHeight: 21, fontWeight: '800', color: brand.ink },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: brand.plum,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: brand.white, fontSize: 18, fontWeight: '800' },
  price: { alignItems: 'flex-end' },
  priceText: { fontSize: 16, fontWeight: '800', color: '#1E7A3E' },
  notes: { minHeight: 80, textAlignVertical: 'top' },
});
