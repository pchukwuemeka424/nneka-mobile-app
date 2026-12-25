import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import Svg, { Path } from 'react-native-svg';
import { differenceInCalendarDays, format, parseISO } from 'date-fns';

import { appAlert, Text } from '@/components/ui';
import { BabyFaceLineIcon, ShieldPlusIcon, SyringeIcon } from '@/components/babyCare/BabyCareIcons';
import {
  BabyCareScreen,
  Banner,
  BCard,
  EduNote,
  NeedsBabyCard,
  SegmentedTabs,
} from '@/components/babyCare/parts';
import { BC, H_PAD, cardShadow, s } from '@/components/babyCare/theme';
import {
  listImmunizations,
  markImmunizationDone,
  markImmunizationSkipped,
} from '@/features/babyCare/api';
import { useBaby } from '@/features/babyCare/useBaby';
import { syncRemindersAfterChange } from '@/lib/notifications/reminders/current';
import type { BabyImmunization, Pregnancy } from '@/types/database';

const heroImg = require('../../../assets/images/baby-care/baby-vaccines-hero-v2.jpg');

type Tab = 'schedule' | 'done' | 'upcoming';

type StageGroup = {
  key: string;
  title: string;
  dueDate: string;
  items: BabyImmunization[];
  status: 'done' | 'due_soon' | 'upcoming';
};

function stageTitleFor(dueDate: string, birthDate: string | null): string {
  if (!birthDate) return format(parseISO(dueDate), 'd MMM yyyy');
  const days = differenceInCalendarDays(parseISO(dueDate), parseISO(birthDate));
  if (days <= 7) return 'At Birth';
  if (days < 120) return `${Math.round(days / 7)} Weeks`;
  return `${Math.round(days / 30.4375)} Months`;
}

function relativeDue(dueDate: string): string {
  const days = differenceInCalendarDays(parseISO(dueDate), new Date());
  if (days < 0) return `${Math.abs(days)}d overdue`;
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days < 14) return `in ${days} days`;
  const weeks = Math.round(days / 7);
  if (weeks < 8) return `in ${weeks} weeks`;
  return `in ${Math.round(days / 30.4375)} months`;
}

function shortVaccineName(label: string): string {
  return label.replace(/\s*\([^)]*\)\s*$/, '').trim();
}

export default function BabyImmunizationsScreen() {
  const [items, setItems] = useState<BabyImmunization[]>([]);
  const loadItems = useCallback(async (b: Pregnancy) => setItems(await listImmunizations(b.id)), []);
  const { baby, loading, error, setError, reload } = useBaby(loadItems);
  const [tab, setTab] = useState<Tab>('schedule');
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const update = async (id: string, action: 'done' | 'skipped') => {
    setLoadingId(id);
    try {
      await (action === 'done' ? markImmunizationDone(id) : markImmunizationSkipped(id));
      syncRemindersAfterChange();
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update.');
    } finally {
      setLoadingId(null);
    }
  };

  const updateMany = async (ids: string[]) => {
    setLoadingId(ids[0] ?? null);
    try {
      for (const id of ids) await markImmunizationDone(id);
      syncRemindersAfterChange();
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update.');
    } finally {
      setLoadingId(null);
    }
  };

  const openActions = (item: BabyImmunization) => {
    const due = `Due: ${format(parseISO(item.due_date), 'd MMM yyyy')}`;
    const body = [due, item.notes].filter(Boolean).join('\n\n');
    if (item.status !== 'upcoming') {
      appAlert(item.label, `${body}\n\nStatus: ${item.status === 'done' ? 'Completed' : 'Not given'}`);
      return;
    }
    appAlert(item.label, body, [
      { text: 'Mark completed', onPress: () => void update(item.id, 'done') },
      { text: 'Not given', style: 'destructive', onPress: () => void update(item.id, 'skipped') },
      { text: 'Close', style: 'cancel' },
    ]);
  };

  const openGroupActions = (group: StageGroup) => {
    if (group.items.length === 1) {
      openActions(group.items[0]);
      return;
    }
    const pending = group.items.filter((i) => i.status === 'upcoming');
    const summary = group.items
      .map((i) => `• ${shortVaccineName(i.label)} (${i.status === 'done' ? 'Completed' : i.status === 'skipped' ? 'Not given' : 'Upcoming'})`)
      .join('\n');
    if (pending.length === 0) {
      appAlert(group.title, summary);
      return;
    }
    appAlert(group.title, `Due: ${format(parseISO(group.dueDate), 'd MMM yyyy')}\n\n${summary}`, [
      { text: `Mark all completed (${pending.length})`, onPress: () => void updateMany(pending.map((p) => p.id)) },
      { text: 'Close', style: 'cancel' },
    ]);
  };

  const total = items.length;
  const completed = items.filter((i) => i.status === 'done').length;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
  const nextVaccine = items.find((i) => i.status === 'upcoming') ?? null;

  const groups = useMemo<StageGroup[]>(() => {
    const byDate = new Map<string, BabyImmunization[]>();
    for (const item of items) {
      const list = byDate.get(item.due_date) ?? [];
      list.push(item);
      byDate.set(item.due_date, list);
    }
    const now = new Date();
    return Array.from(byDate.entries()).map(([dueDate, list]) => {
      const allDone = list.every((i) => i.status === 'done');
      const hasUpcoming = list.some((i) => i.status === 'upcoming');
      const days = differenceInCalendarDays(parseISO(dueDate), now);
      const status: StageGroup['status'] = allDone
        ? 'done'
        : hasUpcoming && days <= 14
          ? 'due_soon'
          : 'upcoming';
      return {
        key: dueDate,
        title: stageTitleFor(dueDate, baby?.birth_date ?? null),
        dueDate,
        items: list,
        status,
      };
    });
  }, [items, baby?.birth_date]);

  const filteredItems =
    tab === 'done'
      ? items.filter((i) => i.status === 'done')
      : items.filter((i) => i.status === 'upcoming');

  const openWhyModal = () =>
    appAlert(
      'Why Vaccines Matter',
      'Routine childhood vaccines help your baby’s immune system build protection against serious illnesses like polio, measles, hepatitis B, diphtheria, tetanus and pertussis.\n\nAlways bring your child’s immunisation card to every clinic visit and follow your health worker’s advice.'
    );

  return (
    <BabyCareScreen titleIcon={<BabyFaceLineIcon size={s(28)} />}>
      <View style={styles.hero}>
        <View style={styles.heroArc}>
          <Image source={heroImg} style={styles.heroImg} resizeMode="cover" />
        </View>
        <View style={styles.heroCopy}>
          <Text style={styles.heroTitle}>Vaccines</Text>
          <Text style={styles.heroSub}>
            Keep your child protected with the recommended immunisation schedule.
          </Text>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator color={BC.plum} style={styles.loader} />
      ) : !baby ? (
        <NeedsBabyCard feature="vaccine reminders" />
      ) : (
        <>
          {/* Dark plum progress banner */}
          <View style={styles.progressBanner}>
            <ShieldSyringeIcon size={s(42)} />
            <View style={styles.progressMid}>
              <Text style={styles.progressTitle}>Immunisation Progress</Text>
              <Text style={styles.progressSub}>
                {completed} of {total} vaccines completed
              </Text>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${Math.max(pct, pct > 0 ? 6 : 0)}%` }]} />
              </View>
            </View>
            <View style={styles.progressDivider} />
            <Text style={styles.progressPct}>{pct}%</Text>
          </View>

          <SegmentedTabs<Tab>
            value={tab}
            onChange={setTab}
            light
            options={[
              { value: 'schedule', label: 'Schedule' },
              { value: 'done', label: 'Completed' },
              { value: 'upcoming', label: 'Upcoming' },
            ]}
          />

          {error ? <Banner tone="danger" message={error} /> : null}

          {nextVaccine && tab !== 'done' ? (
            <>
              <Text style={styles.sectionTitle}>Next Vaccine</Text>
              <BCard style={styles.nextCard}>
                <View style={styles.nextIcon}>
                  <SyringeIcon size={s(22)} />
                </View>
                <Pressable
                  style={styles.flex}
                  onPress={() => openActions(nextVaccine)}
                  accessibilityRole="button"
                >
                  <Text style={styles.nextName} numberOfLines={1}>
                    {nextVaccine.label}
                  </Text>
                  <View style={styles.nextDueRow}>
                    <SymbolView
                      name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }}
                      tintColor={BC.muted}
                      size={s(13)}
                    />
                    <Text style={styles.nextDue} numberOfLines={1}>
                      Due: {format(parseISO(nextVaccine.due_date), 'd MMM yyyy')} ({relativeDue(nextVaccine.due_date)})
                    </Text>
                  </View>
                </Pressable>
                <Pressable
                  onPress={() =>
                    appAlert(
                      'Vaccine Reminder',
                      `We’ll remind you about ${nextVaccine.label} due ${format(parseISO(nextVaccine.due_date), 'd MMM yyyy')}.`,
                      [
                        { text: 'Mark completed', onPress: () => void update(nextVaccine.id, 'done') },
                        { text: 'OK' },
                      ]
                    )
                  }
                  style={({ pressed }) => [styles.reminderBtn, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <SymbolView
                    name={{ ios: 'bell', android: 'notifications', web: 'notifications' }}
                    tintColor={BC.card}
                    size={s(13)}
                  />
                  <Text style={styles.reminderText}>Set Reminder</Text>
                </Pressable>
              </BCard>
            </>
          ) : null}

          <Text style={styles.sectionTitle}>
            {tab === 'schedule'
              ? 'Vaccine Schedule'
              : tab === 'done'
                ? 'Completed Vaccines'
                : 'Upcoming Vaccines'}
          </Text>

          {tab === 'schedule' ? (
            <BCard style={styles.timelineCard}>
              {groups.map((group, idx) => {
                const isLast = idx === groups.length - 1;
                const highlight = group.status === 'due_soon';
                const locked = group.status === 'upcoming';
                const names = group.items.map((i) => shortVaccineName(i.label)).join(', ');
                return (
                  <Pressable
                    key={group.key}
                    disabled={locked}
                    onPress={() => openGroupActions(group)}
                    style={({ pressed }) => [
                      styles.tRow,
                      highlight && styles.tRowHighlight,
                      locked && styles.tRowLocked,
                      idx > 0 && !highlight && styles.tRowDivider,
                      pressed && !locked && styles.pressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: locked }}
                    accessibilityLabel={locked ? `${group.title}, locked` : group.title}
                  >
                    <View style={styles.railCol}>
                      {idx > 0 ? <View style={styles.railTop} /> : null}
                      {!isLast ? <View style={styles.railBottom} /> : null}
                      <View
                        style={[
                          styles.node,
                          group.status === 'done' && styles.nodeDone,
                          group.status === 'due_soon' && styles.nodeDue,
                          locked && styles.nodeLocked,
                        ]}
                      >
                        {group.status === 'done' ? (
                          <SymbolView
                            name={{ ios: 'checkmark', android: 'check', web: 'check' }}
                            tintColor={BC.card}
                            size={s(12)}
                            weight="bold"
                          />
                        ) : locked ? (
                          <SymbolView
                            name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }}
                            tintColor={BC.muted}
                            size={s(10)}
                          />
                        ) : null}
                      </View>
                    </View>
                    <View style={styles.flex}>
                      <Text style={[styles.tTitle, locked && styles.tTitleLocked]}>{group.title}</Text>
                      <Text style={styles.tSub} numberOfLines={2}>
                        {names}
                      </Text>
                    </View>
                    <StatusPill status={group.status} />
                  </Pressable>
                );
              })}
            </BCard>
          ) : filteredItems.length === 0 ? (
            <BCard>
              <Text style={styles.empty}>
                {tab === 'done' ? 'No vaccines marked completed yet.' : 'No upcoming vaccines.'}
              </Text>
            </BCard>
          ) : (
            <BCard style={styles.timelineCard}>
              {filteredItems.map((item, idx) => {
                const days = differenceInCalendarDays(parseISO(item.due_date), new Date());
                const status: StageGroup['status'] =
                  item.status === 'done' ? 'done' : days <= 14 ? 'due_soon' : 'upcoming';
                const locked = status === 'upcoming';
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => openActions(item)}
                    disabled={locked || loadingId === item.id}
                    style={({ pressed }) => [
                      styles.tRow,
                      locked && styles.tRowLocked,
                      idx > 0 && styles.tRowDivider,
                      pressed && !locked && styles.pressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: locked }}
                  >
                    <View style={styles.flex}>
                      <Text style={[styles.tTitle, locked && styles.tTitleLocked]}>{item.label}</Text>
                      <Text style={styles.tSub}>
                        Due: {format(parseISO(item.due_date), 'd MMM yyyy')}
                      </Text>
                    </View>
                    {loadingId === item.id ? (
                      <ActivityIndicator size="small" color={BC.plum} />
                    ) : (
                      <StatusPill status={status} />
                    )}
                  </Pressable>
                );
              })}
            </BCard>
          )}

          <Pressable
            onPress={openWhyModal}
            style={({ pressed }) => [styles.whyCard, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <View style={styles.whyIcon}>
              <ShieldPlusIcon size={s(28)} color={BC.plum} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.whyTitle}>Why Vaccines Matter</Text>
              <Text style={styles.whySub}>
                Vaccines protect your child from serious and life-threatening diseases.
              </Text>
            </View>
            <SymbolView
              name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
              tintColor={BC.plum}
              size={s(15)}
            />
          </Pressable>

          <EduNote />
        </>
      )}
    </BabyCareScreen>
  );
}

function StatusPill({ status }: { status: StageGroup['status'] }) {
  const cfg =
    status === 'done'
      ? { label: 'Completed', bg: '#E7F3EC', fg: '#256B42', ios: 'checkmark' as const, android: 'check' as const }
      : status === 'due_soon'
        ? { label: 'Due Soon', bg: '#F7DFB3', fg: '#6B4212', ios: 'calendar' as const, android: 'calendar_month' as const }
        : { label: 'Locked', bg: '#F2EFF0', fg: BC.muted, ios: 'lock.fill' as const, android: 'lock' as const };
  return (
    <View style={[styles.pill, { backgroundColor: cfg.bg }]}>
      <SymbolView
        name={{ ios: cfg.ios, android: cfg.android, web: cfg.android }}
        tintColor={cfg.fg}
        size={s(12)}
        weight="semibold"
      />
      <Text style={[styles.pillText, { color: cfg.fg }]}>{cfg.label}</Text>
    </View>
  );
}

function ShieldSyringeIcon({ size = 42 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" fill="none">
      <Path
        d="M20 4 7 9.5v9.8c0 8.2 5.6 15.1 13 17.2 7.4-2.1 13-9 13-17.2V9.5L20 4Z"
        stroke="#FFFFFF"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <Path
        d="m15 25 8.5-8.5M21.5 14.5l4 4M24 12l4 4M22.5 17.5l-5 5-2.5.5.5-2.5 5-5M13.5 26.5 15 25"
        stroke="#FFFFFF"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  loader: { marginTop: s(40) },
  flex: { flex: 1 },
  pressed: { opacity: 0.85 },

  hero: {
    height: s(128),
    marginRight: -H_PAD,
    marginTop: -s(8),
    marginBottom: -s(10),
    overflow: 'hidden',
  },
  heroArc: {
    position: 'absolute',
    right: -s(34),
    top: -s(6),
    width: s(200),
    height: s(200),
    borderRadius: s(100),
    backgroundColor: BC.peach,
    overflow: 'hidden',
  },
  heroImg: { width: '100%', height: '100%' },
  heroCopy: { width: '60%', paddingTop: s(6), gap: s(6) },
  heroTitle: { color: BC.plumDeep, fontSize: s(30), lineHeight: s(34), fontWeight: '800' },
  heroSub: { color: BC.ink, fontSize: s(13), lineHeight: s(18) },

  progressBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: s(12),
    backgroundColor: BC.plum,
    borderRadius: s(18),
    paddingVertical: s(14),
    paddingHorizontal: s(16),
    ...cardShadow,
  },
  progressMid: { flex: 1, gap: s(4) },
  progressTitle: { color: BC.card, fontSize: s(16.5), fontWeight: '800' },
  progressSub: { color: 'rgba(255,255,255,0.88)', fontSize: s(13) },
  barTrack: {
    marginTop: s(4),
    height: s(9),
    borderRadius: s(5),
    backgroundColor: 'rgba(255,255,255,0.88)',
    overflow: 'hidden',
  },
  barFill: { height: '100%', borderRadius: s(5), backgroundColor: '#D69B4E' },
  progressDivider: { width: 1, height: s(46), backgroundColor: 'rgba(255,255,255,0.22)' },
  progressPct: { color: BC.card, fontSize: s(24), fontWeight: '800', minWidth: s(54), textAlign: 'center' },

  sectionTitle: { color: BC.plumDeep, fontSize: s(19), fontWeight: '800', marginTop: s(2) },

  nextCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: s(10),
    paddingVertical: s(12),
    paddingHorizontal: s(12),
  },
  nextIcon: {
    width: s(40),
    height: s(40),
    borderRadius: s(20),
    backgroundColor: '#F6ECEF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextName: { color: BC.ink, fontSize: s(14.5), fontWeight: '800' },
  nextDueRow: { flexDirection: 'row', alignItems: 'center', gap: s(5), marginTop: s(3) },
  nextDue: { color: BC.muted, fontSize: s(12), flexShrink: 1 },
  reminderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: s(5),
    backgroundColor: '#C58D3B',
    borderRadius: s(16),
    paddingHorizontal: s(11),
    height: s(32),
  },
  reminderText: { color: BC.card, fontSize: s(12), fontWeight: '700' },

  timelineCard: { paddingHorizontal: 0, paddingVertical: s(4), gap: 0, overflow: 'hidden' },
  tRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: s(10),
    paddingHorizontal: s(14),
    paddingVertical: s(11),
  },
  tRowHighlight: { backgroundColor: '#FDF3E2' },
  tRowLocked: { opacity: 0.65 },
  tRowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: BC.border },
  railCol: { width: s(24), alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  railTop: { position: 'absolute', top: -s(12), bottom: '50%', width: 1.5, backgroundColor: '#E3D4D8' },
  railBottom: { position: 'absolute', top: '50%', bottom: -s(12), width: 1.5, backgroundColor: '#E3D4D8' },
  node: {
    width: s(22),
    height: s(22),
    borderRadius: s(11),
    borderWidth: 1.5,
    borderColor: '#C9B5BE',
    backgroundColor: BC.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeDone: { backgroundColor: '#C99345', borderColor: '#C99345' },
  nodeDue: { borderColor: BC.plum, borderWidth: 2 },
  nodeLocked: { backgroundColor: '#F2EFF0', borderColor: '#DDD8DA' },
  tTitle: { color: BC.ink, fontSize: s(14.5), fontWeight: '800' },
  tTitleLocked: { color: BC.muted },
  tSub: { color: BC.muted, fontSize: s(12.5), marginTop: s(2), lineHeight: s(17) },

  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: s(5),
    paddingHorizontal: s(10),
    height: s(26),
    borderRadius: s(13),
  },
  pillText: { fontSize: s(11.5), fontWeight: '700' },

  whyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: s(12),
    backgroundColor: '#F2E7EE',
    borderRadius: s(18),
    padding: s(14),
  },
  whyIcon: {
    width: s(44),
    height: s(44),
    borderRadius: s(22),
    backgroundColor: BC.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  whyTitle: { color: BC.plumDeep, fontSize: s(16), fontWeight: '800' },
  whySub: { color: BC.ink, fontSize: s(13), lineHeight: s(18), marginTop: s(2) },
  empty: { color: BC.muted, fontSize: s(14.5), textAlign: 'center', paddingVertical: s(12) },
});
