import { useCallback, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';

import {
  Button,
  ChoicePills,
  CheckRow,
  EmptyState,
  LoadingState,
  PageHeader,
  Screen,
  SectionCard,
  StatusMessage,
  Text,
  TextInput,
} from '@/components/ui';
import { brand } from '@/constants/theme';
import { getMyProvider, updateMyProvider, VISIT_MODE_LABELS } from '@/features/doctors/api';
import { formatNaira } from '@/lib/format';
import { useAuthStore } from '@/stores/authStore';
import type { Provider, VisitMode } from '@/types/database';

const SLOT_OPTIONS = [15, 30, 45, 60].map((m) => ({ value: m, label: m === 60 ? '1 hr' : `${m} min` }));
const VISIT_MODES: VisitMode[] = ['in_person', 'video'];

export default function ProviderSettingsScreen() {
  const router = useRouter();
  const userId = useAuthStore((s) => s.user?.id);
  const queryClient = useQueryClient();
  const [provider, setProvider] = useState<Provider | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [price, setPrice] = useState('');
  const [slot, setSlot] = useState(30);
  const [modes, setModes] = useState<VisitMode[]>(['in_person']);
  const [bio, setBio] = useState('');
  const [clinic, setClinic] = useState('');
  const [city, setCity] = useState('');
  const [bookable, setBookable] = useState(false);

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError(null);
    try {
      const mine = await getMyProvider(userId);
      setProvider(mine);
      if (mine) {
        setPrice(mine.price_kobo ? String(mine.price_kobo / 100) : '');
        setSlot(mine.slot_minutes);
        setModes(mine.visit_modes.length ? mine.visit_modes : ['in_person']);
        setBio(mine.bio ?? '');
        setClinic(mine.clinic_name ?? '');
        setCity(mine.city ?? '');
        setBookable(mine.is_bookable);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load your profile.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const toggleMode = (mode: VisitMode) =>
    setModes((current) =>
      current.includes(mode) ? current.filter((m) => m !== mode) : [...current, mode]
    );

  const save = async () => {
    if (!provider) return;
    const naira = Number(price.replace(/[,\s₦]/g, ''));
    if (!Number.isFinite(naira) || naira <= 0) {
      setError('Enter a price per appointment in naira, e.g. 15000.');
      return;
    }
    if (modes.length === 0) {
      setError('Offer at least one consultation type.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateMyProvider(provider.id, {
        price_kobo: Math.round(naira * 100),
        slot_minutes: slot,
        visit_modes: modes,
        bio: bio.trim() || null,
        clinic_name: clinic.trim() || null,
        city: city.trim() || null,
        is_bookable: bookable,
      });
      void queryClient.invalidateQueries({ queryKey: ['provider', 'dashboard'] });
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save your profile.');
    } finally {
      setSaving(false);
    }
  };

  const parsedPrice = Number(price.replace(/[,\s₦]/g, ''));

  return (
    <Screen>
      <PageHeader eyebrow="Doctor" title="Price & profile" />

      <StatusMessage kind="danger" message={error} />

      {loading ? (
        <LoadingState label="Loading your profile…" />
      ) : !provider ? (
        <EmptyState
          icon={{ ios: 'person.crop.circle.badge.exclamationmark', android: 'person_off' }}
          title="No doctor profile"
          description="Ask your Nneka administrator to link this account to a doctor profile."
        />
      ) : (
        <>
          <SectionCard title="Appointments" icon={{ ios: 'banknote', android: 'payments' }}>
            <TextInput
              label="Price per appointment (₦)"
              value={price}
              onChangeText={setPrice}
              keyboardType="number-pad"
              placeholder="15000"
              accessibilityLabel="Price per appointment in naira"
            />
            {Number.isFinite(parsedPrice) && parsedPrice > 0 ? (
              <Text style={styles.caption}>Mothers pay {formatNaira(Math.round(parsedPrice * 100))} via Flutterwave after you accept. You receive 90% once the visit is completed.</Text>
            ) : null}

            <Text style={styles.label}>Appointment length</Text>
            <ChoicePills options={SLOT_OPTIONS} value={slot} onChange={setSlot} />

            <Text style={styles.label}>Consultation types</Text>
            {VISIT_MODES.map((mode) => (
              <CheckRow
                key={mode}
                label={VISIT_MODE_LABELS[mode]}
                done={modes.includes(mode)}
                onPress={() => toggleMode(mode)}
              />
            ))}

            <View style={styles.switchRow}>
              <View style={styles.flex}>
                <Text style={styles.label}>Accept new bookings</Text>
                <Text style={styles.caption}>Turn off to hide your slots without losing your hours.</Text>
              </View>
              <Switch
                value={bookable}
                onValueChange={setBookable}
                trackColor={{ true: brand.burgundy, false: brand.border }}
                accessibilityLabel="Accept new bookings"
              />
            </View>
          </SectionCard>

          <SectionCard title="Profile mothers see" icon={{ ios: 'person.text.rectangle', android: 'badge' }} tone="teal">
            <TextInput label="Clinic" value={clinic} onChangeText={setClinic} placeholder="Clinic or hospital" />
            <TextInput label="City" value={city} onChangeText={setCity} placeholder="Lagos" />
            <TextInput
              label="About you"
              value={bio}
              onChangeText={setBio}
              placeholder="What you help mothers with"
              multiline
              style={styles.bio}
            />
          </SectionCard>

          <Button title="Save" loading={saving} onPress={() => void save()} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  caption: { fontSize: 12.5, lineHeight: 18, color: brand.muted },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '800', color: brand.ink },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bio: { minHeight: 90, textAlignVertical: 'top' },
});
