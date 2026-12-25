/**
 * Cycle health reports: 3- and 6-month summaries from the user's own logs,
 * shareable as text or (time-limited, revocable) with a connected clinician.
 * Intimate activity is never included.
 */

import { useState } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';

import {
  Body,
  Bullets,
  Chip,
  CycleHeader,
  Disclaimer,
  ErrorText,
  Panel,
  SectionTitle,
  SuccessText,
  cycleStyles,
} from '@/components/cycle/CycleUI';
import { ReportBody } from '@/components/cycle/ReportBody';
import { SafetyActions } from '@/components/cycle/SafetyBanner';
import { appAlert, Button, HeroBanner, LoadingState, Screen, Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import { spacing } from '@/constants/theme';
import { moodTagLabel } from '@/content/cycle/mood';
import {
  createCycleReport,
  deleteCycleReport,
  listConnectedProviders,
  listCycleReports,
  listDayLogs,
  listReportShares,
  revokeReportShare,
  shareCycleReport,
} from '@/features/cycle/api';
import { cycleKeys, useCycleSnapshot, useCycleUserId } from '@/features/cycle/hooks';
import { periodRecordsFrom } from '@/features/cycle/snapshot';
import { addDaysKey, keyToDisplayDate } from '@/lib/cycle/dates';
import {
  REPORT_DISCLAIMER,
  REPORT_RANGE_DAYS,
  buildCycleReport,
  reportToText,
  type CycleReportSummary,
  type ReportMonths,
} from '@/lib/cycle/report';
import { t } from '@/lib/i18n/messages';
import { regionActions } from '@/lib/cycle/safety';
import type { CycleHealthReport, Json } from '@/types/database';

const d = (key: string) => format(keyToDisplayDate(key), 'd MMM yyyy');

export default function CycleReportsScreen() {
  const router = useRouter();
  const userId = useCycleUserId();
  const client = useQueryClient();
  const { data: s } = useCycleSnapshot();
  const [openId, setOpenId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const key = (scope: string) => cycleKeys.scoped(userId ?? 'anon', scope);
  const reports = useQuery({ queryKey: key('reports'), queryFn: () => listCycleReports(userId!), enabled: !!userId });
  const shares = useQuery({ queryKey: key('report-shares'), queryFn: () => listReportShares(userId!), enabled: !!userId });
  const providers = useQuery({ queryKey: key('providers'), queryFn: () => listConnectedProviders(userId!), enabled: !!userId });

  const refresh = () => {
    void client.invalidateQueries({ queryKey: key('reports') });
    void client.invalidateQueries({ queryKey: key('report-shares') });
  };

  const generate = useMutation({
    mutationFn: async (months: ReportMonths) => {
      const today = s!.today;
      const from = addDaysKey(today, -(REPORT_RANGE_DAYS[months] - 1));
      const logs = await listDayLogs(userId!, from, today);
      const summary = buildCycleReport({
        months,
        today,
        periods: periodRecordsFrom(s!.periods),
        dayLogs: logs,
        prediction: s!.prediction,
      });
      return createCycleReport({
        userId: userId!,
        months,
        rangeStart: summary.rangeStart,
        rangeEnd: summary.rangeEnd,
        summary: summary as unknown as Json,
      });
    },
    onSuccess: (report) => {
      setOpenId(report.id);
      setMessage('Report created.');
      refresh();
    },
  });

  const share = useMutation({
    mutationFn: (input: { reportId: string; providerId: string }) => shareCycleReport({ userId: userId!, ...input }),
    onSuccess: () => {
      setMessage('Shared for 30 days. You can stop sharing at any time.');
      refresh();
    },
  });
  const revoke = useMutation({ mutationFn: revokeReportShare, onSuccess: () => { setMessage('Sharing stopped.'); refresh(); } });
  const remove = useMutation({ mutationFn: deleteCycleReport, onSuccess: () => { setOpenId(null); setMessage('Report deleted.'); refresh(); } });

  if (!s || !userId || reports.isLoading) {
    return (
      <Screen>
        <CycleHeader title="Health reports" />
        <LoadingState />
      </Screen>
    );
  }

  const confirmDelete = (r: CycleHealthReport) =>
    appAlert('Delete this report?', 'Any doctor you shared it with will lose access.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => remove.mutate(r.id) },
    ]);

  const error = generate.error || share.error || revoke.error || remove.error;

  return (
    <Screen contentStyle={cycleStyles.content}>
      <CycleHeader title={t(s.prefs?.preferred_language, 'cycle.reports')} />
      <HeroBanner
        eyebrow="Share with your clinician"
        title={`${reports.data?.length ?? 0} report${reports.data?.length === 1 ? '' : 's'}`}
        subtitle="Summaries of your logs to discuss with a doctor or nurse."
        icon={{ ios: 'doc.text.fill', android: 'description' }}
      />

      <Panel tone="plum">
        <Body>
          Reports summarise your recorded periods, symptoms, pain and mood. Your private intimacy log is never included.
        </Body>
        <View style={cycleStyles.row}>
          <View style={{ flex: 1 }}>
            <Button title="Last 3 months" onPress={() => generate.mutate(3)} disabled={generate.isPending} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title="Last 6 months" variant="outline" onPress={() => generate.mutate(6)} disabled={generate.isPending} />
          </View>
        </View>
        {generate.isPending ? <Text style={cycleStyles.muted}>Building your report…</Text> : null}
      </Panel>

      <ErrorText message={error ? 'Something went wrong. Please try again.' : null} />
      <SuccessText message={message} />

      <SectionTitle icon={{ ios: 'doc.text.fill', android: 'description' }} tone="teal">Your reports</SectionTitle>
      {reports.data?.length ? (
        reports.data.map((r) => {
          const summary = r.summary as unknown as CycleReportSummary;
          const open = openId === r.id;
          const active = (shares.data ?? []).filter(
            (x) => x.report_id === r.id && !x.revoked_at && new Date(x.expires_at) > new Date()
          );
          return (
            <Panel key={r.id}>
              <Pressable onPress={() => setOpenId(open ? null : r.id)} accessibilityRole="button" accessibilityState={{ expanded: open }}>
                <Text style={styles.reportTitle}>{`${r.period_months}-month summary`}</Text>
                <Text style={cycleStyles.muted}>
                  {d(r.range_start)} – {d(r.range_end)} · created {format(parseISO(r.created_at), 'd MMM')}
                  {active.length ? ` · shared with ${active.length}` : ''}
                </Text>
              </Pressable>

              {open ? (
                <View style={{ gap: spacing.md }}>
                  <ReportBody summary={summary} />
                  {summary.observations.length ? (
                    <View style={styles.discuss}>
                      <Text style={styles.discussTitle}>Things to discuss with a clinician</Text>
                      <Bullets items={summary.observations.map((o) => o.text)} />
                      <SafetyActions actions={regionActions(s.region, 'gp')} />
                    </View>
                  ) : null}

                  <Text style={cycleStyles.label}>Share</Text>
                  <Button
                    title="Share as text"
                    variant="outline"
                    onPress={() => void Share.share({ message: reportToText(summary, moodTagLabel), title: 'Nneka cycle summary' })}
                  />
                  {providers.data?.length ? (
                    <View style={{ gap: spacing.xs }}>
                      <Text style={cycleStyles.muted}>Share inside Nneka with a connected clinician for 30 days:</Text>
                      <View style={cycleStyles.wrap}>
                        {providers.data.map((p) => {
                          const existing = active.find((x) => x.provider_id === p.providerId);
                          return (
                            <Chip
                              key={p.providerId}
                              label={existing ? `${p.name} · stop sharing` : p.name}
                              selected={!!existing}
                              onPress={() =>
                                existing ? revoke.mutate(existing.id) : share.mutate({ reportId: r.id, providerId: p.providerId })
                              }
                            />
                          );
                        })}
                      </View>
                      {active.map((x) => (
                        <Text key={x.id} style={cycleStyles.muted}>
                          {`Shared with ${providers.data?.find((p) => p.providerId === x.provider_id)?.name ?? 'clinician'} until ${format(parseISO(x.expires_at), 'd MMM')}`}
                        </Text>
                      ))}
                    </View>
                  ) : (
                    <Pressable onPress={() => router.push('/hospital')} accessibilityRole="link">
                      <Text style={styles.link}>Connect to your hospital or doctor to share inside the app</Text>
                    </Pressable>
                  )}

                  <Pressable onPress={() => confirmDelete(r)} accessibilityRole="button">
                    <Text style={styles.delete}>Delete report</Text>
                  </Pressable>
                </View>
              ) : null}
            </Panel>
          );
        })
      ) : (
        <Panel>
          <Body>No reports yet. Create one above — it works best with at least two logged periods.</Body>
        </Panel>
      )}

      <Disclaimer>{REPORT_DISCLAIMER}</Disclaimer>
    </Screen>
  );
}

const styles = StyleSheet.create({
  reportTitle: { fontSize: 16, fontWeight: '700', color: C.ink },
  discuss: { backgroundColor: C.blush, borderRadius: 14, padding: spacing.md, gap: spacing.sm },
  discussTitle: { fontSize: 15, fontWeight: '700', color: C.burgundy },
  link: { color: C.plum, fontWeight: '700', fontSize: 14, paddingVertical: 4 },
  delete: { color: C.danger, fontWeight: '700', fontSize: 14, paddingVertical: 4 },
});
