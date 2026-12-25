/**
 * Recorded period history with derived cycle lengths and a change log of
 * corrections. History is never silently rewritten.
 */

import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';

import { Body, CycleHeader, Disclaimer, Panel, SectionTitle, cycleStyles } from '@/components/cycle/CycleUI';
import { Button, HeroBanner, LoadingState, Screen, Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import { listPeriodRevisions } from '@/features/cycle/api';
import { cycleKeys, useCycleSnapshot, useCycleUserId } from '@/features/cycle/hooks';
import { periodRecordsFrom } from '@/features/cycle/snapshot';
import { diffDays, keyToDisplayDate } from '@/lib/cycle/dates';
import { deriveCycles } from '@/lib/cycle/engine';

const fmt = (key: string | null) => (key ? format(keyToDisplayDate(key), 'd MMM yyyy') : '—');

export default function CycleHistoryScreen() {
  const router = useRouter();
  const userId = useCycleUserId();
  const { data: s } = useCycleSnapshot();
  const revisions = useQuery({
    queryKey: cycleKeys.scoped(userId ?? 'anon', 'revisions'),
    queryFn: () => listPeriodRevisions(userId!),
    enabled: !!userId,
  });

  if (!s) {
    return (
      <Screen>
        <CycleHeader title="Period history" />
        <LoadingState />
      </Screen>
    );
  }

  const cycles = deriveCycles(periodRecordsFrom(s.periods), s.prediction?.baselineLength);
  const byStart = new Map(cycles.map((c) => [c.startDate, c]));
  const periods = [...s.periods].sort((a, b) => b.start_date.localeCompare(a.start_date));

  return (
    <Screen contentStyle={cycleStyles.content}>
      <CycleHeader title="Period history" />
      <HeroBanner
        eyebrow={periods[0] ? `Last started ${fmt(periods[0].start_date)}` : 'Nothing recorded yet'}
        title={`${periods.length} recorded period${periods.length === 1 ? '' : 's'}`}
        subtitle="Tap a period to correct it. Changes are kept in your change log."
        icon={{ ios: 'drop.fill', android: 'water_drop' }}
      />
      <Button title="Add a past period" variant="outline" onPress={() => router.push('/cycle/log-period?start=' + s.today)} />

      {periods.length === 0 ? (
        <Panel>
          <Body>No periods recorded yet.</Body>
        </Panel>
      ) : (
        periods.map((p) => {
          const c = byStart.get(p.start_date);
          const bleed = p.end_date ? diffDays(p.start_date, p.end_date) + 1 : null;
          return (
            <Panel key={p.id} onPress={() => router.push(`/cycle/log-period?id=${p.id}`)} accessibilityLabel={`Period starting ${fmt(p.start_date)}`}>
              <View style={[cycleStyles.row, { justifyContent: 'space-between' }]}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: C.ink }}>{fmt(p.start_date)}</Text>
                {p.source === 'corrected' ? <Text style={cycleStyles.muted}>Corrected</Text> : null}
              </View>
              <Text style={cycleStyles.muted}>
                {bleed ? `Bled ${bleed} day${bleed === 1 ? '' : 's'}` : 'End not logged'}
                {c?.length != null ? ` · cycle ${c.length} days` : ' · current cycle'}
                {c?.isDataError ? ' · check dates' : c?.isOutlier ? ' · unusual (not used in average)' : ''}
              </Text>
            </Panel>
          );
        })
      )}

      <SectionTitle icon={{ ios: 'clock.arrow.circlepath', android: 'history' }} tone="neutral">Change log</SectionTitle>
      {revisions.data?.length ? (
        <Panel>
          {revisions.data.slice(0, 20).map((r) => (
            <Text key={r.id} style={cycleStyles.muted}>
              {format(new Date(r.changed_at), 'd MMM yyyy')}:{' '}
              {r.operation === 'soft_delete'
                ? `removed period ${fmt(r.old_start_date)}`
                : r.operation === 'restore'
                  ? `restored period ${fmt(r.new_start_date)}`
                  : `changed ${fmt(r.old_start_date)}–${fmt(r.old_end_date)} to ${fmt(r.new_start_date)}–${fmt(r.new_end_date)}`}
            </Text>
          ))}
        </Panel>
      ) : (
        <Panel>
          <Body>No corrections yet.</Body>
        </Panel>
      )}
      <Disclaimer />
    </Screen>
  );
}
