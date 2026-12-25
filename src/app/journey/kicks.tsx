import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { format, parseISO } from 'date-fns';

import { J } from '@/components/journey/theme';
import { UrgentCareBanner } from '@/components/journey/UrgentCareBanner';
import { appAlert, Text } from '@/components/ui';
import {
  deleteKickSession,
  listKickSessions,
  loadActiveKickSession,
  saveKickSession,
  storeActiveKickSession,
  type ActiveKickSession,
} from '@/features/journey/kicks';
import {
  formatDurationBetween,
  formatElapsed,
  KICK_GOAL,
  KICK_WINDOW_MS,
  kickOutcome,
} from '@/lib/pregnancy/kicks';
import { goalFeedback, tapFeedback } from '@/lib/feedback';
import { syncRemindersAfterChange } from '@/lib/notifications/reminders/current';
import { useRealtimeTable } from '@/lib/supabase/realtime';
import { useAuthStore } from '@/stores/authStore';
import { usePregnancyStore } from '@/stores/pregnancyStore';
import type { KickSession } from '@/types/database';

const screenBg = require('../../../assets/images/journey/kick-counter-bg.jpg');
const heroMother = require('../../../assets/images/journey/kick-hero-mother-cutout.png');

/** Matches the baked-in background of the hero portrait. */
const PAGE_BG = '#FEF3F1';
const WAVE = '#F8E6EC';
const WAVE_H = 120;
const HISTORY_PREVIEW = 3;

function wavePath(w: number): string {
  return `M0 ${WAVE_H * 0.42} C ${w * 0.22} ${WAVE_H * 0.05}, ${w * 0.42} ${WAVE_H * 0.62}, ${w * 0.64} ${WAVE_H * 0.36} S ${w * 0.9} ${WAVE_H * 0.12}, ${w} ${WAVE_H * 0.3} L ${w} ${WAVE_H} L 0 ${WAVE_H} Z`;
}

type Icon = { ios: SFSymbol; android: string; web: string };
type Result = { count: number; duration: string; reached: boolean };

export default function KickCounterScreen() {
  const router = useRouter();
  const userId = useAuthStore((s) => s.user?.id);
  const pregnancyId = usePregnancyStore((s) => s.pregnancy?.id);
  const week = usePregnancyStore((s) => s.snapshot?.gestationalAgeWeeks ?? 0);

  const [active, setActive] = useState<ActiveKickSession | null>(null);
  const [now, setNow] = useState(Date.now());
  const [history, setHistory] = useState<KickSession[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [cardWidth, setCardWidth] = useState(0);

  const reloadHistory = useCallback(async () => {
    if (!userId) {
      setLoadingHistory(false);
      return;
    }
    try {
      setHistory(await listKickSessions(userId, 50));
    } catch {
      // History is non-critical; the counter still works offline.
    } finally {
      setLoadingHistory(false);
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      void loadActiveKickSession().then(setActive);
      void reloadHistory();
    }, [reloadHistory])
  );

  useRealtimeTable(['kick_sessions'], () => void reloadHistory());

  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);

  const elapsedMs = active ? now - Date.parse(active.startedAt) : 0;
  const count = active?.kickTimes.length ?? 0;
  const outcome = active ? kickOutcome(count, elapsedMs) : null;

  const update = async (next: ActiveKickSession | null) => {
    setActive(next);
    await storeActiveKickSession(next);
  };

  const start = async () => {
    if (!pregnancyId) {
      appAlert('No active pregnancy', 'Set up your pregnancy first to save kick counts.');
      return;
    }
    setResult(null);
    setNow(Date.now());
    await update({ pregnancyId, startedAt: new Date().toISOString(), kickTimes: [] });
  };

  const finish = async (session: ActiveKickSession) => {
    if (!userId) return;
    const endedAt =
      session.kickTimes.length >= KICK_GOAL
        ? session.kickTimes[session.kickTimes.length - 1]
        : new Date().toISOString();
    setSaving(true);
    try {
      await saveKickSession({
        userId,
        pregnancyId: session.pregnancyId,
        startedAt: session.startedAt,
        endedAt,
        kickCount: session.kickTimes.length,
      });
      syncRemindersAfterChange();
      setResult({
        count: session.kickTimes.length,
        duration: formatDurationBetween(session.startedAt, endedAt),
        reached: session.kickTimes.length >= KICK_GOAL,
      });
      await update(null);
      await reloadHistory();
    } catch (e) {
      appAlert('Could not save session', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const addKick = async () => {
    if (!active || saving) return;
    const next = { ...active, kickTimes: [...active.kickTimes, new Date().toISOString()] };
    await update(next);
    if (next.kickTimes.length >= KICK_GOAL) {
      goalFeedback();
      await finish(next);
    } else {
      tapFeedback();
    }
  };

  const undo = async () => {
    if (!active || active.kickTimes.length === 0) return;
    await update({ ...active, kickTimes: active.kickTimes.slice(0, -1) });
  };

  const discard = () => {
    appAlert('Discard session?', 'This count will not be saved.', [
      { text: 'Keep counting', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => void update(null) },
    ]);
  };

  const remove = (session: KickSession) => {
    appAlert('Delete this session?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteKickSession(session.id);
            await reloadHistory();
          } catch (e) {
            appAlert('Could not delete', e instanceof Error ? e.message : 'Please try again.');
          }
        },
      },
    ]);
  };

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/pregnancy');
  };

  const showReduced = outcome === 'reduced' || (result != null && !result.reached);
  const visibleHistory = showAll ? history : history.slice(0, HISTORY_PREVIEW);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Image source={screenBg} style={styles.screenBg} resizeMode="cover" accessibilityIgnoresInvertColors />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.heroArea}>
          <Image
            source={heroMother}
            style={styles.heroImg}
            resizeMode="cover"
            accessibilityIgnoresInvertColors
          />

          <View style={styles.headerRow}>
            <Pressable
              onPress={goBack}
              style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              hitSlop={10}
            >
              <SymbolView
                name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }}
                tintColor={J.maroon}
                size={20}
                weight="semibold"
              />
            </Pressable>
            <Text style={styles.headerTitle}>Kick Counter</Text>
            <View style={styles.backBtn} />
          </View>

          <View style={styles.heroText}>
            <Text style={styles.heroTitle}>Track your{'\n'}baby’s movements</Text>
            <Text style={styles.heroSub}>
              Count your baby’s kicks, rolls or fluttering movements and keep track of their
              activity.
            </Text>
            <View style={styles.goldBar} />
          </View>
        </View>

        <View style={styles.infoStrip}>
          <InfoItem
            icon={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }}
            label="Recommended"
            value="Daily"
          />
          <View style={styles.infoDivider} />
          <InfoItem
            icon={{ ios: 'stopwatch', android: 'timer', web: 'timer' }}
            label="Target"
            value={`≥ ${KICK_GOAL} movements`}
            wide
          />
          <View style={styles.infoDivider} />
          <InfoItem
            icon={{ ios: 'clock', android: 'schedule', web: 'schedule' }}
            label="Time needed"
            value="≤ 2 hours"
          />
        </View>

        {week > 0 && week < 28 ? (
          <Text style={styles.weekNote}>
            Kick counting is usually recommended from around week 28. Ask your clinic when to start.
          </Text>
        ) : null}

        <View
          style={styles.counterCard}
          onLayout={(e) => setCardWidth(e.nativeEvent.layout.width)}
        >
          {cardWidth > 0 ? (
            <Svg style={styles.wave} width={cardWidth} height={WAVE_H}>
              <Path d={wavePath(cardWidth)} fill={WAVE} />
            </Svg>
          ) : null}

          <Text style={styles.timer}>{active ? formatElapsed(elapsedMs) : '00:00'}</Text>
          <Text style={styles.timerLabel}>
            {active ? 'Tap the button for each movement' : 'Tap Start and count each movement'}
          </Text>

          <View style={styles.halo}>
            <Pressable
              onPress={active ? () => void addKick() : () => void start()}
              disabled={saving}
              style={({ pressed }) => [styles.bigBtn, pressed && styles.bigBtnPressed]}
              accessibilityRole="button"
              accessibilityLabel={
                active ? `Record movement. ${count} of ${KICK_GOAL}` : 'Start counting'
              }
            >
              {saving ? (
                <ActivityIndicator color={J.white} size="large" />
              ) : active ? (
                <>
                  <Text style={styles.bigCount}>{count}</Text>
                  <Text style={styles.bigSub}>of {KICK_GOAL} movements</Text>
                </>
              ) : (
                <>
                  <SymbolView
                    name={{ ios: 'shoeprints.fill', android: 'footprint', web: 'footprint' }}
                    tintColor={J.white}
                    size={34}
                  />
                  <Text style={styles.bigStart}>Start</Text>
                  <Text style={styles.bigSub}>New session</Text>
                </>
              )}
            </Pressable>
          </View>

          {active ? (
            <>
              <View style={styles.dots}>
                {Array.from({ length: KICK_GOAL }, (_, i) => (
                  <View key={i} style={[styles.dot, i < count && styles.dotOn]} />
                ))}
              </View>
              <View style={styles.actionRow}>
                <SmallBtn label="Undo" onPress={() => void undo()} disabled={count === 0} />
                <SmallBtn label="Finish & save" onPress={() => void finish(active)} primary />
                <SmallBtn label="Discard" onPress={discard} />
              </View>
            </>
          ) : null}
        </View>

        {result?.reached ? (
          <View style={styles.successCard}>
            <Text style={styles.successTitle}>
              {result.count} movements in {result.duration}
            </Text>
            <Text style={styles.successBody}>
              Session saved. Keep noticing your baby’s usual pattern.
            </Text>
          </View>
        ) : null}

        {showReduced ? (
          <UrgentCareBanner
            title="Fewer movements than usual?"
            body={`Fewer than ${KICK_GOAL} movements in ${KICK_WINDOW_MS / 3600000} hours, or any change from your baby’s normal pattern, should be checked by your clinic or hospital today. Do not wait until tomorrow.`}
          />
        ) : null}

        <View style={styles.historyHeader}>
          <View style={styles.historyTitleRow}>
            <SymbolView
              name={{ ios: 'chart.bar.fill', android: 'bar_chart', web: 'bar_chart' }}
              tintColor={J.maroon}
              size={20}
            />
            <Text style={styles.historyTitle}>History</Text>
          </View>
          {history.length > HISTORY_PREVIEW ? (
            <Pressable
              onPress={() => setShowAll((v) => !v)}
              style={styles.viewAll}
              hitSlop={10}
              accessibilityRole="button"
            >
              <Text style={styles.viewAllText}>{showAll ? 'Show less' : 'View all'}</Text>
              <SymbolView
                name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                tintColor={J.maroon}
                size={13}
                weight="semibold"
              />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.historyCard}>
          {loadingHistory ? (
            <ActivityIndicator color={J.maroon} style={styles.historyLoader} />
          ) : history.length === 0 ? (
            <View style={styles.emptyWrap}>
              <SymbolView
                name={{ ios: 'list.clipboard', android: 'assignment', web: 'assignment' }}
                tintColor={J.maroon}
                size={30}
              />
              <Text style={styles.emptyTitle}>No sessions yet</Text>
              <Text style={styles.emptyBody}>Your kick count sessions will appear here.</Text>
            </View>
          ) : (
            visibleHistory.map((s, i) => {
              const reached = s.kick_count >= KICK_GOAL;
              return (
                <Pressable
                  key={s.id}
                  onLongPress={() => remove(s)}
                  style={[styles.historyRow, i > 0 && styles.historyDivider]}
                  accessibilityHint="Long press to delete"
                >
                  <View style={styles.flex}>
                    <Text style={styles.historyDate}>
                      {format(parseISO(s.started_at), 'EEE d MMM · h:mm a')}
                    </Text>
                    <Text style={styles.historyMeta}>
                      {s.kick_count} movements in {formatDurationBetween(s.started_at, s.ended_at)}
                    </Text>
                  </View>
                  <View style={[styles.pill, reached ? styles.pillOk : styles.pillWarn]}>
                    <Text style={[styles.pillText, { color: reached ? J.okFg : J.warnFg }]}>
                      {reached ? 'Goal met' : 'Under 10'}
                    </Text>
                  </View>
                </Pressable>
              );
            })
          )}
        </View>

        <View style={styles.noteCard}>
          <SymbolView
            name={{ ios: 'info.circle', android: 'info', web: 'info' }}
            tintColor={J.maroon}
            size={22}
          />
          <Text style={styles.noteText}>
            Most people feel at least {KICK_GOAL} movements within 2 hours. If you notice a
            significant change or less movement than usual, contact your care team.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function InfoItem({
  icon,
  label,
  value,
  wide,
}: {
  icon: Icon;
  label: string;
  value: string;
  wide?: boolean;
}) {
  return (
    <View style={[styles.infoItem, wide && styles.infoItemWide]}>
      <SymbolView name={icon as never} tintColor={J.maroon} size={20} />
      <View style={styles.flex}>
        <Text style={styles.infoLabel} numberOfLines={1} adjustsFontSizeToFit>
          {label}
        </Text>
        <Text style={styles.infoValue} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
      </View>
    </View>
  );
}

function SmallBtn({
  label,
  onPress,
  primary,
  disabled,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.smallBtn,
        primary && styles.smallBtnPrimary,
        (pressed || disabled) && styles.dimmed,
      ]}
      accessibilityRole="button"
    >
      <Text style={[styles.smallText, primary && styles.smallTextPrimary]}>{label}</Text>
    </Pressable>
  );
}

const cardBase = {
  backgroundColor: '#FFFBFA',
  borderRadius: 20,
  borderWidth: 1,
  borderColor: '#F3E4E6',
  shadowColor: J.maroon,
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.06,
  shadowRadius: 10,
  elevation: 2,
} as const;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: PAGE_BG },
  screenBg: { position: 'absolute', top: -80, left: 0, right: 0, bottom: -80 },
  scroll: { paddingHorizontal: 16, paddingBottom: 40, gap: 16 },
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },
  dimmed: { opacity: 0.55 },

  heroArea: { minHeight: 184, marginHorizontal: -16, paddingHorizontal: 16, overflow: 'hidden' },
  heroImg: {
    position: 'absolute',
    right: -4,
    top: 4,
    width: 156,
    height: 208,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 40,
  },
  backBtn: { width: 36, height: 36, justifyContent: 'center' },
  headerTitle: { color: J.maroon, fontSize: 19, fontWeight: '800' },
  heroText: { width: '64%', marginTop: 6, gap: 5 },
  heroTitle: {
    color: J.maroon,
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  heroSub: { color: J.body, fontSize: 13, lineHeight: 18 },
  goldBar: { width: 48, height: 3.5, borderRadius: 2, backgroundColor: J.gold, marginTop: 2 },

  infoStrip: {
    ...cardBase,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 6,
    marginTop: -4,
  },
  infoItem: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 5 },
  infoItemWide: { flex: 1.25 },
  infoDivider: { width: 1, height: 34, backgroundColor: '#EBDADF' },
  infoLabel: { color: J.body, fontSize: 11, fontWeight: '500' },
  infoValue: { color: J.maroon, fontSize: 13, fontWeight: '800' },

  weekNote: {
    color: J.warnFg,
    backgroundColor: J.warnBg,
    borderRadius: 12,
    padding: 10,
    fontSize: 13,
    lineHeight: 18,
  },

  counterCard: {
    ...cardBase,
    borderRadius: 24,
    overflow: 'hidden',
    alignItems: 'center',
    paddingTop: 18,
    paddingBottom: 20,
    paddingHorizontal: 16,
    gap: 4,
  },
  wave: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  timer: {
    color: J.maroon,
    fontSize: 38,
    lineHeight: 44,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  timerLabel: { color: J.body, fontSize: 13.5, fontWeight: '500' },
  halo: {
    width: 212,
    height: 212,
    borderRadius: 106,
    backgroundColor: '#F6E1E9',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  bigBtn: {
    width: 184,
    height: 184,
    borderRadius: 92,
    backgroundColor: J.maroon,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    shadowColor: J.maroonDeep,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 6,
  },
  bigBtnPressed: { transform: [{ scale: 0.96 }], backgroundColor: J.maroonDeep },
  bigStart: { color: J.white, fontSize: 30, lineHeight: 36, fontWeight: '800', marginTop: 4 },
  bigCount: { color: J.white, fontSize: 64, lineHeight: 70, fontWeight: '800' },
  bigSub: { color: 'rgba(255,255,255,0.88)', fontSize: 14, fontWeight: '500' },
  dots: { flexDirection: 'row', gap: 6, marginTop: 14 },
  dot: { width: 13, height: 13, borderRadius: 6.5, backgroundColor: J.white, borderWidth: 1, borderColor: '#EBD3DD' },
  dotOn: { backgroundColor: J.gold, borderColor: J.gold },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 12, alignSelf: 'stretch' },
  smallBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: J.white,
    borderWidth: 1,
    borderColor: '#EBD3DD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallBtnPrimary: { backgroundColor: J.maroon, borderColor: J.maroon },
  smallText: { color: J.maroon, fontSize: 13.5, fontWeight: '700' },
  smallTextPrimary: { color: J.white },

  successCard: {
    backgroundColor: '#F2F8EE',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E3EFE0',
    padding: 14,
    gap: 4,
  },
  successTitle: { color: J.okFg, fontSize: 16, fontWeight: '800' },
  successBody: { color: J.ink, fontSize: 14, lineHeight: 20 },

  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  historyTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  historyTitle: { color: J.maroon, fontSize: 21, fontWeight: '800' },
  viewAll: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  viewAllText: { color: J.maroon, fontSize: 14, fontWeight: '700' },
  historyCard: { ...cardBase, paddingHorizontal: 16, marginTop: -6 },
  historyLoader: { paddingVertical: 28 },
  emptyWrap: { alignItems: 'center', paddingVertical: 18, gap: 4 },
  emptyTitle: { color: J.maroon, fontSize: 17, fontWeight: '800', marginTop: 6 },
  emptyBody: { color: J.body, fontSize: 13.5 },
  historyRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, gap: 10 },
  historyDivider: { borderTopWidth: 1, borderTopColor: '#F3E4E6' },
  historyDate: { color: J.ink, fontSize: 14, fontWeight: '700' },
  historyMeta: { color: J.body, fontSize: 13 },
  pill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  pillOk: { backgroundColor: J.okBg },
  pillWarn: { backgroundColor: J.warnBg },
  pillText: { fontSize: 12, fontWeight: '700' },

  noteCard: {
    ...cardBase,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 16,
    backgroundColor: '#FBEDEE',
    borderColor: '#F1DCDF',
    shadowOpacity: 0,
  },
  noteText: { flex: 1, color: J.ink, fontSize: 14, lineHeight: 20 },
});
