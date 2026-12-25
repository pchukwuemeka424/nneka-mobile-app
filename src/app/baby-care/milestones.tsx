import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { Text } from '@/components/ui';
import {
  BabyCareScreen,
  Banner,
  BCard,
  EduNote,
  SubScreenHero,
  TipCard,
} from '@/components/babyCare/parts';
import { BC, s } from '@/components/babyCare/theme';
import { ACT_EARLY_NOTE, MILESTONE_BANDS, milestoneBandForAge } from '@/content/babyMilestones';
import { setMilestoneAchieved } from '@/features/babyCare/api';
import { useBaby } from '@/features/babyCare/useBaby';

const heroImg = require('../../../assets/images/baby-care/baby-growth-hero.jpg');

type Group = { id: string; short: string; title: string; min: number; max: number };

const GROUPS: Group[] = [
  { id: '0-6m', short: '0-6m', title: '0 – 6 Months Milestones', min: 0, max: 6 },
  { id: '6-12m', short: '6-12m', title: '6 – 12 Months Milestones', min: 7, max: 12 },
  { id: '1-2y', short: '1-2y', title: '1 – 2 Years Milestones', min: 13, max: 24 },
  { id: '2-3y', short: '2-3y', title: '2 – 3 Years Milestones', min: 25, max: 36 },
  { id: '3-5y', short: '3-5y', title: '3 – 5 Years Milestones', min: 37, max: 60 },
];

function groupForAge(months: number): Group {
  const band = milestoneBandForAge(months);
  return GROUPS.find((g) => band.months >= g.min && band.months <= g.max) ?? GROUPS[0];
}

export default function MilestonesScreen() {
  const { baby, progress, setProgress, ageMonths, loading, error, setError } = useBaby();
  const [groupId, setGroupId] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const currentGroup = groupForAge(ageMonths ?? 0);

  useEffect(() => {
    if (groupId == null && !loading) setGroupId(currentGroup.id);
  }, [currentGroup.id, loading, groupId]);

  const group = GROUPS.find((g) => g.id === groupId) ?? GROUPS[0];
  const bands = MILESTONE_BANDS.filter((b) => b.months >= group.min && b.months <= group.max);
  const items = bands.flatMap((b) => b.milestones);
  const achieved = progress?.achieved_milestone_keys ?? [];
  const done = items.filter((m) => achieved.includes(m.key)).length;
  const canTrack = Boolean(baby && progress);

  const toggle = async (key: string) => {
    if (!progress) return;
    setSavingKey(key);
    setError(null);
    try {
      const updated = await setMilestoneAchieved({
        progressId: progress.id,
        key,
        achieved: !achieved.includes(key),
        achievedKeys: achieved,
      });
      setProgress(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.');
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <BabyCareScreen>
      <SubScreenHero
        title={'Development\nMilestones'}
        subtitle="Track your baby’s development from birth to 5 years."
        image={heroImg}
      />

      {loading ? (
        <ActivityIndicator color={BC.plum} style={styles.loader} />
      ) : (
        <>
          <View style={styles.tabs}>
            {GROUPS.map((g) => {
              const on = g.id === group.id;
              const isCurrent = g.id === currentGroup.id && baby != null;
              return (
                <Pressable
                  key={g.id}
                  onPress={() => setGroupId(g.id)}
                  style={[styles.tab, on && styles.tabOn]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                >
                  <Text style={[styles.tabText, on && styles.tabTextOn]}>{g.short}</Text>
                  {isCurrent ? (
                    <Text style={[styles.tabCurrent, on && styles.tabTextOn]}>(Current)</Text>
                  ) : null}
                </Pressable>
              );
            })}
          </View>

          {error ? <Banner tone="danger" message={error} /> : null}

          <BCard style={styles.listCard}>
            <Text style={styles.cardTitle}>{group.title}</Text>
            {items.map((m, idx) => {
              const on = achieved.includes(m.key);
              return (
                <Pressable
                  key={m.key}
                  onPress={() => void toggle(m.key)}
                  disabled={!canTrack || savingKey != null}
                  style={[styles.row, idx > 0 && styles.rowDivider]}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on, disabled: !canTrack }}
                >
                  <View style={[styles.circle, on && styles.circleOn]}>
                    {savingKey === m.key ? (
                      <ActivityIndicator size="small" color={on ? BC.card : BC.plum} />
                    ) : on ? (
                      <SymbolView
                        name={{ ios: 'checkmark', android: 'check', web: 'check' }}
                        tintColor={BC.card}
                        size={s(13)}
                        weight="bold"
                      />
                    ) : null}
                  </View>
                  <Text style={styles.rowText}>{m.label}</Text>
                  <SymbolView
                    name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                    tintColor={BC.muted}
                    size={s(13)}
                  />
                </Pressable>
              );
            })}
          </BCard>

          <TipCard
            icon={
              <SymbolView
                name={{ ios: 'star', android: 'star_outline', web: 'star_outline' }}
                tintColor={BC.gold}
                size={s(30)}
              />
            }
            title={done > 0 ? 'You’re doing great!' : 'Tap to record milestones'}
            body={
              canTrack
                ? `${done} of ${items.length} milestones recorded for ${group.short}.`
                : 'Add your baby in Baby Care to tick off milestones as they grow.'
            }
          />

          <Banner tone="info" title="Talk to your clinic early" message={ACT_EARLY_NOTE} />
          <EduNote>
            Adapted from the Centers for Disease Control and Prevention “Learn the Signs. Act Early.” milestones.
          </EduNote>
        </>
      )}
    </BabyCareScreen>
  );
}

const styles = StyleSheet.create({
  loader: { marginTop: s(40) },
  tabs: {
    flexDirection: 'row',
    gap: s(4),
    padding: s(5),
    borderRadius: s(18),
    backgroundColor: BC.card,
    borderWidth: 1,
    borderColor: BC.border,
  },
  tab: {
    flex: 1,
    minHeight: s(46),
    paddingHorizontal: s(2),
    borderRadius: s(14),
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabOn: { backgroundColor: BC.plum },
  tabText: { color: BC.ink, fontSize: s(13.5), fontWeight: '700' },
  tabCurrent: { color: BC.muted, fontSize: s(10.5), fontWeight: '600', marginTop: 1 },
  tabTextOn: { color: BC.card },

  listCard: { gap: 0 },
  cardTitle: { color: BC.plumDeep, fontSize: s(18), fontWeight: '800', marginBottom: s(8) },
  row: { flexDirection: 'row', alignItems: 'center', gap: s(12), paddingVertical: s(12) },
  rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: BC.border },
  circle: {
    width: s(26),
    height: s(26),
    borderRadius: s(13),
    borderWidth: 1.5,
    borderColor: '#D6C8CE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleOn: { backgroundColor: '#2E7D4F', borderColor: '#2E7D4F' },
  rowText: { flex: 1, color: BC.ink, fontSize: s(14.5), lineHeight: s(20) },
});
