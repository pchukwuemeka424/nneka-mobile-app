import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import {
  Badge,
  Button,
  ChoicePills,
  EmptyState,
  HeroBanner,
  Icon,
  PageHeader,
  Screen,
  SectionCard,
  StatusMessage,
  Text,
  TextInput,
} from '@/components/ui';
import { brand, cardShadow, spacing, tones } from '@/constants/theme';
import { getEmergencyProfile, upsertEmergencyProfile } from '@/features/emergency/api';
import {
  formatCapabilities,
  getHospital,
  searchMaternityFacilities,
} from '@/features/hospital/api';
import { useRealtimeTable } from '@/lib/supabase/realtime';
import { useAuthStore } from '@/stores/authStore';
import type { Hospital } from '@/types/database';

const FILTERS: { id: string | undefined; label: string }[] = [
  { id: 'delivery', label: 'Delivery' },
  { id: 'c_section', label: 'C-section' },
  { id: 'blood_bank', label: 'Blood bank' },
  { id: undefined, label: 'All' },
];

export default function HospitalScreen() {
  const router = useRouter();
  const userId = useAuthStore((s) => s.user?.id);
  const [query, setQuery] = useState('');
  const [capability, setCapability] = useState<string | undefined>('delivery');
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [preferredId, setPreferredId] = useState<string | null>(null);
  const [preferredName, setPreferredName] = useState<string | null>(null);
  const [searching, setSearching] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadMine = useCallback(async () => {
    if (!userId) return;
    const ep = await getEmergencyProfile(userId);
    setPreferredId(ep?.hospital_id ?? null);
    if (ep?.hospital_id) {
      const h = await getHospital(ep.hospital_id);
      setPreferredName(h?.name ?? null);
    } else {
      setPreferredName(null);
    }
  }, [userId]);

  const search = useCallback(async () => {
    setSearching(true);
    try {
      setHospitals(await searchMaternityFacilities({ query, requireCapability: capability }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load hospitals.');
    } finally {
      setSearching(false);
    }
  }, [query, capability]);

  useFocusEffect(
    useCallback(() => {
      void loadMine().catch((e) =>
        setError(e instanceof Error ? e.message : 'Could not load your hospital.')
      );
    }, [loadMine])
  );

  useRealtimeTable(['emergency_profiles', 'hospitals'], () => {
    void loadMine().catch(() => undefined);
  });

  useEffect(() => {
    void search();
    // Search reruns when the filter changes; typing searches on submit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [capability]);

  const preferForSos = async (hospital: Hospital) => {
    if (!userId) return;
    setError(null);
    try {
      await upsertEmergencyProfile({ userId, hospitalId: hospital.id });
      setPreferredId(hospital.id);
      setPreferredName(hospital.name);
      setMessage(`${hospital.name} is now your preferred hospital for SOS and your birth plan.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save your hospital.');
    }
  };

  return (
    <Screen contentStyle={styles.screen}>
      <PageHeader
        eyebrow="Care"
        title="My hospital"
        subtitle="Choose your preferred hospital for SOS and your birth plan, or book a doctor directly."
      />

      <HeroBanner
        eyebrow={preferredName ? 'Preferred hospital' : 'No hospital chosen yet'}
        title={preferredName ?? 'Pick where you’ll get care'}
        subtitle="Shown on your SOS screen, profile and birth plan."
        icon={{ ios: 'cross.case.fill', android: 'local_hospital' }}
      >
        {preferredName ? <Badge onDark label="Used for SOS" icon={{ ios: 'bell.fill', android: 'notifications' }} /> : null}
      </HeroBanner>

      <SectionCard
        tinted
        tone="plum"
        eyebrow="Fast access"
        title="Book a doctor (30–60 min)"
        icon={{ ios: 'stethoscope', android: 'stethoscope' }}
        onPress={() => router.push('/doctors')}
      />

      <StatusMessage kind="success" message={message} />
      <StatusMessage kind="danger" message={error} />

      <Text style={styles.sectionTitle} accessibilityRole="header">
        Find a maternity hospital
      </Text>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search by hospital name, city or state"
        returnKeyType="search"
        onSubmitEditing={() => void search()}
      />
      <ChoicePills options={FILTERS.map((f) => ({ value: f.id, label: f.label }))} value={capability} onChange={setCapability} />

      {searching ? (
        <ActivityIndicator color={brand.burgundy} style={styles.loader} />
      ) : hospitals.length === 0 ? (
        <EmptyState
          icon={{ ios: 'magnifyingglass', android: 'search' }}
          title="No hospitals matched"
          description="Try another city or tap All to see every listed hospital."
        />
      ) : (
        hospitals.map((h) => {
          const isMine = h.id === preferredId;
          return (
            <View key={h.id} style={[styles.hospital, isMine && styles.hospitalMine]}>
              <View style={styles.hospitalHead}>
                <View style={styles.hospitalIcon}>
                  <Icon name={{ ios: 'building.2.fill', android: 'apartment' }} color={tones.plum.fg} size={18} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.hospitalName}>{h.name}</Text>
                  <Text style={styles.meta}>{[h.address, h.city, h.state].filter(Boolean).join(', ')}</Text>
                </View>
                {isMine ? <Badge label="Mine" tone="green" icon={{ ios: 'checkmark', android: 'check' }} /> : null}
              </View>
              {h.hours ? (
                <View style={styles.metaRow}>
                  <Icon name={{ ios: 'clock', android: 'schedule' }} color={brand.muted} size={13} />
                  <Text style={styles.meta}>{h.hours}</Text>
                </View>
              ) : null}
              <View style={styles.metaRow}>
                <Icon name={{ ios: 'checkmark.seal', android: 'verified' }} color={tones.teal.fg} size={13} />
                <Text style={[styles.meta, { color: tones.teal.fg }]}>{formatCapabilities(h.capabilities)}</Text>
              </View>
              <View style={styles.row}>
                {h.phone ? (
                  <Button
                    title="Call"
                    variant="outline"
                    style={styles.flex}
                    onPress={() => void Linking.openURL(`tel:${h.phone}`)}
                  />
                ) : null}
                <Button
                  title={isMine ? 'My hospital' : 'Make my hospital'}
                  variant={isMine ? 'secondary' : 'primary'}
                  style={styles.flex}
                  disabled={isMine}
                  onPress={() => void preferForSos(h)}
                />
              </View>
            </View>
          );
        })
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.md, paddingBottom: spacing.xxl },
  sectionTitle: { fontSize: 17, lineHeight: 22, fontWeight: '800', color: brand.ink, marginTop: spacing.sm },
  loader: { marginVertical: spacing.lg },
  hospital: {
    backgroundColor: brand.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: brand.border,
    padding: spacing.base,
    gap: 8,
    ...cardShadow,
  },
  hospitalMine: { borderColor: tones.green.border, backgroundColor: '#FAFDFB' },
  hospitalHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  hospitalIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: tones.plum.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hospitalName: { fontSize: 15, lineHeight: 20, fontWeight: '800', color: brand.ink },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 50 },
  meta: { fontSize: 12.5, lineHeight: 17, color: brand.muted, flexShrink: 1 },
  row: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  flex: { flex: 1 },
});
