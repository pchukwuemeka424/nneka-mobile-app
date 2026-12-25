import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { format, parseISO } from 'date-fns';

import { appAlert, Text } from '@/components/ui';
import {
  BabyCareScreen,
  Banner,
  BCard,
  EduNote,
  NeedsBabyCard,
  PrimaryButton,
  SegmentedTabs,
  SubScreenHero,
} from '@/components/babyCare/parts';
import { BC, s } from '@/components/babyCare/theme';
import { listClinicVisits, markVisitDone } from '@/features/babyCare/api';
import { useBaby } from '@/features/babyCare/useBaby';
import { syncRemindersAfterChange } from '@/lib/notifications/reminders/current';
import type { BabyClinicVisit, Pregnancy } from '@/types/database';

const heroImg = require('../../../assets/images/baby-care/baby-clinic-hero.jpg');

type Tab = 'upcoming' | 'past';

export default function BabyVisitsScreen() {
  const router = useRouter();
  const [items, setItems] = useState<BabyClinicVisit[]>([]);
  const loadItems = useCallback(async (b: Pregnancy) => setItems(await listClinicVisits(b.id)), []);
  const { baby, loading, error, setError, reload } = useBaby(loadItems);
  const [tab, setTab] = useState<Tab>('upcoming');
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const markDone = async (id: string) => {
    setLoadingId(id);
    try {
      await markVisitDone(id);
      syncRemindersAfterChange();
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update.');
    } finally {
      setLoadingId(null);
    }
  };

  const openVisit = (item: BabyClinicVisit) => {
    const due = format(parseISO(item.due_date), 'EEE d MMM yyyy');
    const body = [due, item.purpose].filter(Boolean).join('\n\n');
    if (item.status !== 'upcoming') {
      appAlert(item.label, `${body}\n\nCompleted`);
      return;
    }
    appAlert(item.label, body, [
      { text: 'Mark visit done', onPress: () => void markDone(item.id) },
      { text: 'Close', style: 'cancel' },
    ]);
  };

  const upcoming = items.filter((i) => i.status === 'upcoming');
  const past = items.filter((i) => i.status !== 'upcoming');
  const next = upcoming[0];
  const schedule = tab === 'upcoming' ? upcoming : past;

  return (
    <BabyCareScreen>
      <SubScreenHero
        title="Clinic Visits"
        subtitle="Manage your baby’s routine check-ups and hospital appointments."
        image={heroImg}
      />

      {loading ? (
        <ActivityIndicator color={BC.plum} style={styles.loader} />
      ) : !baby ? (
        <NeedsBabyCard feature="clinic visit reminders" />
      ) : (
        <>
          <PrimaryButton title="Book a Visit" onPress={() => router.push('/(tabs)/care')} />

          <SegmentedTabs<Tab>
            value={tab}
            onChange={setTab}
            options={[
              { value: 'upcoming', label: 'Upcoming' },
              { value: 'past', label: 'Past' },
            ]}
          />

          {error ? <Banner tone="danger" message={error} /> : null}

          {tab === 'upcoming' && next ? (
            <Pressable
              onPress={() => openVisit(next)}
              style={({ pressed }) => [pressed && styles.pressed]}
              accessibilityRole="button"
            >
              <BCard>
                <View style={styles.nextRow}>
                  <View style={styles.dateBadge}>
                    <Text style={styles.dateDow}>{format(parseISO(next.due_date), 'EEE').toUpperCase()}</Text>
                    <Text style={styles.dateDay}>{format(parseISO(next.due_date), 'd')}</Text>
                    <Text style={styles.dateMon}>{format(parseISO(next.due_date), 'MMM')}</Text>
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.nextTitle}>{next.label}</Text>
                    {next.purpose ? (
                      <Text style={styles.nextPurpose} numberOfLines={2}>
                        {next.purpose}
                      </Text>
                    ) : null}
                  </View>
                  <SymbolView
                    name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                    tintColor={BC.muted}
                    size={s(15)}
                  />
                </View>
                <View style={styles.reminderPill}>
                  <SymbolView
                    name={{ ios: 'bell.fill', android: 'notifications', web: 'notifications' }}
                    tintColor={BC.warn}
                    size={s(14)}
                  />
                  <Text style={styles.reminderText}>Reminder: 1 day before</Text>
                </View>
              </BCard>
            </Pressable>
          ) : null}

          <BCard>
            <Text style={styles.scheduleTitle}>
              {tab === 'upcoming' ? 'Visit Schedule' : 'Completed Visits'}
            </Text>
            {schedule.length === 0 ? (
              <Text style={styles.empty}>
                {tab === 'past' ? 'No completed visits yet.' : 'All routine visits are done.'}
              </Text>
            ) : (
              schedule.map((item, idx) => {
                const last = idx === schedule.length - 1;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => openVisit(item)}
                    disabled={loadingId === item.id}
                    style={({ pressed }) => [styles.tlRow, pressed && styles.pressed]}
                    accessibilityRole="button"
                  >
                    <View style={styles.rail}>
                      <View style={[styles.dot, item.status !== 'upcoming' && styles.dotDone]} />
                      {!last ? <View style={styles.line} /> : null}
                    </View>
                    <View style={[styles.flex, styles.tlBody]}>
                      <Text style={styles.tlTitle}>{item.label}</Text>
                      <Text style={styles.tlSub}>
                        {format(parseISO(item.due_date), 'd MMM yyyy')}
                        {item.purpose ? ` · ${item.purpose}` : ''}
                      </Text>
                    </View>
                    {loadingId === item.id ? (
                      <ActivityIndicator size="small" color={BC.plum} />
                    ) : (
                      <SymbolView
                        name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                        tintColor={BC.muted}
                        size={s(14)}
                      />
                    )}
                  </Pressable>
                );
              })
            )}
          </BCard>

          <EduNote>Confirm exact check-up dates with your clinic.</EduNote>
        </>
      )}
    </BabyCareScreen>
  );
}

const styles = StyleSheet.create({
  loader: { marginTop: s(40) },
  flex: { flex: 1 },
  pressed: { opacity: 0.85 },

  nextRow: { flexDirection: 'row', alignItems: 'center', gap: s(14) },
  dateBadge: {
    width: s(64),
    paddingVertical: s(8),
    borderRadius: s(14),
    backgroundColor: '#FBE8E4',
    alignItems: 'center',
  },
  dateDow: { color: BC.plum, fontSize: s(11), fontWeight: '700' },
  dateDay: { color: BC.plumDeep, fontSize: s(24), lineHeight: s(28), fontWeight: '800' },
  dateMon: { color: BC.ink, fontSize: s(12), fontWeight: '600' },
  nextTitle: { color: BC.plumDeep, fontSize: s(17), fontWeight: '800' },
  nextPurpose: { color: BC.muted, fontSize: s(13.5), lineHeight: s(19), marginTop: s(3) },
  reminderPill: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: s(6),
    backgroundColor: '#FBE9D4',
    paddingHorizontal: s(14),
    paddingVertical: s(6),
    borderRadius: s(12),
  },
  reminderText: { color: '#7D4E1D', fontSize: s(12.5), fontWeight: '700' },

  scheduleTitle: { color: BC.plumDeep, fontSize: s(18), fontWeight: '800', marginBottom: s(4) },
  tlRow: { flexDirection: 'row', alignItems: 'flex-start', gap: s(12), minHeight: s(54) },
  rail: { width: s(16), alignItems: 'center', alignSelf: 'stretch', paddingTop: s(5) },
  dot: {
    width: s(12),
    height: s(12),
    borderRadius: s(6),
    borderWidth: 2.5,
    borderColor: BC.plum,
    backgroundColor: BC.card,
  },
  dotDone: { backgroundColor: BC.plum },
  line: { flex: 1, width: 2, backgroundColor: '#E5D5DA', marginTop: s(3) },
  tlBody: { paddingBottom: s(14) },
  tlTitle: { color: BC.ink, fontSize: s(15.5), fontWeight: '800' },
  tlSub: { color: BC.muted, fontSize: s(13), lineHeight: s(18), marginTop: s(2) },
  empty: { color: BC.muted, fontSize: s(14), paddingVertical: s(8) },
});
