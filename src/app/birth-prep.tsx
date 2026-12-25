import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import {
  Badge,
  Button,
  CheckRow,
  EmptyState,
  HeroBanner,
  InfoNote,
  LoadingState,
  PageHeader,
  Screen,
  SectionCard,
  StatusMessage,
  Text,
  TextInput,
} from '@/components/ui';
import { brand, tones } from '@/constants/theme';
import type { ChecklistItem } from '@/content/birthPrepDefaults';
import {
  getBirthPrepPlan,
  parseBirthPrepChecklists,
  upsertBirthPrepPlan,
} from '@/features/birthPrep/api';
import { getEmergencyProfile } from '@/features/emergency/api';
import { getHospital, searchMaternityFacilities } from '@/features/hospital/api';
import { getNotificationPreferences } from '@/features/messaging/api';
import { t, type AppLanguage } from '@/lib/i18n/messages';
import { syncRemindersAfterChange } from '@/lib/notifications/reminders/current';
import { useAuthStore } from '@/stores/authStore';
import { usePregnancyStore } from '@/stores/pregnancyStore';
import type { Hospital } from '@/types/database';

export default function BirthPrepScreen() {
  const router = useRouter();
  const userId = useAuthStore((s) => s.user?.id);
  const pregnancy = usePregnancyStore((s) => s.pregnancy);
  const snapshot = usePregnancyStore((s) => s.snapshot);

  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [preferredId, setPreferredId] = useState<string | null>(null);
  const [preferredName, setPreferredName] = useState<string | null>(null);
  const [backupId, setBackupId] = useState<string | null>(null);
  const [escortName, setEscortName] = useState('');
  const [escortPhone, setEscortPhone] = useState('');
  const [transportNotes, setTransportNotes] = useState('');
  const [dayPlan, setDayPlan] = useState('');
  const [nightPlan, setNightPlan] = useState('');
  const [moneyReady, setMoneyReady] = useState(false);
  const [bag, setBag] = useState<ChecklistItem[]>([]);
  const [docs, setDocs] = useState<ChecklistItem[]>([]);
  const [lang, setLang] = useState<AppLanguage>('en');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  const thirdTrimester = (snapshot?.trimester ?? 0) >= 3;

  const reload = useCallback(async () => {
    if (!userId || !pregnancy?.id) return;
    const [plan, facilities, prefs, ep] = await Promise.all([
      getBirthPrepPlan(pregnancy.id),
      searchMaternityFacilities({ requireCapability: 'delivery' }),
      getNotificationPreferences(userId),
      getEmergencyProfile(userId),
    ]);
    setHospitals(facilities);
    if (prefs?.preferred_language) setLang(prefs.preferred_language as AppLanguage);
    const lists = parseBirthPrepChecklists(plan);
    setBag(lists.bag);
    setDocs(lists.docs);

    const mine = ep?.hospital_id ?? plan?.preferred_hospital_id ?? null;
    setPreferredId(mine);
    setPreferredName(
      mine
        ? (facilities.find((h) => h.id === mine)?.name ?? (await getHospital(mine))?.name ?? null)
        : null
    );

    if (!plan) return;
    setBackupId(plan.backup_hospital_id);
    setEscortName(plan.escort_name ?? '');
    setEscortPhone(plan.escort_phone ?? '');
    setTransportNotes(plan.transport_notes ?? '');
    setDayPlan(plan.day_plan ?? '');
    setNightPlan(plan.night_plan ?? '');
    setMoneyReady(plan.money_ready);
  }, [userId, pregnancy?.id]);

  useFocusEffect(
    useCallback(() => {
      void reload()
        .catch((e) => setError(e instanceof Error ? e.message : 'Could not load your birth plan.'))
        .finally(() => setInitialLoading(false));
    }, [reload])
  );

  const toggleItem = (list: 'bag' | 'docs', id: string) => {
    const setter = list === 'bag' ? setBag : setDocs;
    setter((items) => items.map((item) => (item.id === id ? { ...item, done: !item.done } : item)));
  };

  const save = async () => {
    if (!userId || !pregnancy?.id) return;
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      await upsertBirthPrepPlan({
        userId,
        pregnancyId: pregnancy.id,
        preferredHospitalId: preferredId,
        backupHospitalId: backupId,
        escortName,
        escortPhone,
        transportNotes,
        dayPlan,
        nightPlan,
        bagChecklist: bag,
        docsChecklist: docs,
        moneyReady,
      });
      syncRemindersAfterChange();
      setMessage('Birth plan saved.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save your plan.');
    } finally {
      setLoading(false);
    }
  };

  if (!pregnancy) {
    return (
      <Screen>
        <PageHeader eyebrow="Pregnancy" title={t(lang, 'birthPrep.title')} onBack={() => router.back()} />
        <EmptyState
          icon={{ ios: 'figure.and.child.holdinghands', android: 'pregnant_woman' }}
          title="No pregnancy found"
          description="Set up your pregnancy first, then come back to plan for the birth."
        />
      </Screen>
    );
  }

  const allItems = [...bag, ...docs];
  const doneCount = allItems.filter((item) => item.done).length + (moneyReady ? 1 : 0);
  const totalCount = allItems.length + 1;
  const progress = totalCount ? doneCount / totalCount : 0;
  const bagDone = bag.filter((item) => item.done).length;
  const docsDone = docs.filter((item) => item.done).length;

  return (
    <Screen>
      <PageHeader eyebrow="Pregnancy" title={t(lang, 'birthPrep.title')} onBack={() => router.back()} />
      {initialLoading ? <LoadingState label="Loading your birth plan…" /> : null}

      <HeroBanner
        eyebrow="Your birth plan"
        title={`${Math.round(progress * 100)}% ready`}
        subtitle={`${doneCount} of ${totalCount} steps done. Plan ahead so getting to care is quick and calm.`}
        icon={{ ios: 'bag.fill', android: 'luggage' }}
      >
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.round(progress * 100)}%` }]} />
        </View>
      </HeroBanner>

      {thirdTrimester ? (
        <InfoNote kind="warning" title="You are in your third trimester">
          Have transport money, someone to go with you, and your hospital ready. Delays getting to care are
          dangerous.
        </InfoNote>
      ) : null}

      <SectionCard
        title="Where you will give birth"
        icon={{ ios: 'cross.case.fill', android: 'local_hospital' }}
        action={preferredName ? <Badge label="Chosen" tone="green" /> : null}
      >
        <Text style={styles.chosen}>{preferredName ?? 'Not chosen yet'}</Text>
        <Button
          title={preferredName ? 'Change my hospital' : 'Choose my hospital'}
          variant="outline"
          onPress={() => router.push('/hospital')}
        />
        <Text style={styles.label}>Backup hospital (if the first is full or closed)</Text>
        <View style={styles.list}>
          {hospitals
            .filter((h) => h.id !== preferredId)
            .slice(0, 6)
            .map((hospital) => (
              <CheckRow
                key={hospital.id}
                label={hospital.name}
                hint={[hospital.city, hospital.state].filter(Boolean).join(', ')}
                done={backupId === hospital.id}
                radio
                onPress={() => setBackupId(backupId === hospital.id ? null : hospital.id)}
              />
            ))}
        </View>
      </SectionCard>

      <SectionCard title={t(lang, 'birthPrep.transport')} icon={{ ios: 'car.fill', android: 'directions_car' }} tone="teal">
        <TextInput label="Who will go with you?" value={escortName} onChangeText={setEscortName} />
        <TextInput label="Their phone number" keyboardType="phone-pad" value={escortPhone} onChangeText={setEscortPhone} />
        <TextInput
          label="How will you get there? (car, keke, driver’s number)"
          value={transportNotes}
          onChangeText={setTransportNotes}
        />
        <TextInput label="Plan if labour starts in the day" value={dayPlan} onChangeText={setDayPlan} />
        <TextInput label="Plan if labour starts at night" value={nightPlan} onChangeText={setNightPlan} />
        <CheckRow label="Transport money is ready" done={moneyReady} onPress={() => setMoneyReady((v) => !v)} />
      </SectionCard>

      <SectionCard
        title="Hospital bag"
        icon={{ ios: 'bag.fill', android: 'luggage' }}
        tone="amber"
        action={<Badge label={`${bagDone}/${bag.length}`} tone="amber" />}
      >
        <View style={styles.list}>
          {bag.map((item) => (
            <CheckRow key={item.id} label={item.label} done={item.done} onPress={() => toggleItem('bag', item.id)} />
          ))}
        </View>
      </SectionCard>

      <SectionCard
        title="Documents and cash"
        icon={{ ios: 'doc.text.fill', android: 'description' }}
        tone="green"
        action={<Badge label={`${docsDone}/${docs.length}`} tone="green" />}
      >
        <View style={styles.list}>
          {docs.map((item) => (
            <CheckRow key={item.id} label={item.label} done={item.done} onPress={() => toggleItem('docs', item.id)} />
          ))}
        </View>
      </SectionCard>

      <StatusMessage kind="success" message={message} />
      <StatusMessage kind="danger" message={error} />
      <Button title="Save my birth plan" loading={loading} onPress={() => void save()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.22)', overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: '#F5C9D5' },
  chosen: { fontSize: 15, lineHeight: 20, fontWeight: '800', color: brand.ink },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '800', color: tones.plum.fg, marginTop: 4 },
  list: { gap: 8 },
});
