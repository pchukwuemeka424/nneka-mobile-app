import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';

import {
  appAlert,
  Button,
  ChoicePills,
  EmptyState,
  InfoNote,
  ListRow,
  LoadingState,
  PageHeader,
  Screen,
  SectionCard,
  StatusMessage,
  Text,
} from '@/components/ui';
import { brand } from '@/constants/theme';
import {
  addAvailability,
  getMyProvider,
  listAvailability,
  removeAvailability,
  WEEKDAY_LABELS,
} from '@/features/doctors/api';
import { useAuthStore } from '@/stores/authStore';
import type { Provider, ProviderAvailability } from '@/types/database';

const HOURS = Array.from({ length: 16 }, (_, i) => i + 6);
const hourLabel = (h: number) => `${String(h).padStart(2, '0')}:00`;
const START_OPTIONS = HOURS.slice(0, -1).map((h) => ({ value: h, label: hourLabel(h) }));
const END_OPTIONS = HOURS.slice(1).map((h) => ({ value: h, label: hourLabel(h) }));
const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

function toMinutes(time: string) {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + (m || 0);
}

export default function ProviderAvailabilityScreen() {
  const userId = useAuthStore((s) => s.user?.id);
  const queryClient = useQueryClient();
  const [provider, setProvider] = useState<Provider | null>(null);
  const [rows, setRows] = useState<ProviderAvailability[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [start, setStart] = useState(9);
  const [end, setEnd] = useState(17);

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError(null);
    try {
      const mine = await getMyProvider(userId);
      setProvider(mine);
      setRows(mine ? await listAvailability(mine.id) : []);
      void queryClient.invalidateQueries({ queryKey: ['provider', 'dashboard'] });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load your hours.');
    } finally {
      setLoading(false);
    }
  }, [userId, queryClient]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const byDay = useMemo(
    () =>
      WEEKDAY_ORDER.map((weekday) => ({
        weekday,
        ranges: rows.filter((r) => r.weekday === weekday),
      })),
    [rows]
  );

  const toggleDay = (weekday: number) =>
    setDays((current) =>
      current.includes(weekday) ? current.filter((d) => d !== weekday) : [...current, weekday]
    );

  const add = async () => {
    if (!provider) return;
    if (days.length === 0) {
      setError('Pick at least one day.');
      return;
    }
    if (end <= start) {
      setError('End time must be after start time.');
      return;
    }
    const startMin = start * 60;
    const endMin = end * 60;
    const clash = rows.find(
      (r) =>
        days.includes(r.weekday) &&
        toMinutes(r.start_time) < endMin &&
        toMinutes(r.end_time) > startMin
    );
    if (clash) {
      setError(`That overlaps your ${WEEKDAY_LABELS[clash.weekday]} hours. Remove those first.`);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      for (const weekday of days) {
        await addAvailability({
          providerId: provider.id,
          weekday,
          startTime: hourLabel(start),
          endTime: hourLabel(end),
        });
      }
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save these hours.');
    } finally {
      setSaving(false);
    }
  };

  const remove = (row: ProviderAvailability) =>
    appAlert(
      'Remove these hours?',
      `${WEEKDAY_LABELS[row.weekday]} ${row.start_time.slice(0, 5)}–${row.end_time.slice(0, 5)}. Existing bookings are kept.`,
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              await removeAvailability(row.id);
              await load();
            } catch (e) {
              setError(e instanceof Error ? e.message : 'Could not remove these hours.');
            }
          },
        },
      ]
    );

  return (
    <Screen>
      <PageHeader eyebrow="Doctor" title="Availability" subtitle="Weekly hours mothers can book" />

      <StatusMessage kind="danger" message={error} />

      {loading ? (
        <LoadingState label="Loading your hours…" />
      ) : !provider ? (
        <EmptyState
          icon={{ ios: 'person.crop.circle.badge.exclamationmark', android: 'person_off' }}
          title="No doctor profile"
          description="Ask your Nneka administrator to link this account to a doctor profile."
        />
      ) : (
        <>
          <SectionCard title="Your week" icon={{ ios: 'calendar', android: 'calendar_month' }}>
            {rows.length === 0 ? (
              <Text style={styles.caption}>No hours yet. Add some below so mothers can book you.</Text>
            ) : (
              byDay
                .filter((d) => d.ranges.length)
                .map((d, index, all) =>
                  d.ranges.map((r, i) => (
                    <ListRow
                      key={r.id}
                      icon={{ ios: 'clock', android: 'schedule' }}
                      title={i === 0 ? WEEKDAY_LABELS[d.weekday] : ' '}
                      subtitle={`${r.start_time.slice(0, 5)} – ${r.end_time.slice(0, 5)}`}
                      right={<Text style={styles.remove}>Remove</Text>}
                      onPress={() => remove(r)}
                      last={index === all.length - 1 && i === d.ranges.length - 1}
                    />
                  ))
                )
            )}
            <Text style={styles.caption}>
              Appointments are {provider.slot_minutes} minutes. Change this under Price & profile.
            </Text>
          </SectionCard>

          <SectionCard title="Add hours" icon={{ ios: 'plus.circle', android: 'add_circle' }} tone="teal">
            <Text style={styles.label}>Days</Text>
            <View style={styles.days}>
              {WEEKDAY_ORDER.map((weekday) => {
                const on = days.includes(weekday);
                return (
                  <Pressable
                    key={weekday}
                    onPress={() => toggleDay(weekday)}
                    style={[styles.day, on && styles.dayOn]}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={WEEKDAY_LABELS[weekday]}
                  >
                    <Text style={[styles.dayText, on && styles.dayTextOn]}>
                      {WEEKDAY_LABELS[weekday].slice(0, 3)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>From</Text>
            <ChoicePills options={START_OPTIONS} value={start} onChange={setStart} />
            <Text style={styles.label}>To</Text>
            <ChoicePills options={END_OPTIONS} value={end} onChange={setEnd} />

            <Button title="Add hours" loading={saving} onPress={() => void add()} />
          </SectionCard>

          <InfoNote>Times are in Nigeria time (WAT). Mothers only see slots at least an hour ahead.</InfoNote>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  caption: { fontSize: 12.5, lineHeight: 18, color: brand.muted },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '800', color: brand.ink },
  remove: { fontSize: 13, fontWeight: '700', color: brand.burgundy },
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  day: {
    minWidth: 48,
    minHeight: 40,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: brand.border,
    backgroundColor: brand.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayOn: { backgroundColor: brand.burgundy, borderColor: brand.burgundy },
  dayText: { fontSize: 13, fontWeight: '700', color: brand.ink },
  dayTextOn: { color: brand.white },
});
