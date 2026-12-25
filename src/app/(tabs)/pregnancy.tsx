import { useCallback, useState, type ReactNode } from 'react';
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type ImageSourcePropType,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FeetIcon } from '@/components/babyCare/BabyCareIcons';
import { BC, H_PAD, cardShadow, s } from '@/components/babyCare/theme';
import {
  HeartPulseIcon,
  SproutIcon,
  StopwatchIcon,
  WeighScaleIcon,
} from '@/components/journey/JourneyIcons';
import { Text } from '@/components/ui';
import { getDailyExpectation } from '@/content/dailyPregnancyExpectations';
import {
  FETAL_MAX_WEEK,
  FETAL_MIN_WEEK,
  formatFetalLength,
  formatFetalWeight,
  getFetalWeek,
} from '@/content/fetalDevelopment';
import { fetalImageFor } from '@/content/fetalImages';
import { getNigeriaFocusForWeek } from '@/content/nigeriaPregnancyFocus';
import { listAppointments } from '@/features/appointments/api';
import { useMotherNotifications } from '@/features/notifications/useNotifications';
import {
  formatDueDate,
  formatGestationalAge,
  formatPregnancyWeekDay,
  pregnancyWeekDayDisplay,
  type PregnancySnapshot,
} from '@/lib/pregnancy/calculations';
import { useRealtimeTable } from '@/lib/supabase/realtime';
import { useAuthStore } from '@/stores/authStore';
import { usePregnancyStore } from '@/stores/pregnancyStore';

const logoMark = require('../../../assets/images/home/logo-clear.png');
const heroMother = require('../../../assets/images/journey/journey-hero-mother.jpg');
const bellyImg = require('../../../assets/images/home/v4/week-belly.jpg');
const foodsImg = require('../../../assets/images/home/v4/week-foods.jpg');
const kickTileBg = require('../../../assets/images/journey/kick-counter-tile.jpg');
const contractionTileBg = require('../../../assets/images/journey/contractions-tile.jpg');
const weightTileBg = require('../../../assets/images/journey/weight-gain-tile.jpg');

const PAGE_BG = '#FEF6F3';
const TRIMESTER_WORD: Record<1 | 2 | 3, string> = { 1: 'First', 2: 'Second', 3: 'Third' };

type Glyph = { ios: SFSymbol; android: AndroidSymbol };
type Panel = 'week' | 'timeline' | 'expect';

export default function MyJourneyTab() {
  const router = useRouter();
  const userId = useAuthStore((st) => st.user?.id);
  const snapshot = usePregnancyStore((st) => st.snapshot);
  const refreshSnapshot = usePregnancyStore((st) => st.refreshSnapshot);

  const [panel, setPanel] = useState<Panel>('week');
  const [hasUpcomingVisit, setHasUpcomingVisit] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const { unreadCount: unreadNotifications } = useMotherNotifications();

  const reload = useCallback(async () => {
    refreshSnapshot();
    if (!userId) return;
    try {
      const appts = await listAppointments(userId);
      setHasUpcomingVisit(
        appts.some((a) => a.status === 'scheduled' && Date.parse(a.scheduled_at) >= Date.now())
      );
    } catch {
      setHasUpcomingVisit(false);
    }
  }, [userId, refreshSnapshot]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload])
  );

  useRealtimeTable(['appointments', 'pregnancies'], () => void reload());

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  const tracking = !!snapshot?.isValid;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} tintColor={BC.plum} />
        }
      >
        <Image
          source={heroMother}
          style={styles.heroImg}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
        />

        <View style={styles.header}>
          <Image source={logoMark} style={styles.logo} accessibilityIgnoresInvertColors />
          <View style={styles.brand}>
            <Text style={styles.brandName}>Nneka</Text>
            <Text style={styles.brandSub}>Mother & Child Care</Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              onPress={() => router.push('/notifications')}
              hitSlop={8}
              style={({ pressed }) => [styles.bellBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={
                unreadNotifications > 0
                  ? `Notifications, ${unreadNotifications} unread`
                  : 'Notifications'
              }
            >
              <SymbolView
                name={{ ios: 'bell', android: 'notifications', web: 'notifications' }}
                tintColor={BC.plum}
                size={s(24)}
              />
              {unreadNotifications > 0 ? <View style={styles.bellDot} /> : null}
            </Pressable>
            <Pressable
              onPress={() => router.push('/(tabs)/profile')}
              hitSlop={6}
              style={({ pressed }) => [styles.profileBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Profile"
            >
              <SymbolView
                name={{ ios: 'person', android: 'person', web: 'person' }}
                tintColor={BC.plum}
                size={s(21)}
              />
            </Pressable>
          </View>
        </View>

        <View style={styles.heroCopy}>
          <Text style={styles.heroTitle}>My Journey</Text>
          <Text style={styles.heroSub}>Your personalised pregnancy tracker from conception to delivery.</Text>
          <View style={styles.heroRule} />
        </View>

        <View style={styles.content}>
          {tracking ? (
            <PregnancyCard snapshot={snapshot!} />
          ) : (
            <SetupCard onPress={() => router.push('/onboarding')} />
          )}

          <Text style={styles.sectionTitle}>Your Pregnancy Trackers</Text>
          <View style={styles.trackers}>
            <TrackerCard
              icon={<FeetIcon size={s(32)} />}
              title="Kick Counter"
              sub="Track your baby’s movements"
              background={kickTileBg}
              onPress={() => router.push('/journey/kicks')}
            />
            <TrackerCard
              icon={<StopwatchIcon size={s(30)} />}
              title="Contractions"
              sub="Time, length & frequency"
              background={contractionTileBg}
              onPress={() => router.push('/journey/contractions')}
            />
            <TrackerCard
              icon={<WeighScaleIcon size={s(30)} />}
              title="Weight Gain"
              sub="Log your weight and see your trend"
              background={weightTileBg}
              onPress={() => router.push('/check-in')}
            />
          </View>

          {tracking ? (
            <>
              <View style={styles.pills} accessibilityRole="tablist">
                <Pill
                  icon={(c) => <SproutIcon size={s(18)} color={c} />}
                  label="Baby Week by Week"
                  on={panel === 'week'}
                  onPress={() => setPanel('week')}
                />
                <Pill
                  glyph={{ ios: 'calendar', android: 'calendar_month' }}
                  label="Timeline"
                  on={panel === 'timeline'}
                  onPress={() => setPanel('timeline')}
                />
                <Pill
                  glyph={{ ios: 'lightbulb', android: 'lightbulb' }}
                  label="What to Expect"
                  on={panel === 'expect'}
                  onPress={() => setPanel('expect')}
                />
              </View>
              <JourneyPanel panel={panel} snapshot={snapshot!} />
            </>
          ) : null}

          <View style={styles.tip} accessible>
            <SymbolView
              name={{ ios: 'info.circle', android: 'info', web: 'info' }}
              tintColor={BC.plum}
              size={s(28)}
            />
            <Text style={styles.tipText}>
              {tracking && snapshot!.gestationalAgeWeeks >= 24
                ? 'Try to notice your baby’s usual movement pattern. Contact your care team if movements reduce, stop or change.'
                : 'Bleeding, severe pain, fever or anything that worries you? Contact your care team straight away.'}
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function PregnancyCard({ snapshot }: { snapshot: PregnancySnapshot }) {
  const { week } = pregnancyWeekDayDisplay(
    snapshot.gestationalAgeWeeks,
    snapshot.gestationalAgeWeekRemainderDays
  );
  const pct = Math.round(Math.max(0, Math.min(1, snapshot.progress)) * 100);
  const trimester = TRIMESTER_WORD[snapshot.trimester];

  return (
    <LinearGradient colors={BC.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
      <View style={styles.cardTop}>
        <View style={styles.flex}>
          <Text style={styles.cardOverline}>My Pregnancy</Text>
          <Text style={styles.cardTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
            {formatPregnancyWeekDay(
              snapshot.gestationalAgeWeeks,
              snapshot.gestationalAgeWeekRemainderDays
            )}
          </Text>
          <Text style={styles.cardMeta} numberOfLines={1}>
            {trimester} Trimester · {toGoLabel(snapshot.daysRemaining)}
          </Text>
          <View style={styles.barRow} accessible accessibilityLabel={`${pct} percent of pregnancy complete`}>
            <View style={styles.barTrack}>
              <View style={[styles.barFill, { width: `${Math.max(pct, 3)}%` }]} />
            </View>
            <Text style={styles.barPct}>{pct}%</Text>
          </View>
        </View>
        <View style={styles.fetusGlow}>
          <Image
            source={fetalImageFor(week)}
            style={styles.fetus}
            accessibilityLabel={`Illustration of a baby at week ${week}`}
          />
        </View>
      </View>

      <View style={styles.cardDivider} />

      <View style={styles.statsRow}>
        <Stat
          icon={<SymbolView name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }} tintColor={STAT_ICON} size={s(22)} />}
          label="Due Date"
          value={formatDueDate(snapshot.estimatedDueDate)}
        />
        <Stat
          icon={<HeartPulseIcon size={s(24)} color={STAT_ICON} />}
          label="Trimester"
          value={trimester}
          width="narrow"
        />
        <Stat
          icon={<SproutIcon size={s(24)} color={STAT_ICON} />}
          label="Gestational Age"
          width="wide"
          value={formatGestationalAge(
            snapshot.gestationalAgeWeeks,
            snapshot.gestationalAgeWeekRemainderDays
          )}
        />
      </View>
    </LinearGradient>
  );
}

function SetupCard({ onPress }: { onPress: () => void }) {
  return (
    <LinearGradient colors={BC.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
      <Text style={styles.cardOverline}>My Pregnancy</Text>
      <Text style={styles.cardTitle}>Set your due date</Text>
      <Text style={styles.cardMeta}>Add your last period or due date to start tracking week by week.</Text>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.setupBtn, pressed && styles.pressed]}
        accessibilityRole="button"
      >
        <Text style={styles.setupText}>Start tracking</Text>
      </Pressable>
    </LinearGradient>
  );
}

function JourneyPanel({ panel, snapshot }: { panel: Panel; snapshot: PregnancySnapshot }) {
  const router = useRouter();
  const week = snapshot.gestationalAgeWeeks;
  const guideWeek = Math.max(1, Math.min(42, week));
  const guideHref = `/pregnancy/week/${guideWeek}` as const;

  if (panel === 'timeline') {
    const focus = getNigeriaFocusForWeek(guideWeek);
    return (
      <PanelCard
        image={bellyImg}
        badge={`${TRIMESTER_WORD[snapshot.trimester]} trimester`}
        title={capitalize(toGoLabel(snapshot.daysRemaining))}
        body={`Due ${formatDueDate(snapshot.estimatedDueDate)}. ${focus.ancFocus}`}
        cta="See all weeks"
        onPress={() => router.push('/pregnancy/weeks')}
      />
    );
  }

  if (panel === 'expect') {
    const today = getDailyExpectation(snapshot.gestationalAgeDays);
    return (
      <PanelCard
        image={foodsImg}
        badge="Today"
        title={today.headline}
        body={`${today.expectToday} ${today.quickTip}`}
        cta="See full week guide"
        onPress={() => router.push(guideHref)}
      />
    );
  }

  const fetalWeek = Math.max(FETAL_MIN_WEEK, Math.min(FETAL_MAX_WEEK, week));
  const fetal = getFetalWeek(fetalWeek);
  const weighs = fetal.weightG < 1 ? 'weighs under 1 g' : `weighs about ${formatFetalWeight(fetal.weightG)}`;
  return (
    <PanelCard
      image={fetalImageFor(fetalWeek)}
      badge={`Week ${fetalWeek}`}
      title={`Your Baby at Week ${fetalWeek}`}
      body={`Your baby is about ${formatFetalLength(fetal.lengthCm)} (around the size of ${fetal.sizeLike}) and ${weighs}. ${fetal.facts[0] ?? ''}`}
      cta="See full week guide"
      onPress={() => router.push(`/pregnancy/week/${fetalWeek}`)}
    />
  );
}

function toGoLabel(daysRemaining: number) {
  if (daysRemaining <= 0) return 'due date reached';
  if (daysRemaining < 7) return `${daysRemaining} ${daysRemaining === 1 ? 'day' : 'days'} to go`;
  const weeks = Math.floor(daysRemaining / 7);
  return `${weeks} ${weeks === 1 ? 'week' : 'weeks'} to go`;
}

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const STAT_ICON = 'rgba(255,255,255,0.92)';

function Stat({
  icon,
  label,
  value,
  width,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  width?: 'wide' | 'narrow';
}) {
  return (
    <View style={[styles.stat, width === 'wide' && styles.statWide, width === 'narrow' && styles.statNarrow]}>
      {icon}
      <View style={styles.flex}>
        <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
          {label}
        </Text>
        <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
          {value}
        </Text>
      </View>
    </View>
  );
}

function ArrowDot() {
  return (
    <View style={styles.arrowDot}>
      <SymbolView
        name={{ ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' }}
        tintColor={BC.plum}
        size={s(13)}
        weight="bold"
      />
    </View>
  );
}

function TrackerCard({
  icon,
  title,
  sub,
  background,
  onPress,
}: {
  icon: ReactNode;
  title: string;
  sub: string;
  background: ImageSourcePropType;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.tracker, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${title}: ${sub}`}
    >
      <Image source={background} style={styles.trackerBg} resizeMode="cover" accessibilityIgnoresInvertColors />
      <View style={styles.trackerIcon}>{icon}</View>
      <View style={styles.trackerHead}>
        <Text style={styles.trackerTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
          {title}
        </Text>
        <ArrowDot />
      </View>
      <Text style={styles.trackerSub} numberOfLines={2}>
        {sub}
      </Text>
    </Pressable>
  );
}

function Pill({
  glyph,
  icon,
  label,
  on,
  onPress,
}: {
  glyph?: Glyph;
  icon?: (color: string) => ReactNode;
  label: string;
  on: boolean;
  onPress: () => void;
}) {
  const color = on ? BC.card : BC.plum;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.pill, on && styles.pillOn, pressed && styles.pressed]}
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
    >
      {icon
        ? icon(color)
        : glyph && (
            <SymbolView
              name={{ ios: glyph.ios, android: glyph.android, web: glyph.android }}
              tintColor={color}
              size={s(17)}
            />
          )}
      <Text
        style={[styles.pillText, on && styles.pillTextOn]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function PanelCard({
  image,
  badge,
  title,
  body,
  cta,
  onPress,
}: {
  image: ImageSourcePropType;
  badge: string;
  title: string;
  body: string;
  cta: string;
  onPress: () => void;
}) {
  return (
    <View style={styles.panel}>
      <View style={styles.panelImgWrap}>
        <Image source={image} style={styles.panelImg} resizeMode="cover" accessibilityIgnoresInvertColors />
        <View style={styles.panelBadge}>
          <Text style={styles.panelBadgeText} numberOfLines={1}>
            {badge}
          </Text>
        </View>
      </View>
      <View style={styles.panelCopy}>
        <Text style={styles.panelTitle} numberOfLines={2}>
          {title}
        </Text>
        <Text style={styles.panelBody} numberOfLines={5}>
          {body}
        </Text>
        <Pressable
          onPress={onPress}
          style={({ pressed }) => [styles.panelCta, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <Text style={styles.panelCtaText}>{cta}</Text>
          <SymbolView
            name={{ ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' }}
            tintColor={BC.plum}
            size={s(13)}
            weight="bold"
          />
        </Pressable>
      </View>
    </View>
  );
}

const HERO_W = s(200);
const FETUS = s(116);
const PANEL_IMG = s(162);

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: PAGE_BG },
  scroll: { paddingBottom: s(28) },
  flex: { flex: 1 },
  pressed: { opacity: 0.88 },

  heroImg: {
    position: 'absolute',
    top: s(34),
    right: s(4),
    width: HERO_W,
    height: HERO_W * (720 / 540),
  },

  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: H_PAD, height: s(58), gap: s(8) },
  logo: { width: s(48), height: s(48), borderRadius: s(24) },
  brand: { flex: 1 },
  brandName: { color: BC.plum, fontSize: s(23), lineHeight: s(27), fontWeight: '800' },
  brandSub: { color: BC.muted, fontSize: s(13.5), fontWeight: '600' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: s(14) },
  bellBtn: { padding: s(2) },
  bellDot: {
    position: 'absolute',
    top: s(1),
    right: s(1),
    width: s(9),
    height: s(9),
    borderRadius: s(4.5),
    backgroundColor: '#E8913A',
    borderWidth: 1.5,
    borderColor: PAGE_BG,
  },
  profileBtn: {
    width: s(44),
    height: s(44),
    borderRadius: s(22),
    backgroundColor: BC.card,
    alignItems: 'center',
    justifyContent: 'center',
    ...cardShadow,
  },

  heroCopy: { paddingHorizontal: H_PAD, paddingTop: s(10), width: s(300), gap: s(6), minHeight: s(160) },
  heroTitle: { color: BC.plum, fontSize: s(40), lineHeight: s(46), fontWeight: '800', letterSpacing: -0.5 },
  heroSub: { color: BC.ink, fontSize: s(15.5), lineHeight: s(21), width: s(270) },
  heroRule: { width: s(62), height: s(4), borderRadius: 2, backgroundColor: BC.gold, marginTop: s(10) },

  content: { paddingHorizontal: H_PAD, gap: s(16) },

  card: {
    borderRadius: s(24),
    paddingHorizontal: s(22),
    paddingTop: s(16),
    paddingBottom: s(14),
    gap: s(10),
    shadowColor: BC.plumDeep,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 16,
    elevation: 6,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: s(12) },
  cardOverline: { color: 'rgba(255,255,255,0.92)', fontSize: s(15), fontWeight: '600' },
  cardTitle: { color: BC.card, fontSize: s(32), lineHeight: s(36), fontWeight: '800', marginTop: s(2) },
  cardMeta: { color: 'rgba(255,255,255,0.88)', fontSize: s(14.5), lineHeight: s(20) },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: s(12), marginTop: s(10) },
  barTrack: {
    flex: 1,
    height: s(12),
    borderRadius: s(6),
    backgroundColor: 'rgba(255,255,255,0.25)',
    overflow: 'hidden',
  },
  barFill: { height: '100%', borderRadius: s(6), backgroundColor: BC.goldBright },
  barPct: { color: BC.card, fontSize: s(14.5), fontWeight: '800', minWidth: s(34), textAlign: 'right' },
  fetusGlow: {
    width: FETUS + s(8),
    height: FETUS + s(8),
    borderRadius: (FETUS + s(8)) / 2,
    backgroundColor: 'rgba(255,150,120,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: s(-6),
    shadowColor: '#FF9A7A',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 14,
  },
  fetus: { width: FETUS, height: FETUS, borderRadius: FETUS / 2 },
  cardDivider: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.3)', marginTop: s(4) },
  statsRow: { flexDirection: 'row', gap: s(6) },
  stat: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: s(7) },
  statWide: { flex: 1.25 },
  statNarrow: { flex: 0.85 },
  statLabel: { color: 'rgba(255,255,255,0.8)', fontSize: s(12), fontWeight: '600' },
  statValue: { color: BC.card, fontSize: s(13.5), fontWeight: '800', marginTop: s(1) },
  setupBtn: {
    alignSelf: 'flex-start',
    backgroundColor: BC.goldBright,
    borderRadius: 999,
    paddingHorizontal: s(18),
    paddingVertical: s(10),
    marginTop: s(4),
  },
  setupText: { color: BC.plumDeep, fontSize: s(14), fontWeight: '800' },

  sectionTitle: { color: BC.plum, fontSize: s(20), fontWeight: '800', marginTop: s(4), marginBottom: s(-4) },
  trackers: { flexDirection: 'row', gap: s(10) },
  tracker: {
    flex: 1,
    backgroundColor: BC.tile,
    borderRadius: s(18),
    borderWidth: 1,
    borderColor: BC.border,
    paddingVertical: s(12),
    paddingHorizontal: s(11),
    gap: s(6),
    overflow: 'hidden',
  },
  trackerBg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  trackerIcon: { height: s(32), justifyContent: 'center' },
  trackerHead: { flexDirection: 'row', alignItems: 'center', gap: s(4) },
  trackerTitle: { flex: 1, color: BC.ink, fontSize: s(15), fontWeight: '800' },
  trackerSub: { color: BC.muted, fontSize: s(12), lineHeight: s(16) },
  arrowDot: {
    width: s(24),
    height: s(24),
    borderRadius: s(12),
    backgroundColor: '#F6D9D8',
    alignItems: 'center',
    justifyContent: 'center',
  },

  pills: { flexDirection: 'row', gap: s(8) },
  pill: {
    flexGrow: 1,
    flexShrink: 1,
    height: s(38),
    paddingHorizontal: s(12),
    borderRadius: s(19),
    backgroundColor: BC.card,
    borderWidth: 1,
    borderColor: BC.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: s(6),
    ...cardShadow,
  },
  pillOn: { backgroundColor: BC.plum, borderColor: BC.plum },
  pillText: { flexShrink: 1, color: BC.ink, fontSize: s(13.5), fontWeight: '700' },
  pillTextOn: { color: BC.card },

  panel: {
    flexDirection: 'row',
    gap: s(14),
    backgroundColor: BC.card,
    borderRadius: s(20),
    borderWidth: 1,
    borderColor: BC.border,
    padding: s(12),
    ...cardShadow,
  },
  panelImgWrap: {
    width: PANEL_IMG,
    height: PANEL_IMG,
    borderRadius: s(18),
    overflow: 'hidden',
    backgroundColor: BC.peach,
  },
  panelImg: { width: '100%', height: '100%' },
  panelBadge: {
    position: 'absolute',
    left: s(10),
    bottom: s(10),
    maxWidth: PANEL_IMG - s(20),
    backgroundColor: BC.plum,
    borderRadius: s(14),
    paddingHorizontal: s(12),
    paddingVertical: s(5),
  },
  panelBadgeText: { color: BC.card, fontSize: s(13.5), fontWeight: '800' },
  panelCopy: { flex: 1, gap: s(6), paddingVertical: s(2) },
  panelTitle: { color: BC.plum, fontSize: s(19), lineHeight: s(24), fontWeight: '800' },
  panelBody: { color: BC.ink, fontSize: s(14.5), lineHeight: s(20) },
  panelCta: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: s(6),
    backgroundColor: BC.tile,
    borderRadius: s(18),
    paddingHorizontal: s(14),
    paddingVertical: s(8),
    marginTop: 'auto',
  },
  panelCtaText: { color: BC.plum, fontSize: s(14), fontWeight: '700' },

  tip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: s(12),
    backgroundColor: BC.tipBg,
    borderRadius: s(16),
    borderWidth: 1,
    borderColor: '#F3DFC9',
    paddingVertical: s(12),
    paddingHorizontal: s(14),
  },
  tipText: { flex: 1, color: BC.ink, fontSize: s(14), lineHeight: s(20) },
});
