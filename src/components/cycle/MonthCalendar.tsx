import { useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SymbolView } from 'expo-symbols';
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subDays,
} from 'date-fns';

import { Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import { spacing } from '@/constants/theme';
import { calendarKindLabel, type CalendarDay } from '@/lib/cycle/engine';
import { keyToDisplayDate, localDateKey } from '@/lib/cycle/dates';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Smooth rotating halo ring around today's date cell. */
function TodaySpinner({ color }: { color: string }) {
  const spin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let anim: Animated.CompositeAnimation | null = null;
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduced) => {
        if (!active || reduced) return;
        anim = Animated.loop(
          Animated.timing(spin, {
            toValue: 1,
            duration: 2400,
            easing: Easing.linear,
            useNativeDriver: true,
          })
        );
        anim.start();
      });
    return () => {
      active = false;
      anim?.stop();
    };
  }, [spin]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.todaySpinner,
        {
          borderTopColor: color,
          borderRightColor: color,
          borderBottomColor: 'rgba(240, 90, 126, 0.16)',
          borderLeftColor: 'rgba(240, 90, 126, 0.16)',
          transform: [{ rotate }],
        },
      ]}
    />
  );
}

type Props = {
  month: Date;
  onMonthChange: (next: Date) => void;
  days: Map<string, CalendarDay>;
  selectedDate: string | null;
  onSelectDate: (dateKey: string) => void;
  today: string;
  /** Dates with a daily log (shows a small dot). */
  loggedDates?: Set<string>;
  /** Dates with a private sexual-activity entry (shows a subtle heart). */
  intimacyDates?: Set<string>;
  /** Earliest informative pregnancy-test date from pregnancy awareness. */
  suggestedTestDate?: string | null;
  /** Current cycle (start to day before next period); unmarked days inside it are labelled "Safe". */
  safeRange?: { start: string; end: string } | null;
  /** When viewing the current month, start from today instead of showing past dates. Defaults to true. */
  startFromToday?: boolean;
  style?: StyleProp<ViewStyle>;
};

type DayLook = {
  cell?: ViewStyle;
  text: { color: string; fontWeight: '600' | '700' };
  accent: string;
  tag: string;
  solid?: boolean;
  heart?: boolean;
};

/** Flo-inspired minimal calendar styling: solid recorded period, dotted estimates, solid fertile & ovulation. */
function dayStyle(day: CalendarDay | undefined): DayLook | null {
  switch (day?.kind) {
    case 'period_recorded':
      return {
        cell: { backgroundColor: C.period },
        text: { color: C.white, fontWeight: '700' },
        accent: C.period,
        tag: 'Period',
        solid: true,
      };
    case 'period_estimated':
      return {
        cell: {
          backgroundColor: C.periodSoft,
          borderWidth: 1.8,
          borderColor: C.periodEstimated,
          borderStyle: 'dotted',
        },
        text: { color: C.periodEstimated, fontWeight: '600' },
        accent: C.periodEstimated,
        tag: 'Period',
      };
    case 'ovulation_estimated':
      return {
        cell: { backgroundColor: C.ovulation },
        text: { color: C.white, fontWeight: '700' },
        accent: C.ovulation,
        tag: 'Ovulation',
        solid: true,
        heart: true,
      };
    case 'fertile_estimated':
      return {
        cell: { backgroundColor: C.fertile },
        text: { color: C.white, fontWeight: '700' },
        accent: C.fertile,
        tag: 'Fertile',
        solid: true,
      };
    default:
      return null;
  }
}

/** A single day rendered exactly like the calendar, for keys and explanations. */
export function DaySample({
  kind,
  day = 5,
  size = 28,
}: {
  kind: CalendarDay['kind'];
  day?: number;
  size?: number;
}) {
  const look = dayStyle({ kind } as CalendarDay);
  return (
    <View
      style={[
        { width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' },
        look?.cell,
      ]}
    >
      <Text style={[styles.dayNum, { fontSize: size * 0.45, lineHeight: size * 0.6 }, look?.text]}>
        {day}
      </Text>
      {look?.heart ? (
        <View style={styles.heartBadgeSmall} pointerEvents="none">
          <SymbolView
            name={{ ios: 'heart.fill', android: 'favorite', web: 'favorite' }}
            tintColor={C.ovulation}
            size={8}
          />
        </View>
      ) : null}
    </View>
  );
}

/** Legend swatches matching the calendar cell styles. */
export const LEGEND_SWATCH = {
  periodRecorded: { backgroundColor: C.period },
  periodEstimated: {
    backgroundColor: C.periodSoft,
    borderWidth: 1.8,
    borderColor: C.periodEstimated,
    borderStyle: 'dotted' as const,
  },
  fertile: { backgroundColor: C.fertile },
  ovulation: { backgroundColor: C.ovulation },
  noPeriod: { backgroundColor: C.white, borderWidth: 1, borderColor: C.border },
  testSuggested: {
    backgroundColor: C.plumSoft,
    borderWidth: 1.8,
    borderColor: C.plum,
    borderStyle: 'dashed' as const,
  },
} satisfies Record<string, ViewStyle>;

export function CalendarLegend({ showTestDate = false }: { showTestDate?: boolean } = {}) {
  const items = [
    { label: 'Period (recorded)', style: LEGEND_SWATCH.periodRecorded },
    { label: 'Period (estimated)', style: LEGEND_SWATCH.periodEstimated },
    { label: 'Fertile window (estimated)', style: LEGEND_SWATCH.fertile },
    { label: 'Ovulation (estimated)', style: LEGEND_SWATCH.ovulation },
    { label: 'Safe (estimate only, not contraception)', style: LEGEND_SWATCH.noPeriod },
    ...(showTestDate ? [{ label: 'Suggested test date', style: LEGEND_SWATCH.testSuggested }] : []),
  ];
  return (
    <View style={styles.legend}>
      {items.map((i) => (
        <View key={i.label} style={styles.legendItem}>
          <View style={[styles.legendSwatch, i.style]} />
          <Text style={styles.legendLabel}>{i.label}</Text>
        </View>
      ))}
    </View>
  );
}

export function MonthCalendar({
  month,
  onMonthChange,
  days,
  selectedDate,
  onSelectDate,
  today,
  loggedDates,
  intimacyDates,
  suggestedTestDate,
  safeRange,
  startFromToday = true,
  style,
}: Props) {
  const monthStart = startOfMonth(month);
  const todayDate = keyToDisplayDate(today);
  const isCurrentMonth = isSameMonth(monthStart, todayDate);
  const hidePast = startFromToday && isCurrentMonth;
  // Always render 5 weeks (35 days) for a consistent default calendar height.
  const gridStart = hidePast ? startOfWeek(todayDate) : startOfWeek(monthStart);
  const gridEnd = addDays(gridStart, 34);
  const grid = eachDayOfInterval({ start: gridStart, end: gridEnd });

  return (
    <View style={[styles.wrap, style]}>
      <View style={styles.header}>
        <Pressable
          onPress={() => onMonthChange(addMonths(month, -1))}
          hitSlop={10}
          style={({ pressed }) => [styles.navHit, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Previous month"
        >
          <SymbolView
            name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }}
            tintColor={C.purple}
            size={20}
          />
        </Pressable>
        <Text style={styles.monthTitle} accessibilityRole="header">
          {format(month, 'MMMM, yyyy')}
        </Text>
        <Pressable
          onPress={() => onMonthChange(addMonths(month, 1))}
          hitSlop={10}
          style={({ pressed }) => [styles.navHit, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Next month"
        >
          <SymbolView
            name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
            tintColor={C.purple}
            size={20}
          />
        </Pressable>
      </View>

      <View style={styles.weekRow}>
        {WEEKDAYS.map((label) => (
          <Text key={label} style={styles.weekday}>
            {label}
          </Text>
        ))}
      </View>

      <View style={styles.grid}>
        {grid.map((date) => {
          const key = localDateKey(date);
          if (hidePast && key < today) {
            return <View key={key} style={styles.cellSlot} />;
          }
          const inMonth = isSameMonth(date, monthStart);
          // In the forward-path view every day is "active" so predictions beyond this month still show.
          const active = hidePast || inMonth;
          const info = active ? days.get(key) : undefined;
          const look = dayStyle(info);
          const selected = selectedDate === key;
          const isToday = key === today;
          const logged = active && loggedDates?.has(key);
          const hasIntimacy = active && intimacyDates?.has(key);
          const isSuggestedTest = active && suggestedTestDate === key;

          const prevKind = days.get(localDateKey(subDays(date, 1)))?.kind;
          const isExpectedPeriodStart =
            info?.kind === 'period_estimated' &&
            prevKind !== 'period_estimated' &&
            prevKind !== 'period_recorded';
          const isSafe =
            active && !look && !!safeRange && key >= safeRange.start && key <= safeRange.end;
          const dayTag = isExpectedPeriodStart
            ? 'Expected Start'
            : (look?.tag ?? (isSuggestedTest ? 'Test' : isSafe ? 'Safe' : null));
          const dayTagColor = look?.accent ?? (isSuggestedTest ? C.plum : C.muted);

          return (
            <View key={key} style={styles.cellSlot}>
              {isToday && active ? <Text style={styles.todayTag}>TODAY</Text> : null}
              <View style={styles.dayWrap}>
                {isToday && active ? <TodaySpinner color={look?.accent ?? C.period} /> : null}
                <Pressable
                  disabled={!active}
                  onPress={() => onSelectDate(key)}
                  style={({ pressed }) => [
                    styles.day,
                    look?.cell,
                    isSuggestedTest && styles.daySuggestedTest,
                    selected && styles.daySelected,
                    pressed && active && styles.pressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${format(date, 'EEEE d MMMM')}${info ? `, ${calendarKindLabel(info.kind)}` : ''}${isToday ? ', today' : ''}${logged ? ', has a log' : ''}${hasIntimacy ? ', sexual activity logged' : ''}${isSuggestedTest ? ', suggested pregnancy test date' : ''}`}
                >
                  <Text
                    style={[
                      styles.dayNum,
                      !inMonth && styles.dayNumOutside,
                      look?.text,
                      isToday && !look && styles.dayNumToday,
                    ]}
                  >
                    {format(date, 'd')}
                  </Text>
                  {look?.heart ? (
                    <View style={styles.heartBadge} pointerEvents="none">
                      <SymbolView
                        name={{ ios: 'heart.fill', android: 'favorite', web: 'favorite' }}
                        tintColor={C.ovulation}
                        size={9}
                      />
                    </View>
                  ) : null}
                  {hasIntimacy ? (
                    <View style={styles.intimacyBadge} pointerEvents="none">
                      <SymbolView
                        name={{ ios: 'heart.fill', android: 'favorite', web: 'favorite' }}
                        tintColor={look?.solid ? C.white : C.burgundy}
                        size={8}
                      />
                    </View>
                  ) : null}
                  {logged ? (
                    <View
                      style={[
                        styles.logDot,
                        look?.solid
                          ? { backgroundColor: C.white }
                          : { backgroundColor: look?.accent ?? C.period },
                      ]}
                    />
                  ) : null}
                </Pressable>
              </View>
              <Text
                style={[styles.dayTag, { color: dayTagColor }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.6}
              >
                {dayTag ?? ' '}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: C.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  monthTitle: { fontSize: 16, fontWeight: '600', color: C.ink },
  navHit: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  weekRow: { flexDirection: 'row', marginBottom: 2 },
  weekday: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '500', color: C.muted },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cellSlot: {
    width: `${100 / 7}%`,
    height: 56,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 0,
  },
  dayTag: {
    fontSize: 8,
    lineHeight: 10,
    fontWeight: '700',
    marginTop: 1,
    paddingHorizontal: 2,
    textAlign: 'center',
  },
  todayTag: {
    position: 'absolute',
    top: 0,
    fontSize: 8,
    lineHeight: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
    color: C.ink,
  },
  dayWrap: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  day: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  todaySpinner: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.8,
  },
  daySelected: { borderWidth: 2, borderColor: C.selectedRing, borderStyle: 'solid' },
  daySuggestedTest: { borderWidth: 1.8, borderColor: C.plum, borderStyle: 'dashed' },
  intimacyBadge: { position: 'absolute', top: 3, left: 3 },
  dayNum: { fontSize: 15, fontWeight: '500', color: C.ink },
  dayNumOutside: { color: '#D3C7CE' },
  dayNumToday: { color: C.period, fontWeight: '700' },
  logDot: { position: 'absolute', bottom: 3, width: 4, height: 4, borderRadius: 2 },
  heartBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heartBadgeSmall: {
    position: 'absolute',
    top: -3,
    right: -3,
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendSwatch: { width: 14, height: 14, borderRadius: 7 },
  legendLabel: { fontSize: 12, color: C.ink },
});
