import { StyleSheet, View } from 'react-native';
import { format } from 'date-fns';

import { Bullets, cycleStyles } from '@/components/cycle/CycleUI';
import { Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import { spacing } from '@/constants/theme';
import { moodTagLabel } from '@/content/cycle/mood';
import { keyToDisplayDate } from '@/lib/cycle/dates';
import type { CycleReportSummary } from '@/lib/cycle/report';

export function ReportBody({ summary: r }: { summary: CycleReportSummary }) {
  const n = (v: number | null, unit = '') => (v == null ? '—' : `${v}${unit}`);
  return (
    <View style={{ gap: spacing.sm }}>
      <View style={styles.stats}>
        <Stat label="Periods" value={String(r.periodsLogged)} />
        <Stat label="Avg cycle" value={n(r.cycles.average, ' d')} />
        <Stat label="Avg period" value={n(r.periodDuration.average, ' d')} />
      </View>
      <View style={styles.stats}>
        <Stat label="Shortest" value={n(r.cycles.shortest, ' d')} />
        <Stat label="Longest" value={n(r.cycles.longest, ' d')} />
        <Stat label="Variation" value={n(r.cycles.variation, ' d')} />
      </View>
      {r.cycles.lengths.length ? (
        <Text style={cycleStyles.muted}>
          {r.cycles.lengths.map((c) => `${format(keyToDisplayDate(c.start), 'd MMM')}: ${c.length}d${c.atypical ? '*' : ''}`).join('  ·  ')}
        </Text>
      ) : null}
      {r.currentEstimate ? (
        <Text style={cycleStyles.muted}>
          {`Next period estimated around ${format(keyToDisplayDate(r.currentEstimate.nextPeriodStart), 'd MMM')} (${r.currentEstimate.confidence} confidence${r.currentEstimate.isIrregular ? ', irregular pattern' : ''}).`}
        </Text>
      ) : null}
      <Text style={cycleStyles.label}>Logged</Text>
      <Bullets
        items={[
          `${r.daysLogged} days logged · ${r.flow.heavyDays} heavy-flow days`,
          `Pain: average ${n(r.pain.average, '/10')}, highest ${n(r.pain.max, '/10')} (${r.pain.daysLogged} days)`,
          `Mood: average ${n(r.mood.averageMood, '/5')} · energy ${n(r.mood.averageEnergy, '/5')}`,
          ...(r.mood.topTags.length ? [`Common feelings: ${r.mood.topTags.map((t) => moodTagLabel(t.tag)).join(', ')}`] : []),
          ...(r.topSymptoms.length ? [`Top symptoms: ${r.topSymptoms.slice(0, 5).map((x) => `${x.label} (${x.days}d)`).join(', ')}`] : []),
        ]}
      />
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', gap: spacing.sm },
  stat: { flex: 1, backgroundColor: C.pageBg, borderRadius: 12, padding: spacing.sm, gap: 2 },
  statLabel: { fontSize: 12, color: C.muted, fontWeight: '600' },
  statValue: { fontSize: 16, fontWeight: '700', color: C.ink },
});
