import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';

import { Icon } from '@/components/ui';
import { brand, cardShadow, tones } from '@/constants/theme';
import type { ProviderBookingRow } from '@/types/database';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

type DayMarkers = { pending: boolean; confirmed: boolean };

export function DoctorCalendar({
  bookings,
  selectedDay,
  onSelectDay,
}: {
  bookings: ProviderBookingRow[];
  selectedDay: string | null;
  onSelectDay: (day: string | null) => void;
}) {
  const [month, setMonth] = useState(() => startOfMonth(new Date()));

  const markersByDay = useMemo(() => {
    const map = new Map<string, DayMarkers>();
    for (const b of bookings) {
      const key = format(parseISO(b.scheduled_at), 'yyyy-MM-dd');
      const cur = map.get(key) ?? { pending: false, confirmed: false };
      if (b.status === 'requested') cur.pending = true;
      else if (b.status === 'awaiting_payment' || b.status === 'scheduled') cur.confirmed = true;
      if (cur.pending || cur.confirmed) map.set(key, cur);
    }
    return map;
  }, [bookings]);

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [month]);

  const todayKey = format(new Date(), 'yyyy-MM-dd');

  const jumpToToday = () => {
    const now = new Date();
    setMonth(startOfMonth(now));
    onSelectDay(todayKey);
  };

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Pressable
          onPress={() => setMonth((m) => subMonths(m, 1))}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          style={({ pressed }) => [styles.navBtn, pressed && styles.pressed]}
        >
          <Icon name={{ ios: 'chevron.left', android: 'chevron_left' }} color={brand.burgundy} size={15} />
        </Pressable>

        <RNText style={styles.monthLabel}>{format(month, 'MMMM yyyy')}</RNText>

        <View style={styles.headerRight}>
          <Pressable
            onPress={jumpToToday}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Jump to today"
            style={({ pressed }) => [styles.todayBtn, pressed && styles.pressed]}
          >
            <RNText style={styles.todayText}>Today</RNText>
          </Pressable>
          <Pressable
            onPress={() => setMonth((m) => addMonths(m, 1))}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Next month"
            style={({ pressed }) => [styles.navBtn, pressed && styles.pressed]}
          >
            <Icon name={{ ios: 'chevron.right', android: 'chevron_right' }} color={brand.burgundy} size={15} />
          </Pressable>
        </View>
      </View>

      <View style={styles.weekRow}>
        {WEEKDAYS.map((w) => (
          <RNText key={w} style={styles.weekday}>
            {w}
          </RNText>
        ))}
      </View>

      <View style={styles.grid}>
        {days.map((date) => {
          const key = format(date, 'yyyy-MM-dd');
          const inMonth = isSameMonth(date, month);
          const selected = selectedDay === key;
          const today = isToday(date);
          const marker = markersByDay.get(key);
          return (
            <Pressable
              key={key}
              onPress={() => onSelectDay(selected ? null : key)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${format(date, 'EEEE d MMMM')}${marker?.pending ? ', pending request' : ''}${marker?.confirmed ? ', confirmed appointment' : ''}`}
              style={({ pressed }) => [
                styles.cell,
                today && !selected && styles.cellToday,
                selected && styles.cellSelected,
                pressed && styles.pressed,
              ]}
            >
              <RNText
                style={[
                  styles.dayNum,
                  !inMonth && styles.dayMuted,
                  today && !selected && styles.dayToday,
                  selected && styles.daySelected,
                ]}
              >
                {format(date, 'd')}
              </RNText>
              <View style={styles.dots}>
                {marker?.pending ? (
                  <View style={[styles.dot, { backgroundColor: selected ? '#FDE68A' : tones.amber.fg }]} />
                ) : null}
                {marker?.confirmed ? (
                  <View style={[styles.dot, { backgroundColor: selected ? brand.white : brand.burgundy }]} />
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: tones.amber.fg }]} />
          <RNText style={styles.legendText}>Pending</RNText>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: brand.burgundy }]} />
          <RNText style={styles.legendText}>Confirmed</RNText>
        </View>
        {selectedDay ? (
          <Pressable onPress={() => onSelectDay(null)} hitSlop={6} style={styles.clearBtn}>
            <RNText style={styles.clearText}>Clear day</RNText>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: brand.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: brand.border,
    padding: 14,
    gap: 10,
    ...cardShadow,
  },
  pressed: { opacity: 0.75 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  navBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: brand.sand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: tones.plum.bg,
  },
  todayText: { fontSize: 12, fontWeight: '700', color: brand.burgundy },
  monthLabel: { fontSize: 16, fontWeight: '800', color: brand.burgundyDeep },
  weekRow: { flexDirection: 'row' },
  weekday: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11.5,
    fontWeight: '700',
    color: brand.muted,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: {
    width: '14.2857%',
    aspectRatio: 1,
    maxHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    gap: 3,
  },
  cellToday: { backgroundColor: tones.plum.bg },
  cellSelected: { backgroundColor: brand.burgundy },
  dayNum: { fontSize: 13.5, fontWeight: '600', color: brand.ink },
  dayMuted: { color: brand.faint },
  dayToday: { color: brand.burgundy, fontWeight: '800' },
  daySelected: { color: brand.white, fontWeight: '800' },
  dots: { flexDirection: 'row', gap: 3, height: 5, alignItems: 'center' },
  dot: { width: 5, height: 5, borderRadius: 3 },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: brand.border,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendText: { fontSize: 11.5, fontWeight: '600', color: brand.muted },
  clearBtn: { marginLeft: 'auto' },
  clearText: { fontSize: 12, fontWeight: '700', color: brand.burgundy },
});
