import { useEffect, useState } from 'react';
import { StyleSheet, Switch, Text as RNText, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Avatar, TabHeader } from '@/components/doctors/dashboard';
import { appAlert, Badge, Button, InfoNote, ListRow, LoadingState, Screen, SectionCard, StatusMessage } from '@/components/ui';
import { brand, cardShadow } from '@/constants/theme';
import { VISIT_MODE_LABELS } from '@/features/doctors/api';
import { setupIssues, useProviderDashboard } from '@/features/doctors/useProviderDashboard';
import { useProviderEarnings } from '@/features/payouts/useProviderEarnings';
import {
  isDoctorCalendarSyncEnabled,
  setDoctorCalendarSyncEnabled,
  syncDoctorBookingsToDeviceCalendar,
} from '@/lib/calendar/doctorCalendar';
import { formatNaira } from '@/lib/format';
import { useAuthStore } from '@/stores/authStore';

export default function ProviderProfile() {
  const router = useRouter();
  const profile = useAuthStore((s) => s.profile);
  const signOut = useAuthStore((s) => s.signOut);
  const { data, isLoading, isRefetching, error, refetch } = useProviderDashboard();

  const provider = data?.provider;
  const name = provider?.full_name ?? profile?.full_name ?? 'Doctor';
  const issues = setupIssues(data);
  const [calendarSync, setCalendarSync] = useState(false);
  const earnings = useProviderEarnings();
  const pendingRefunds = earnings.data?.refunds.filter((r) => r.status === 'requested').length ?? 0;

  useEffect(() => {
    void isDoctorCalendarSyncEnabled().then(setCalendarSync);
  }, []);

  const toggleCalendarSync = async (next: boolean) => {
    const enabled = await setDoctorCalendarSyncEnabled(next);
    setCalendarSync(enabled);
    if (next && !enabled) {
      appAlert('Calendar permission needed', 'Allow Nneka to access your Calendar in device Settings to sync appointments.');
      return;
    }
    if (enabled && data?.bookings) {
      await syncDoctorBookingsToDeviceCalendar(data.bookings);
    }
  };

  const confirmSignOut = () =>
    appAlert('Sign out?', undefined, [
      { text: 'Stay', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
    ]);

  return (
    <Screen refreshing={isRefetching} onRefresh={() => void refetch()}>
      <TabHeader eyebrow="Doctor" title="Profile" />

      <StatusMessage kind="danger" message={error instanceof Error ? error.message : null} />

      {isLoading ? (
        <LoadingState label="Loading your profile…" />
      ) : (
        <>
          <View style={styles.card}>
            <Avatar name={name} size={72} tone="plum" />
            <RNText style={styles.name}>{name}</RNText>
            {provider?.specialty ? <RNText style={styles.meta}>{provider.specialty}</RNText> : null}
            {provider?.clinic_name || provider?.city ? (
              <RNText style={styles.meta}>{[provider.clinic_name, provider.city].filter(Boolean).join(' · ')}</RNText>
            ) : null}
            <View style={styles.badges}>
              {provider?.is_verified ? (
                <Badge label="Verified" tone="green" icon={{ ios: 'checkmark.seal.fill', android: 'verified' }} />
              ) : null}
              {provider ? (
                <Badge
                  label={provider.is_bookable ? 'Accepting bookings' : 'Bookings paused'}
                  tone={provider.is_bookable ? 'teal' : 'amber'}
                />
              ) : null}
            </View>
          </View>

          {provider ? (
            <View style={styles.stats}>
              <View style={styles.stat}>
                <RNText style={styles.statValue}>{formatNaira(provider.price_kobo)}</RNText>
                <RNText style={styles.statLabel}>Per visit</RNText>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.stat}>
                <RNText style={styles.statValue}>{provider.slot_minutes} min</RNText>
                <RNText style={styles.statLabel}>Slot length</RNText>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.stat}>
                <RNText style={styles.statValue}>{provider.connection_code}</RNText>
                <RNText style={styles.statLabel}>Connect code</RNText>
              </View>
            </View>
          ) : null}

          {issues.length ? (
            <InfoNote kind="warning" title="Finish your setup">
              {`Mothers can't book you until you ${issues.join(', ')}.`}
            </InfoNote>
          ) : null}

          {provider ? (
            <SectionCard title="Practice" icon={{ ios: 'cross.case', android: 'medical_services' }}>
              <ListRow
                icon={{ ios: 'calendar.badge.clock', android: 'event_available' }}
                tone="teal"
                title="Availability"
                subtitle={data?.hasHours ? 'Weekly hours mothers can book' : 'No hours set yet'}
                onPress={() => router.push('/provider/availability')}
              />
              <ListRow
                icon={{ ios: 'banknote', android: 'payments' }}
                tone="green"
                title="Price & profile"
                subtitle={
                  provider.visit_modes.length
                    ? provider.visit_modes.map((m) => VISIT_MODE_LABELS[m]).join(' · ')
                    : 'Consultation types not set'
                }
                onPress={() => router.push('/provider/settings')}
              />
              <ListRow
                icon={{ ios: 'creditcard', android: 'account_balance_wallet' }}
                tone="amber"
                title="Payments & earnings"
                subtitle={
                  earnings.data
                    ? `Balance ${formatNaira(earnings.data.wallet?.balance_kobo ?? 0)}${
                        pendingRefunds ? ` · ${pendingRefunds} refund request${pendingRefunds === 1 ? '' : 's'}` : ''
                      }`
                    : 'Earnings, withdrawals and refunds'
                }
                right={pendingRefunds ? <Badge label={String(pendingRefunds)} tone="rose" /> : undefined}
                onPress={() => router.push('/provider/earnings')}
              />
              <ListRow
                icon={{ ios: 'calendar.badge.plus', android: 'event' }}
                tone="plum"
                title="Sync to device calendar"
                subtitle="Add pending & confirmed visits to Calendar"
                right={
                  <Switch
                    value={calendarSync}
                    onValueChange={(v) => void toggleCalendarSync(v)}
                    trackColor={{ false: brand.border, true: brand.burgundy }}
                    thumbColor={brand.white}
                  />
                }
                last
              />
            </SectionCard>
          ) : null}

          <Button title="Sign out" variant="outline" onPress={confirmSignOut} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    gap: 4,
    backgroundColor: brand.white,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: brand.border,
    paddingVertical: 24,
    paddingHorizontal: 16,
    ...cardShadow,
  },
  name: { fontSize: 20, fontWeight: '800', color: brand.burgundyDeep, marginTop: 8, textAlign: 'center' },
  meta: { fontSize: 13.5, color: brand.muted, textAlign: 'center' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginTop: 8 },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: brand.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: brand.border,
    paddingVertical: 16,
    ...cardShadow,
  },
  stat: { flex: 1, alignItems: 'center', gap: 3, paddingHorizontal: 6 },
  statValue: { fontSize: 16, fontWeight: '800', color: brand.burgundyDeep },
  statLabel: { fontSize: 12, color: brand.muted },
  statDivider: { width: 1, height: 32, backgroundColor: brand.border },
});
