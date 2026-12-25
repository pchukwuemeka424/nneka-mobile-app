import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';

import { Avatar, Panel, SectionHeader, TabHeader } from '@/components/doctors/dashboard';
import { ReportBody } from '@/components/cycle/ReportBody';
import { EmptyState, Icon, InfoNote, LoadingState, Screen, StatusMessage, Text } from '@/components/ui';
import { brand, tones } from '@/constants/theme';
import { useProviderDashboard } from '@/features/doctors/useProviderDashboard';
import type { CycleReportSummary } from '@/lib/cycle/report';
import { formatFriendlyDate } from '@/lib/format';

export default function ProviderPatients() {
  const { data, isLoading, isRefetching, error, refetch } = useProviderDashboard();
  const [openReport, setOpenReport] = useState<string | null>(null);

  const connections = data?.connections ?? [];
  const reports = data?.reports ?? [];

  const namesByUser = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of data?.bookings ?? []) if (b.patient_name) map.set(b.user_id, b.patient_name);
    return map;
  }, [data?.bookings]);

  const visitsByUser = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of data?.bookings ?? []) if (b.status === 'completed') map.set(b.user_id, (map.get(b.user_id) ?? 0) + 1);
    return map;
  }, [data?.bookings]);

  return (
    <Screen refreshing={isRefetching} onRefresh={() => void refetch()}>
      <TabHeader eyebrow="Doctor" title="Patients" />

      <StatusMessage kind="danger" message={error instanceof Error ? error.message : null} />

      {isLoading ? (
        <LoadingState label="Loading patients…" />
      ) : (
        <>
          <SectionHeader title={`Connected mothers${connections.length ? ` · ${connections.length}` : ''}`} />
          {connections.length === 0 ? (
            <EmptyState
              icon={{ ios: 'person.2', android: 'group' }}
              title="No connected mothers"
              description="Mothers who connect with you using your connection code show here."
            />
          ) : (
            <Panel>
              {connections.map((row, index) => {
                const name = namesByUser.get(row.mother_user_id) ?? `Patient ${index + 1}`;
                const visits = visitsByUser.get(row.mother_user_id) ?? 0;
                return (
                  <View key={row.id} style={[styles.row, index < connections.length - 1 && styles.divider]}>
                    <Avatar name={name} />
                    <View style={styles.flex}>
                      <RNText style={styles.title}>{name}</RNText>
                      <RNText style={styles.meta}>
                        Connected {formatFriendlyDate(row.created_at)}
                        {visits ? ` · ${visits} visit${visits === 1 ? '' : 's'}` : ''}
                      </RNText>
                    </View>
                    <View style={styles.activePill}>
                      <RNText style={styles.activeText}>Active</RNText>
                    </View>
                  </View>
                );
              })}
            </Panel>
          )}

          <SectionHeader title="Shared cycle reports" />
          {reports.length === 0 ? (
            <EmptyState
              icon={{ ios: 'chart.bar.doc.horizontal', android: 'insert_chart' }}
              title="No shared reports"
              description="Cycle summaries patients choose to share with you appear here."
            />
          ) : (
            <>
              <Text style={styles.caption}>
                Access ends when the patient stops sharing or the share expires.
              </Text>
              {reports.map((r) => {
                const open = openReport === r.share_id;
                const summary = r.summary as unknown as CycleReportSummary;
                const name = r.patient_name ?? 'Patient';
                return (
                  <View key={r.share_id} style={styles.reportCard}>
                    <Pressable
                      onPress={() => setOpenReport(open ? null : r.share_id)}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: open }}
                      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                    >
                      <View style={styles.reportIcon}>
                        <Icon name={{ ios: 'doc.text.fill', android: 'description' }} color={tones.teal.fg} size={18} />
                      </View>
                      <View style={styles.flex}>
                        <RNText style={styles.title}>
                          {name} · {r.period_months}-month summary
                        </RNText>
                        <RNText style={styles.meta}>
                          {formatFriendlyDate(r.range_start)} – {formatFriendlyDate(r.range_end)}
                        </RNText>
                        <RNText style={styles.meta}>Access until {formatFriendlyDate(r.expires_at)}</RNText>
                      </View>
                      <Icon
                        name={open ? { ios: 'chevron.up', android: 'expand_less' } : { ios: 'chevron.down', android: 'expand_more' }}
                        color={brand.faint}
                        size={14}
                      />
                    </Pressable>
                    {open ? (
                      <View style={styles.report}>
                        <ReportBody summary={summary} />
                        {summary.observations?.length ? (
                          <Text style={styles.body}>{summary.observations.map((o) => `• ${o.text}`).join('\n')}</Text>
                        ) : null}
                        <InfoNote>Self-reported by the patient. Not a diagnosis.</InfoNote>
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.85 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  divider: { borderBottomWidth: 1, borderBottomColor: brand.border },
  title: { fontSize: 15, fontWeight: '700', color: brand.ink },
  meta: { fontSize: 12.5, color: brand.muted, marginTop: 2 },
  caption: { fontSize: 12.5, lineHeight: 18, color: brand.muted },
  body: { fontSize: 14, lineHeight: 21, color: brand.ink },
  activePill: { backgroundColor: tones.green.bg, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  activeText: { fontSize: 11.5, fontWeight: '700', color: tones.green.fg },
  reportCard: {
    backgroundColor: brand.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: brand.border,
    paddingHorizontal: 14,
  },
  reportIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: tones.teal.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  report: { gap: 10, paddingBottom: 14 },
});
