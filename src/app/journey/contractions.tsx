import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { format } from 'date-fns';

import { J } from '@/components/journey/theme';
import { UrgentCareBanner } from '@/components/journey/UrgentCareBanner';
import { appAlert, Text } from '@/components/ui';
import {
  deleteContraction,
  listContractions,
  loadActiveContractionStart,
  saveContraction,
  storeActiveContractionStart,
} from '@/features/journey/contractions';
import {
  durationSec,
  formatSeconds,
  intervalsSec,
  summarizeContractions,
  type TimedContraction,
} from '@/lib/pregnancy/contractions';
import { tapFeedback } from '@/lib/feedback';
import { useRealtimeTable } from '@/lib/supabase/realtime';
import { useAuthStore } from '@/stores/authStore';
import { usePregnancyStore } from '@/stores/pregnancyStore';
import type { Contraction } from '@/types/database';

const screenBg = require('../../../assets/images/journey/contractions-bg.jpg');
const heroMother = require('../../../assets/images/journey/contraction-hero-mother-cutout.png');

/** Matches the baked-in background of the hero portrait. */
const PAGE_BG = '#FCF1EF';
const WAVE = '#F8E6EC';
const WAVE_H = 120;
const HISTORY_PREVIEW = 4;

type Icon = { ios: SFSymbol; android: string; web: string };

function wavePath(w: number): string {
  return `M0 ${WAVE_H * 0.42} C ${w * 0.22} ${WAVE_H * 0.05}, ${w * 0.42} ${WAVE_H * 0.62}, ${w * 0.64} ${WAVE_H * 0.36} S ${w * 0.9} ${WAVE_H * 0.12}, ${w} ${WAVE_H * 0.3} L ${w} ${WAVE_H} L 0 ${WAVE_H} Z`;
}

function toTimed(c: Contraction): TimedContraction {
  return { startedAt: Date.parse(c.started_at), endedAt: Date.parse(c.ended_at) };
}

export default function ContractionTimerScreen() {
  const router = useRouter();
  const userId = useAuthStore((s) => s.user?.id);
  const pregnancyId = usePregnancyStore((s) => s.pregnancy?.id);

  const [rows, setRows] = useState<Contraction[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [activeStart, setActiveStart] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [saving, setSaving] = useState(false);
  const [cardWidth, setCardWidth] = useState(0);

  const reload = useCallback(async () => {
    if (!userId) {
      setLoading(false);
      return;
    }
    try {
      setRows(await listContractions(userId, 12));
    } catch {
      // History is non-critical; the timer still works offline.
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      void loadActiveContractionStart().then(setActiveStart);
      void reload();
    }, [reload])
  );

  useRealtimeTable(['contractions'], () => void reload());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const sorted = useMemo(
    () => [...rows].sort((a, b) => Date.parse(a.started_at) - Date.parse(b.started_at)),
    [rows]
  );
  const timed = useMemo(() => sorted.map(toTimed), [sorted]);
  const intervals = useMemo(() => intervalsSec(timed), [timed]);
  const summary = useMemo(() => summarizeContractions(timed, now), [timed, now]);

  // After Stop the timer freezes on the length of the contraction that just ended.
  const lastContraction = timed.length ? timed[timed.length - 1] : null;
  const lastLengthSec = lastContraction && !activeStart ? durationSec(lastContraction) : null;

  const toggle = async () => {
    if (!userId || !pregnancyId) {
      appAlert('No active pregnancy', 'Set up your pregnancy first to time contractions.');
      return;
    }
    if (!activeStart) {
      tapFeedback();
      const startedAt = new Date().toISOString();
      setActiveStart(startedAt);
      setNow(Date.now());
      await storeActiveContractionStart(startedAt);
      return;
    }
    tapFeedback();
    const startedAt = activeStart;
    const endedAt = new Date().toISOString();
    setActiveStart(null);
    await storeActiveContractionStart(null);
    if (Date.parse(endedAt) - Date.parse(startedAt) > 10 * 60 * 1000) {
      appAlert(
        'Timer ran too long',
        'That contraction lasted over 10 minutes, so it was not saved.'
      );
      return;
    }
    setSaving(true);
    try {
      const saved = await saveContraction({ userId, pregnancyId, startedAt, endedAt });
      setRows((prev) => [saved, ...prev]);
    } catch (e) {
      appAlert('Could not save', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const cancelActive = async () => {
    setActiveStart(null);
    await storeActiveContractionStart(null);
  };

  const remove = (c: Contraction) => {
    appAlert('Delete this contraction?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteContraction(c.id);
            setRows((prev) => prev.filter((r) => r.id !== c.id));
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

  const activeSec = activeStart ? (now - Date.parse(activeStart)) / 1000 : 0;
  const reversed = useMemo(
    () => sorted.map((c, i) => ({ c, i })).reverse(),
    [sorted]
  );
  const visibleRows = showAll ? reversed : reversed.slice(0, HISTORY_PREVIEW);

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
            <Text style={styles.headerTitle}>Contraction Timer</Text>
            <View style={styles.backBtn} />
          </View>

          <View style={styles.heroText}>
            <Text style={styles.heroTitle}>Time your{'\n'}contractions</Text>
            <Text style={styles.heroSub}>
              Track how long each contraction lasts and how far apart they come.
            </Text>
            <View style={styles.goldBar} />
          </View>
        </View>

        <View style={styles.infoStrip}>
          <InfoItem
            icon={{ ios: 'clock', android: 'schedule', web: 'schedule' }}
            label="Last hour"
            value={String(summary.countLastHour)}
          />
          <View style={styles.infoDivider} />
          <InfoItem
            icon={{ ios: 'stopwatch', android: 'timer', web: 'timer' }}
            label="Average length"
            value={summary.avgDurationSec != null ? formatSeconds(summary.avgDurationSec) : '–'}
          />
          <View style={styles.infoDivider} />
          <InfoItem
            icon={{ ios: 'arrow.left.and.right', android: 'sync_alt', web: 'sync_alt' }}
            label="Average apart"
            value={summary.avgIntervalSec != null ? formatSeconds(summary.avgIntervalSec) : '–'}
          />
        </View>

        {summary.meets511 ? (
          <UrgentCareBanner
            title="Time to go to the hospital"
            body="Your contractions have been about 5 minutes apart, lasting about 1 minute, for an hour. Head to your hospital now or call for transport, and follow any plan your midwife gave you."
          />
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

          <Text style={[styles.timer, activeStart && styles.timerActive]}>
            {activeStart
              ? formatSeconds(activeSec)
              : lastLengthSec != null
                ? formatSeconds(lastLengthSec)
                : '00:00'}
          </Text>
          <Text style={styles.timerLabel}>
            {activeStart
              ? 'Contraction in progress — tap Stop when it eases'
              : lastLengthSec != null
                ? 'Last contraction length. Tap Start for the next one'
                : 'Tap Start when a contraction begins'}
          </Text>

          <View style={[styles.halo, activeStart ? styles.haloActive : null]}>
            <Pressable
              onPress={() => void toggle()}
              disabled={saving}
              style={({ pressed }) => [
                styles.bigBtn,
                activeStart ? styles.bigBtnStop : null,
                pressed && styles.bigBtnPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={activeStart ? 'Stop contraction' : 'Start contraction'}
            >
              {saving ? (
                <ActivityIndicator color={J.white} size="large" />
              ) : (
                <>
                  <SymbolView
                    name={
                      activeStart
                        ? { ios: 'stop.fill', android: 'stop', web: 'stop' }
                        : { ios: 'timer', android: 'timer', web: 'timer' }
                    }
                    tintColor={J.white}
                    size={32}
                  />
                  <Text style={styles.bigStart}>{activeStart ? 'Stop' : 'Start'}</Text>
                  <Text style={styles.bigSub}>
                    {activeStart ? 'When it eases' : 'Contraction'}
                  </Text>
                </>
              )}
            </Pressable>
          </View>

          {activeStart ? (
            <Pressable
              onPress={() => void cancelActive()}
              style={styles.cancelBtn}
              hitSlop={10}
              accessibilityRole="button"
            >
              <Text style={styles.cancelText}>Cancel this one</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.historyHeader}>
          <View style={styles.historyTitleRow}>
            <SymbolView
              name={{ ios: 'chart.bar.fill', android: 'bar_chart', web: 'bar_chart' }}
              tintColor={J.maroon}
              size={20}
            />
            <Text style={styles.historyTitle}>History</Text>
          </View>
          {reversed.length > HISTORY_PREVIEW ? (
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
          {loading ? (
            <ActivityIndicator color={J.maroon} style={styles.historyLoader} />
          ) : reversed.length === 0 ? (
            <View style={styles.emptyWrap}>
              <SymbolView
                name={{ ios: 'list.clipboard', android: 'assignment', web: 'assignment' }}
                tintColor={J.maroon}
                size={30}
              />
              <Text style={styles.emptyTitle}>No contractions yet</Text>
              <Text style={styles.emptyBody}>Your timed contractions will appear here.</Text>
            </View>
          ) : (
            <>
              <View style={[styles.listRow, styles.listHead]}>
                <Text style={[styles.col, styles.headText]}>Started</Text>
                <Text style={[styles.col, styles.headText]}>Length</Text>
                <Text style={[styles.col, styles.headText]}>Apart</Text>
              </View>
              {visibleRows.map(({ c, i }) => (
                <Pressable
                  key={c.id}
                  onLongPress={() => remove(c)}
                  style={[styles.listRow, styles.listDivider]}
                  accessibilityHint="Long press to delete"
                >
                  <Text style={styles.col}>{format(new Date(c.started_at), 'h:mm:ss a')}</Text>
                  <Text style={[styles.col, styles.colStrong]}>
                    {formatSeconds(durationSec(timed[i]))}
                  </Text>
                  <Text style={styles.col}>
                    {intervals[i] != null ? formatSeconds(intervals[i] as number) : '–'}
                  </Text>
                </Pressable>
              ))}
            </>
          )}
        </View>

        <View style={styles.noteCard}>
          <SymbolView
            name={{ ios: 'info.circle', android: 'info', web: 'info' }}
            tintColor={J.maroon}
            size={22}
          />
          <Text style={styles.noteText}>
            5-1-1 guide: many hospitals suggest coming in when contractions are about 5 minutes
            apart, last about 1 minute, for 1 hour. Go straight away if your waters break, you are
            bleeding, or baby moves less.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function InfoItem({ icon, label, value }: { icon: Icon; label: string; value: string }) {
  return (
    <View style={styles.infoItem}>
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
  infoDivider: { width: 1, height: 34, backgroundColor: '#EBDADF' },
  infoLabel: { color: J.body, fontSize: 11, fontWeight: '500' },
  infoValue: { color: J.maroon, fontSize: 13.5, fontWeight: '800' },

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
  timerActive: { color: J.sos },
  timerLabel: { color: J.body, fontSize: 13.5, fontWeight: '500', textAlign: 'center' },
  halo: {
    width: 212,
    height: 212,
    borderRadius: 106,
    backgroundColor: '#F6E1E9',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  haloActive: { backgroundColor: '#FCE1DF' },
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
  bigBtnStop: { backgroundColor: J.sos, shadowColor: J.sos },
  bigBtnPressed: { transform: [{ scale: 0.96 }] },
  bigStart: { color: J.white, fontSize: 30, lineHeight: 36, fontWeight: '800', marginTop: 4 },
  bigSub: { color: 'rgba(255,255,255,0.88)', fontSize: 14, fontWeight: '500' },
  cancelBtn: { marginTop: 10 },
  cancelText: { color: J.body, fontSize: 13.5, fontWeight: '700' },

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
  listRow: { flexDirection: 'row', paddingVertical: 11 },
  listHead: { paddingVertical: 9 },
  listDivider: { borderTopWidth: 1, borderTopColor: '#F3E4E6' },
  headText: { color: J.muted, fontSize: 12, fontWeight: '700' },
  col: { flex: 1, color: J.ink, fontSize: 14 },
  colStrong: { fontWeight: '800', color: J.maroon },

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
  noteText: { flex: 1, color: J.ink, fontSize: 13.5, lineHeight: 19.5 },
});
