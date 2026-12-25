import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { SymbolView } from 'expo-symbols';
import { format } from 'date-fns';

import { CalendarLegend, MonthCalendar } from '@/components/cycle/MonthCalendar';
import { Body, CycleHeader, Disclaimer, EstimateTag, Panel, cycleStyles } from '@/components/cycle/CycleUI';
import { Button, LoadingState, Screen, Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import { PHASE_META } from '@/content/cycle/phases';
import { getDayLog } from '@/features/cycle/api';
import { cycleKeys, useCycleSnapshot, useCycleUserId, useSexualActivity } from '@/features/cycle/hooks';
import { logSummaryItems } from '@/features/cycle/logSummary';
import { addDaysKey, compareKeys, keyToDisplayDate } from '@/lib/cycle/dates';
import { calendarKindExplanation, calendarKindLabel, phaseForDate } from '@/lib/cycle/engine';
import { assessPregnancyAwareness } from '@/lib/cycle/pregnancyAwareness';

export default function CycleCalendarScreen() {
  const router = useRouter();
  const userId = useCycleUserId();
  const { data: s } = useCycleSnapshot();
  const sexualEntries = useSexualActivity(!!s?.profile?.sexual_log_enabled);
  const [month, setMonth] = useState(() => new Date());
  const [selected, setSelected] = useState<string | null>(null);

  const day = selected ?? s?.today ?? '';
  const recentLog = s?.recentDayLogs.find((l) => l.log_date === day);
  const olderLog = useQuery({
    queryKey: cycleKeys.scoped(userId ?? 'anon', 'day', day),
    queryFn: () => getDayLog(userId!, day),
    enabled: !!userId && !!s && !recentLog && !!day && day <= s.today,
  });

  if (!s) {
    return (
      <Screen>
        <CycleHeader title="Calendar" showBack={false} />
        <LoadingState label="Loading calendar…" />
      </Screen>
    );
  }

  const info = s.calendar.get(day);
  const loggedDates = new Set(s.recentDayLogs.map((d) => d.log_date));
  const intimacyDates = new Set((sexualEntries.data ?? []).map((e) => e.activity_date));
  const awareness = s.profile?.sexual_log_enabled
    ? assessPregnancyAwareness({
        entries: sexualEntries.data ?? [],
        lastPeriodStart: s.latestPeriod?.start_date ?? null,
        prediction: s.prediction,
        today: s.today,
      })
    : null;
  const isFuture = day > s.today;
  const items = logSummaryItems(recentLog ?? olderLog.data);
  const dayPhase = s.prediction ? phaseForDate(s.prediction, day, s.latestPeriod?.end_date ?? null) : null;
  const periodLength = s.prediction?.periodLength ?? 5;
  const periodHere = s.periods.find(
    (p) =>
      compareKeys(p.start_date, day) <= 0 &&
      compareKeys(day, p.end_date ?? addDaysKey(p.start_date, periodLength - 1)) <= 0
  );

  const jumpToday = () => {
    setMonth(new Date());
    setSelected(s.today);
  };

  return (
    <Screen contentStyle={cycleStyles.content}>
      <CycleHeader title="Calendar" subtitle="Tap a day to see or edit what you logged." showBack={false} />

      <View style={styles.actions}>
        <Pressable onPress={jumpToday} accessibilityRole="button" style={({ pressed }) => [styles.pill, pressed && styles.pressed]}>
          <Text style={styles.pillText}>Today</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push('/cycle/history')}
          accessibilityRole="button"
          style={({ pressed }) => [styles.pill, styles.pillStrong, pressed && styles.pressed]}
        >
          <SymbolView name={{ ios: 'pencil', android: 'edit', web: 'edit' }} tintColor={C.white} size={12} />
          <Text style={[styles.pillText, { color: C.white }]}>Edit period dates</Text>
        </Pressable>
      </View>

      <MonthCalendar
        month={month}
        onMonthChange={setMonth}
        days={s.calendar}
        selectedDate={day}
        onSelectDate={setSelected}
        today={s.today}
        loggedDates={loggedDates}
        intimacyDates={intimacyDates}
        suggestedTestDate={awareness?.suggestedTestDate ?? null}
        safeRange={
          s.prediction
            ? { start: s.prediction.basedOnCycleStart, end: addDaysKey(s.prediction.nextPeriodStart, -1) }
            : null
        }
      />
      <CalendarLegend showTestDate={!!awareness?.suggestedTestDate} />

      {/* Selected day summary */}
      <Panel style={styles.summary}>
        <View style={styles.summaryHead}>
          <View style={styles.flex}>
            <Text style={styles.summaryDate}>
              {format(keyToDisplayDate(day), 'EEEE d MMMM')}
              {day === s.today ? ' · Today' : ''}
            </Text>
            {dayPhase && !dayPhase.isLate ? (
              <Text style={styles.summarySub}>
                Cycle day {dayPhase.cycleDay}
                {dayPhase.phase ? ` · ${PHASE_META[dayPhase.phase].name}` : ''}
              </Text>
            ) : null}
          </View>
          {info ? <EstimateTag recorded={info.recorded} /> : null}
        </View>

        {info ? (
          <>
            <Text style={styles.kind}>{calendarKindLabel(info.kind)}</Text>
            <Body>{calendarKindExplanation(info.kind)}</Body>
          </>
        ) : null}

        {day === awareness?.suggestedTestDate ? (
          <View style={styles.testNote}>
            <Text style={styles.testTitle}>Suggested pregnancy test day</Text>
            <Body>A home pregnancy test is most informative from this date, based on sex logged since your last period.</Body>
          </View>
        ) : null}

        {items.length ? (
          <View style={styles.items}>
            {items.map((item) => (
              <View key={item.key} style={styles.item}>
                <Text style={styles.itemLabel}>{item.label}</Text>
                <Text style={styles.itemValue}>{item.value}</Text>
              </View>
            ))}
          </View>
        ) : !isFuture ? (
          <Text style={cycleStyles.muted}>Nothing logged for this day.</Text>
        ) : null}

        {!isFuture ? (
          <View style={styles.buttons}>
            <Button title={items.length ? 'Edit log' : 'Log this day'} onPress={() => router.push(`/cycle/day/${day}`)} />
            {periodHere ? (
              <Button
                title="Edit this period"
                variant="outline"
                onPress={() => router.push(`/cycle/log-period?id=${periodHere.id}`)}
              />
            ) : (
              <Button
                title="My period started this day"
                variant="outline"
                onPress={() => router.push(`/cycle/log-period?start=${day}`)}
              />
            )}
          </View>
        ) : (
          <Text style={cycleStyles.muted}>Future days show estimates only. You can log once the day arrives.</Text>
        )}
      </Panel>

      <Disclaimer />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.85 },
  actions: { flexDirection: 'row', gap: 8 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.white,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  pillStrong: { backgroundColor: C.plum, borderColor: C.plum },
  pillText: { fontSize: 13, lineHeight: 17, fontWeight: '700', color: C.ink },
  summary: { gap: 10 },
  summaryHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  summaryDate: { fontSize: 17, lineHeight: 22, fontWeight: '800', color: C.ink },
  summarySub: { fontSize: 12, lineHeight: 16, color: C.muted, marginTop: 2 },
  kind: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: C.ink },
  testNote: { backgroundColor: C.plumSoft, borderRadius: 12, padding: 10, gap: 4 },
  testTitle: { fontSize: 13, lineHeight: 17, fontWeight: '800', color: C.plum },
  items: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  item: { backgroundColor: '#FBF7F8', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8, minWidth: '30%' },
  itemLabel: { fontSize: 11, lineHeight: 14, color: C.muted, fontWeight: '600' },
  itemValue: { fontSize: 13, lineHeight: 17, color: C.ink, fontWeight: '700' },
  buttons: { gap: 8 },
});
