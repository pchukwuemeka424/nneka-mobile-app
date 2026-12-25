import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isAfter,
  isBefore,
  isSameMonth,
  isToday,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns';

import { Icon } from '@/components/ui';
import { brand, tones } from '@/constants/theme';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const PERIODS = [
  { key: 'morning', label: 'Morning', icon: { ios: 'sunrise', android: 'wb_twilight' }, test: (h: number) => h < 12 },
  { key: 'afternoon', label: 'Afternoon', icon: { ios: 'sun.max', android: 'wb_sunny' }, test: (h: number) => h >= 12 && h < 17 },
  { key: 'evening', label: 'Evening', icon: { ios: 'moon', android: 'dark_mode' }, test: (h: number) => h >= 17 },
] as const;

/** Month calendar of a doctor's open days, then the free times for the chosen day. */
export function AvailabilityCalendar({
  slotsByDay,
  windowStart,
  windowEnd,
  selectedDay,
  onSelectDay,
  selectedSlot,
  onSelectSlot,
}: {
  slotsByDay: Map<string, string[]>;
  windowStart: Date;
  windowEnd: Date;
  selectedDay: string | null;
  onSelectDay: (day: string) => void;
  selectedSlot: string | null;
  onSelectSlot: (iso: string) => void;
}) {
  const [month, setMonth] = useState(() =>
    startOfMonth(selectedDay ? parseISO(selectedDay) : windowStart)
  );

  const firstMonth = startOfMonth(windowStart);
  const lastMonth = startOfMonth(windowEnd);
  const canPrev = isAfter(month, firstMonth);
  const canNext = isBefore(month, lastMonth);

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [month]);

  const daySlots = selectedDay ? (slotsByDay.get(selectedDay) ?? []) : [];
  const grouped = PERIODS.map((p) => ({
    ...p,
    slots: daySlots.filter((iso) => p.test(parseISO(iso).getHours())),
  })).filter((p) => p.slots.length > 0);

  const from = startOfDay(windowStart);
  const to = startOfDay(windowEnd);

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Pressable
          onPress={() => setMonth((m) => addMonths(m, -1))}
          disabled={!canPrev}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          style={[styles.navBtn, !canPrev && styles.navOff]}
        >
          <Icon name={{ ios: 'chevron.left', android: 'chevron_left' }} color={brand.burgundy} size={14} />
        </Pressable>
        <RNText style={styles.month}>{format(month, 'MMMM yyyy')}</RNText>
        <Pressable
          onPress={() => setMonth((m) => addMonths(m, 1))}
          disabled={!canNext}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Next month"
          style={[styles.navBtn, !canNext && styles.navOff]}
        >
          <Icon name={{ ios: 'chevron.right', android: 'chevron_right' }} color={brand.burgundy} size={14} />
        </Pressable>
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
          const inWindow = !isBefore(date, from) && !isAfter(date, to);
          const count = slotsByDay.get(key)?.length ?? 0;
          const open = inMonth && inWindow && count > 0;
          const selected = selectedDay === key;
          return (
            <Pressable
              key={key}
              disabled={!open}
              onPress={() => onSelectDay(key)}
              accessibilityRole="button"
              accessibilityState={{ selected, disabled: !open }}
              accessibilityLabel={`${format(date, 'EEEE d MMMM')}, ${open ? `${count} times available` : 'unavailable'}`}
              style={styles.cellWrap}
            >
              <View
                style={[
                  styles.cell,
                  open && styles.cellOpen,
                  isToday(date) && !selected && styles.cellToday,
                  selected && styles.cellSelected,
                ]}
              >
                <RNText
                  style={[
                    styles.dayNum,
                    !inMonth && styles.hidden,
                    inMonth && !open && styles.dayOff,
                    open && styles.dayOpen,
                    selected && styles.daySelected,
                  ]}
                >
                  {format(date, 'd')}
                </RNText>
                {open ? <View style={[styles.dot, selected && styles.dotSelected]} /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendSwatch, styles.cellOpen]} />
          <RNText style={styles.legendText}>Available</RNText>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendSwatch, styles.cellSelected]} />
          <RNText style={styles.legendText}>Selected</RNText>
        </View>
      </View>

      {selectedDay ? (
        <View style={styles.times}>
          <RNText style={styles.timesTitle}>
            {format(parseISO(selectedDay), 'EEEE d MMMM')} · {daySlots.length} time{daySlots.length === 1 ? '' : 's'}
          </RNText>
          {grouped.map((p) => (
            <View key={p.key} style={styles.period}>
              <View style={styles.periodHead}>
                <Icon name={p.icon} color={brand.muted} size={13} />
                <RNText style={styles.periodLabel}>{p.label}</RNText>
              </View>
              <View style={styles.slotGrid}>
                {p.slots.map((iso) => {
                  const on = iso === selectedSlot;
                  return (
                    <Pressable
                      key={iso}
                      onPress={() => onSelectSlot(iso)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      style={[styles.slot, on && styles.slotOn]}
                    >
                      <RNText style={[styles.slotText, on && styles.slotTextOn]}>
                        {format(parseISO(iso), 'h:mm a')}
                      </RNText>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: brand.sand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navOff: { opacity: 0.35 },
  month: { fontSize: 16, fontWeight: '800', color: brand.burgundyDeep },
  weekRow: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: 11.5, fontWeight: '700', color: brand.muted },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cellWrap: { width: '14.2857%', padding: 2 },
  cell: {
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  cellOpen: { backgroundColor: tones.green.bg },
  cellToday: { borderWidth: 1.5, borderColor: brand.burgundy },
  cellSelected: { backgroundColor: brand.burgundy },
  dayNum: { fontSize: 13.5, fontWeight: '600', color: brand.ink },
  hidden: { opacity: 0 },
  dayOff: { color: brand.faint },
  dayOpen: { color: tones.green.fg, fontWeight: '800' },
  daySelected: { color: brand.white, fontWeight: '800' },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: tones.green.fg },
  dotSelected: { backgroundColor: brand.white },
  legend: { flexDirection: 'row', gap: 14 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendSwatch: { width: 12, height: 12, borderRadius: 4 },
  legendText: { fontSize: 11.5, fontWeight: '600', color: brand.muted },
  times: { gap: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: brand.border },
  timesTitle: { fontSize: 14, fontWeight: '800', color: brand.ink },
  period: { gap: 6 },
  periodHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  periodLabel: { fontSize: 12, fontWeight: '700', color: brand.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  slotGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slot: {
    minWidth: 88,
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: brand.border,
    backgroundColor: brand.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotOn: { backgroundColor: brand.burgundy, borderColor: brand.burgundy },
  slotText: { fontSize: 14, fontWeight: '700', color: brand.ink },
  slotTextOn: { color: brand.white },
});
