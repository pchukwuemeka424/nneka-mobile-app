import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { format } from 'date-fns';

import {
  Body,
  Bullets,
  CycleHeader,
  Disclaimer,
  InsightCard,
  NavRow,
  Panel,
  SectionTitle,
  cycleStyles,
} from '@/components/cycle/CycleUI';
import { Badge, Button, HeroBanner, LoadingState, Screen, Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import { spacing } from '@/constants/theme';
import { PHASE_META } from '@/content/cycle/phases';
import { symptomLabel } from '@/content/cycle/symptoms';
import { useCycleSnapshot } from '@/features/cycle/hooks';
import { periodRecordsFrom, type BaselineHistoryEntry, type CycleSnapshot } from '@/features/cycle/snapshot';
import { reminderPrefsFrom } from '@/features/cycle/sync';
import { keyToDisplayDate } from '@/lib/cycle/dates';
import { deriveCycles, type CyclePhase } from '@/lib/cycle/engine';
import { phaseOnDate } from '@/lib/cycle/expectations';
import { planCycleReminders, REMINDER_CATEGORY_LABELS } from '@/lib/cycle/reminders';

const PHASE_ORDER: CyclePhase[] = ['menstrual', 'follicular', 'ovulatory', 'luteal'];

type PhasePattern = { phase: CyclePhase; symptoms: string[]; mood: number | null; logs: number };

/** Most-logged symptoms and average mood per phase, from the user's own recent logs. */
function phasePatterns(s: CycleSnapshot): PhasePattern[] {
  if (!s.prediction) return [];
  const starts = s.periods.map((p) => p.start_date);
  const acc = new Map<CyclePhase, { counts: Map<string, number>; moods: number[]; logs: number }>();
  for (const log of s.recentDayLogs) {
    const info = phaseOnDate(log.log_date, starts, s.prediction);
    if (!info) continue;
    const entry = acc.get(info.phase) ?? { counts: new Map<string, number>(), moods: [] as number[], logs: 0 };
    entry.logs += 1;
    for (const sym of log.symptoms) entry.counts.set(sym.symptom_code, (entry.counts.get(sym.symptom_code) ?? 0) + 1);
    if (log.mood != null) entry.moods.push(log.mood);
    acc.set(info.phase, entry);
  }
  return PHASE_ORDER.flatMap((phase) => {
    const e = acc.get(phase);
    if (!e) return [];
    const symptoms = [...e.counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([code]) => symptomLabel(code));
    const mood = e.moods.length ? Math.round((e.moods.reduce((a, b) => a + b, 0) / e.moods.length) * 10) / 10 : null;
    return [{ phase, symptoms, mood, logs: e.logs }];
  });
}

function LengthChart({ cycles, baseline }: { cycles: { label: string; length: number; flagged: boolean }[]; baseline: number }) {
  const width = 320;
  const height = 160;
  const pad = 24;
  const max = Math.max(baseline + 7, ...cycles.map((c) => c.length));
  const min = Math.max(0, Math.min(baseline - 10, ...cycles.map((c) => c.length)) - 3);
  const y = (v: number) => height - pad - ((v - min) / (max - min)) * (height - pad * 2);
  const barW = Math.min(28, (width - pad * 2) / Math.max(cycles.length, 1) - 6);
  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} accessibilityLabel="Cycle length chart">
      <Line x1={pad} x2={width - 4} y1={y(baseline)} y2={y(baseline)} stroke={C.plum} strokeDasharray="4 4" strokeWidth={1.5} />
      <SvgText x={width - 4} y={y(baseline) - 4} fontSize={10} fill={C.plum} textAnchor="end">
        Baseline {baseline}d
      </SvgText>
      {cycles.map((c, i) => {
        const x = pad + i * (barW + 6);
        return (
          <Rect
            key={c.label}
            x={x}
            y={y(c.length)}
            width={barW}
            height={height - pad - y(c.length)}
            rx={6}
            fill={c.flagged ? C.faint : C.period}
          />
        );
      })}
      {cycles.map((c, i) => (
        <SvgText key={`${c.label}-t`} x={pad + i * (barW + 6) + barW / 2} y={height - 8} fontSize={9} fill={C.muted} textAnchor="middle">
          {c.length}
        </SvgText>
      ))}
    </Svg>
  );
}

export default function CycleInsightsScreen() {
  const router = useRouter();
  const { data: s } = useCycleSnapshot();

  const upcoming = useMemo(() => {
    if (!s?.prediction) return [];
    return planCycleReminders({
      prediction: s.prediction,
      today: s.today,
      prefs: { ...reminderPrefsFrom(s.prefs, s.timezone), showSensitivePreviews: true },
      periodInProgressSince: s.periodInProgress ? s.latestPeriod?.start_date : null,
      recurringPmsLabels: s.pms.recurring.map((r) => r.label),
    }).slice(0, 3);
  }, [s]);
  const patterns = useMemo(() => (s ? phasePatterns(s) : []), [s]);

  if (!s) {
    return (
      <Screen>
        <CycleHeader title="Insights" showBack={false} />
        <LoadingState />
      </Screen>
    );
  }
  const p = s.prediction;
  const cycles = deriveCycles(periodRecordsFrom(s.periods), p?.baselineLength).filter((c) => c.length != null);
  const chart = cycles.slice(-8).map((c) => ({
    label: c.startDate,
    length: c.length!,
    flagged: c.isDataError || c.isOutlier,
  }));
  const history = Array.isArray(s.profile?.baseline_history)
    ? (s.profile!.baseline_history as unknown as BaselineHistoryEntry[])
    : [];

  return (
    <Screen contentStyle={cycleStyles.content}>
      <CycleHeader title="Insights" showBack={false} />
      <HeroBanner
        eyebrow="Your typical cycle"
        title={p ? `${Math.round(p.baselineLength)} days` : 'Not enough data yet'}
        subtitle={`${cycles.length} complete cycle${cycles.length === 1 ? '' : 's'} recorded. Patterns get clearer as you log.`}
        icon={{ ios: 'chart.line.uptrend.xyaxis', android: 'insights' }}
      >
        {p ? <Badge onDark label={`${p.confidence} confidence`} icon={{ ios: 'checkmark.seal', android: 'verified' }} /> : null}
        {p?.isIrregular ? <Badge onDark dashed label="Irregular" /> : null}
      </HeroBanner>

      {s.pmsHeadsUp ? (
        <InsightCard
          icon="heart.text.square"
          androidIcon="monitor_heart"
          title={s.pmsHeadsUp.title}
          body={s.pmsHeadsUp.body}
          onPress={() => router.push('/cycle/symptoms')}
        />
      ) : null}
      {s.pms.flags.map((f) => (
        <InsightCard
          key={f.code}
          icon="stethoscope"
          androidIcon="medical_services"
          title={f.title}
          body={f.message}
        />
      ))}

      {!p ? (
        <Panel>
          <Body>Log your periods to see insights about your cycle.</Body>
        </Panel>
      ) : (
        <>
          <View style={styles.grid}>
            <Panel style={styles.metric}>
              <Text style={styles.metricLabel}>Baseline cycle</Text>
              <Text style={styles.metricValue}>{p.baselineLength} days</Text>
              <Text style={styles.metricHint}>Your established pattern</Text>
            </Panel>
            <Panel style={styles.metric}>
              <Text style={styles.metricLabel}>Current estimate</Text>
              <Text style={styles.metricValue}>{p.adaptiveLength} days</Text>
              <Text style={styles.metricHint}>From recent cycles</Text>
            </Panel>
            <Panel style={styles.metric}>
              <Text style={styles.metricLabel}>Period length</Text>
              <Text style={styles.metricValue}>{p.periodLength} days</Text>
              <Text style={styles.metricHint}>Estimated</Text>
            </Panel>
            <Panel style={styles.metric}>
              <Text style={styles.metricLabel}>Variation</Text>
              <Text style={styles.metricValue}>
                {p.variability.range != null ? `${p.variability.range} days` : '—'}
              </Text>
              <Text style={styles.metricHint}>
                {p.variability.min != null ? `${p.variability.min}–${p.variability.max} day cycles` : 'Need more cycles'}
              </Text>
            </Panel>
          </View>

          <SectionTitle icon={{ ios: 'circle.hexagongrid.fill', android: 'donut_large' }} tone="rose">Your patterns by phase</SectionTitle>
          <Panel>
            {patterns.some((x) => x.symptoms.length || x.mood != null) ? (
              patterns.map((x, i) => (
                <View key={x.phase} style={[styles.patternRow, i < patterns.length - 1 && styles.patternDivider]}>
                  <View style={[styles.patternDot, { backgroundColor: PHASE_META[x.phase].color }]} />
                  <View style={styles.flex}>
                    <Text style={styles.patternTitle}>{PHASE_META[x.phase].name}</Text>
                    <Text style={styles.metricHint}>
                      {x.symptoms.length ? x.symptoms.join(', ') : 'No symptoms logged'}
                      {x.mood != null ? ` · average mood ${x.mood}/5` : ''}
                    </Text>
                  </View>
                </View>
              ))
            ) : (
              <Body>Log symptoms and mood for a few weeks to see what tends to happen in each phase.</Body>
            )}
            <Text style={cycleStyles.muted}>Based on your logs from the last 90 days.</Text>
          </Panel>

          <SectionTitle icon={{ ios: 'chart.bar.fill', android: 'bar_chart' }} tone="teal">Recent cycle lengths</SectionTitle>
          <Panel>
            {chart.length ? (
              <LengthChart cycles={chart} baseline={p.baselineLength} />
            ) : (
              <Body>Log at least two periods to see cycle lengths.</Body>
            )}
            <Text style={cycleStyles.muted}>Grey bars were left out of the average (likely missed logs or unusual cycles).</Text>
          </Panel>

          <SectionTitle icon={{ ios: 'checkmark.seal.fill', android: 'verified' }} tone="green">How reliable are my predictions?</SectionTitle>
          <Panel tone={p.confidence === 'low' ? 'blush' : 'white'}>
            <Text style={styles.metricValue}>
              {p.confidence === 'high' ? 'High' : p.confidence === 'medium' ? 'Medium' : 'Low'} confidence
            </Text>
            <Body>
              Predictions use your recorded cycles, with recent cycles counting more. A single early or late period
              is recorded but does not change your baseline. If several cycles in a row are longer or shorter,
              your baseline moves gradually.
            </Body>
            {p.reliabilityNotes.length ? <Bullets items={p.reliabilityNotes} /> : null}
            {p.isIrregular ? (
              <Body>
                Irregular cycles can happen for many reasons. If your cycles keep varying a lot, a doctor can check
                what might be going on.
              </Body>
            ) : null}
          </Panel>

          {history.length ? (
            <>
              <SectionTitle icon={{ ios: 'arrow.triangle.2.circlepath', android: 'sync' }} tone="teal">Baseline changes</SectionTitle>
              <Panel>
                {history
                  .slice()
                  .reverse()
                  .map((h) => (
                    <Text key={`${h.at}-${h.to}`} style={styles.historyRow}>
                      {format(new Date(h.at), 'd MMM yyyy')}: {h.from} → {h.to} days (
                      {h.reason === 'established_from_history'
                        ? 'learned from your logs'
                        : h.reason === 'consistent_longer_cycles'
                          ? 'several longer cycles in a row'
                          : 'several shorter cycles in a row'}
                      )
                    </Text>
                  ))}
              </Panel>
            </>
          ) : null}

          <SectionTitle icon={{ ios: 'calendar', android: 'calendar_today' }} tone="rose">Estimated this cycle</SectionTitle>
          <Panel>
            <Text style={styles.historyRow}>Next period: {format(keyToDisplayDate(p.nextPeriodStart), 'EEE d MMM')}</Text>
            <Text style={styles.historyRow}>Estimated ovulation: {format(keyToDisplayDate(p.ovulationDate), 'EEE d MMM')}</Text>
            <Text style={styles.historyRow}>
              Fertile window: {format(keyToDisplayDate(p.fertileStart), 'd MMM')} – {format(keyToDisplayDate(p.fertileEnd), 'd MMM')}
            </Text>
            <Body>Calendar estimates cannot confirm ovulation and are not a reliable way to avoid pregnancy.</Body>
          </Panel>
        </>
      )}

      <SectionTitle icon={{ ios: 'bell.badge.fill', android: 'notifications_active' }} tone="plum">Upcoming reminders</SectionTitle>
      <Panel>
        {upcoming.length > 0 ? (
          upcoming.map((r) => (
            <View key={r.key} style={styles.reminderRow}>
              <Text style={styles.reminderDate}>{format(keyToDisplayDate(r.date), 'd MMM')}</Text>
              <View style={styles.flex}>
                <Text style={styles.reminderTitle}>{r.title}</Text>
                <Text style={styles.metricHint}>{REMINDER_CATEGORY_LABELS[r.category]}</Text>
              </View>
            </View>
          ))
        ) : (
          <Text style={cycleStyles.muted}>No reminders scheduled in the next few days.</Text>
        )}
        <Button title="Notification settings" variant="outline" onPress={() => router.push('/cycle/settings')} />
      </Panel>

      <SectionTitle icon={{ ios: 'ellipsis.circle.fill', android: 'more_horiz' }} tone="neutral">More</SectionTitle>
      <Panel>
        <NavRow title="Health reports" subtitle="3- and 6-month summaries to share" href="/cycle/reports" icon="doc.text" androidIcon="description" />
        <NavRow title="Cycle history" subtitle="Past cycles and corrections" href="/cycle/history" icon="clock.arrow.circlepath" androidIcon="history" />
        <NavRow title="Premenstrual Syndrome & symptoms" subtitle="Patterns across cycles" href="/cycle/symptoms" icon="heart.text.square" androidIcon="monitor_heart" />
        <NavRow title="Mood diary" subtitle="Emotional wellbeing" href="/cycle/mood" icon="face.smiling" androidIcon="mood" />
        <NavRow title="Sexual activity" subtitle="Private, encrypted log" href="/cycle/intimacy" icon="lock.shield" androidIcon="lock" last />
      </Panel>

      <Disclaimer />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  patternRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 6 },
  patternDivider: { borderBottomWidth: 1, borderBottomColor: C.border },
  patternDot: { width: 10, height: 10, borderRadius: 5, marginTop: 5 },
  patternTitle: { fontSize: 14, fontWeight: '700', color: C.ink },
  reminderRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'center', paddingVertical: 4 },
  reminderDate: { width: 56, fontSize: 13, fontWeight: '700', color: C.plum },
  reminderTitle: { fontSize: 14, fontWeight: '600', color: C.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  metric: { width: '48%', flexGrow: 1, gap: 2 },
  metricLabel: { fontSize: 12, fontWeight: '600', color: C.muted },
  metricValue: { fontSize: 20, fontWeight: '700', color: C.ink },
  metricHint: { fontSize: 12, color: C.muted },
  historyRow: { fontSize: 14, color: C.ink, lineHeight: 21 },
});
