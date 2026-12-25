import { Pressable, StyleSheet, View } from 'react-native';
import { format } from 'date-fns';

import { Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import { addDaysKey, keyToDisplayDate } from '@/lib/cycle/dates';
import type { CalendarDay } from '@/lib/cycle/engine';

type Props = {
  today: string;
  calendar: Map<string, CalendarDay>;
  loggedDates: Set<string>;
  onSelect: (date: string) => void;
};

/** Seven days centred on today, coloured like the calendar, with a dot on logged days. */
export function WeekStrip({ today, calendar, loggedDates, onSelect }: Props) {
  const days = Array.from({ length: 7 }, (_, i) => addDaysKey(today, i - 3));
  return (
    <View style={styles.row} accessibilityRole="list">
      {days.map((key) => {
        const kind = calendar.get(key)?.kind;
        const isToday = key === today;
        const date = keyToDisplayDate(key);
        const circle =
          kind === 'period_recorded'
            ? styles.periodRecorded
            : kind === 'period_estimated'
              ? styles.periodEstimated
              : kind === 'ovulation_estimated'
                ? styles.ovulation
                : kind === 'fertile_estimated'
                  ? styles.fertile
                  : null;
        const numberColor =
          kind === 'period_recorded'
            ? C.white
            : kind === 'period_estimated'
              ? C.period
              : kind === 'fertile_estimated' || kind === 'ovulation_estimated'
                ? C.fertile
                : C.ink;
        return (
          <Pressable
            key={key}
            onPress={() => onSelect(key)}
            accessibilityRole="button"
            accessibilityLabel={`${format(date, 'EEEE d MMMM')}${isToday ? ', today' : ''}`}
            style={styles.day}
          >
            <Text style={[styles.weekday, isToday && styles.weekdayToday]}>
              {isToday ? 'TODAY' : format(date, 'EEEEE')}
            </Text>
            <View style={[styles.circle, circle, isToday && styles.todayRing]}>
              <Text style={[styles.number, { color: numberColor }]}>{format(date, 'd')}</Text>
            </View>
            <View style={[styles.dot, loggedDates.has(key) && styles.dotOn]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: 4, flex: 1 },
  weekday: { fontSize: 11, lineHeight: 14, fontWeight: '600', color: C.muted },
  weekdayToday: { color: C.ink, fontWeight: '800' },
  circle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodRecorded: { backgroundColor: C.period },
  periodEstimated: { borderWidth: 1.5, borderColor: C.period, borderStyle: 'dashed' },
  fertile: { backgroundColor: C.fertileSoft },
  ovulation: { backgroundColor: C.fertileSoft, borderWidth: 1.5, borderColor: C.fertile },
  todayRing: { borderWidth: 2, borderColor: C.plum, borderStyle: 'solid' },
  number: { fontSize: 15, lineHeight: 19, fontWeight: '700' },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: 'transparent' },
  dotOn: { backgroundColor: C.plum },
});
