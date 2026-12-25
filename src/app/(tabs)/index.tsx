import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Dimensions, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView } from 'expo-symbols';
import { SafeAreaView } from 'react-native-safe-area-context';
import { format } from 'date-fns';

import {
  BabySmileIcon,
  ChatSparkIcon,
  ChecklistLineIcon,
  CycleCalendarIcon,
  DoctorLineIcon,
  PregnancyLineIcon,
} from '@/components/home/HomeIcons';
import { LoadingState, Text } from '@/components/ui';
import { home as C } from '@/constants/homeDesign';
import { listAppointments } from '@/features/appointments/api';
import { useMotherNotifications } from '@/features/notifications/useNotifications';
import { fetchActivePregnancy } from '@/features/pregnancy/api';
import { formatPregnancyWeekDay } from '@/lib/pregnancy/calculations';
import { useRealtimeTable } from '@/lib/supabase/realtime';
import { useAuthStore } from '@/stores/authStore';
import { usePregnancyStore } from '@/stores/pregnancyStore';
import type { Appointment } from '@/types/database';

const logoMark = require('../../../assets/images/home/logo-clear.png');
const heroMother = require('../../../assets/images/home/v4/hero-mother.jpg');
const fetusImg = require('../../../assets/images/home/v4/fetus.jpg');

/** Layout is specified on the 470px-wide design canvas and scaled to the device. */
const SCREEN_W = Dimensions.get('window').width;
const s = (n: number) => Math.round(n * (SCREEN_W / 470) * 10) / 10;

const H_PAD = s(11);
const CONTENT_W = SCREEN_W - H_PAD * 2;
const FEATURE_GAP = s(5);
const FEATURE_W = (CONTENT_W - FEATURE_GAP * 3) / 4;

const TRIMESTER = { 1: 'First', 2: 'Second', 3: 'Third' } as const;
const PREG_TOP_BG = '#FCE8EC';

function shortDate(value?: string | Date | null, fallback = '—') {
  if (!value) return fallback;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? fallback : format(d, 'd MMM yyyy');
}

function Chevron({ color = C.white, size = s(13) }: { color?: string; size?: number }) {
  return (
    <SymbolView
      name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
      tintColor={color}
      size={size}
      weight="bold"
    />
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const user = useAuthStore((st) => st.user);
  const pregnancy = usePregnancyStore((st) => st.pregnancy);
  const snapshot = usePregnancyStore((st) => st.snapshot);
  const setPregnancy = usePregnancyStore((st) => st.setPregnancy);
  const [loading, setLoading] = useState(true);
  const [nextVisit, setNextVisit] = useState<Appointment | null>(null);
  const { unreadCount: unreadNotifications } = useMotherNotifications();

  const loadNextVisit = useCallback(() => {
    if (!user?.id) return;
    void listAppointments(user.id)
      .then((appointments) => {
        const now = Date.now();
        setNextVisit(
          appointments
            .filter((a) => a.status === 'scheduled' && new Date(a.scheduled_at).getTime() >= now)
            .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))[0] ?? null
        );
      })
      .catch(() => undefined);
  }, [user?.id]);

  useFocusEffect(loadNextVisit);

  useRealtimeTable(['appointments'], loadNextVisit);

  useRealtimeTable(['pregnancies'], () => {
    if (!user?.id) return;
    void fetchActivePregnancy(user.id)
      .then((active) => (active ? setPregnancy(active) : undefined))
      .catch(() => undefined);
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!user?.id) {
        setLoading(false);
        return;
      }
      try {
        const active = await fetchActivePregnancy(user.id);
        if (!cancelled && active) await setPregnancy(active);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id, setPregnancy]);

  const hasPregnancy = !!snapshot?.isValid;
  const weeks = snapshot?.gestationalAgeWeeks ?? 0;
  const weeksToGo = Math.max(0, Math.floor((snapshot?.daysRemaining ?? 0) / 7));
  const detailWeek = Math.max(1, weeks || 1);
  const progressPct = Math.round((snapshot?.progress ?? 0) * 100);
  const go = (href: Href) => () => router.push(href);

  if (loading) {
    return (
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
        <LoadingState />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Hero: brand header, headline and mother & baby photo */}
        <View style={styles.hero}>
          <Image source={heroMother} style={styles.heroImg} resizeMode="cover" />
          <LinearGradient
            colors={[C.pageBg, 'rgba(253,246,240,0)']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.heroImgFade}
            pointerEvents="none"
          />

          <View style={styles.header}>
            <View style={styles.brandRow}>
              <Image source={logoMark} style={styles.logo} accessibilityIgnoresInvertColors />
              <View>
                <Text style={styles.brandName}>Nneka</Text>
                <Text style={styles.brandSub}>Mother & Child Care</Text>
              </View>
            </View>
            <View style={styles.headerActions}>
              <Pressable
                onPress={go('/notifications')}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={
                  unreadNotifications > 0
                    ? `Notifications, ${unreadNotifications} unread`
                    : 'Notifications'
                }
                style={styles.headerBtn}
              >
                <SymbolView
                  name={{ ios: 'bell', android: 'notifications', web: 'notifications' }}
                  tintColor={C.maroon}
                  size={s(22)}
                />
                {unreadNotifications > 0 ? <View style={styles.bellDot} /> : null}
              </Pressable>
              <Pressable
                onPress={go('/(tabs)/profile')}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Profile"
                style={styles.headerBtn}
              >
                <SymbolView
                  name={{ ios: 'person', android: 'person', web: 'person' }}
                  tintColor={C.maroon}
                  size={s(22)}
                />
              </Pressable>
            </View>
          </View>

          <View style={styles.heroCopy}>
            <Text style={styles.heroTitle}>Your{'\n'}Motherhood{'\n'}Companion</Text>
            <Text style={styles.heroSub}>
              From pregnancy to age 5, trusted care, guidance and support for you and your child.
            </Text>
            <View style={styles.heroRule} />
          </View>
        </View>

        {/* Feature tiles */}
        <View style={styles.featureRow}>
          <FeatureTile
            title={'Pregnancy\nTracker'}
            colors={['#9C2252', '#6A0B30']}
            icon={<PregnancyLineIcon size={s(34)} />}
            onPress={go('/(tabs)/pregnancy')}
          />
          <FeatureTile
            title={'Period &\nCycle'}
            colors={['#F68A1E', '#E05A0C']}
            icon={<CycleCalendarIcon size={s(34)} />}
            onPress={go('/cycle')}
          />
          <FeatureTile
            title={'Baby\nCare'}
            caption="(0 – 5 years)"
            colors={['#13858C', '#0A5560']}
            icon={<BabySmileIcon size={s(34)} />}
            onPress={go('/baby-care')}
          />
          <FeatureTile
            title={'Ask\nNneka'}
            colors={['#9C47AE', '#6A2378']}
            icon={<ChatSparkIcon size={s(34)} />}
            onPress={go('/cycle/ask')}
          />
        </View>

        {/* My Pregnancy */}
        <View style={styles.pregCard}>
          <Pressable
            onPress={go(hasPregnancy ? `/pregnancy/week/${detailWeek}` : '/onboarding')}
            style={({ pressed }) => [styles.pregTop, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="My pregnancy"
          >
            <View style={styles.fetusWrap}>
              <Image source={fetusImg} style={styles.fetusImg} resizeMode="cover" />
              <LinearGradient
                colors={[PREG_TOP_BG, 'rgba(252,232,236,0)']}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 0.45, y: 0.5 }}
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
              />
            </View>
            <View style={styles.pregCopy}>
              <Text style={styles.pregEyebrow}>My Pregnancy</Text>
              <Text style={styles.pregWeek} numberOfLines={1} adjustsFontSizeToFit>
                {hasPregnancy
                  ? formatPregnancyWeekDay(
                      snapshot!.gestationalAgeWeeks,
                      snapshot!.gestationalAgeWeekRemainderDays
                    )
                  : 'Set up pregnancy'}
              </Text>
              <Text style={styles.pregMeta}>
                {hasPregnancy
                  ? `${TRIMESTER[snapshot!.trimester]} Trimester  ·  ${weeksToGo} ${weeksToGo === 1 ? 'week' : 'weeks'} to go`
                  : 'Add your due date to start tracking'}
              </Text>
              <View style={styles.progressRow}>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
                </View>
                <Text style={styles.progressLabel}>{progressPct}% complete</Text>
              </View>
            </View>
          </Pressable>
          <Pressable
            onPress={go('/(tabs)/care')}
            style={({ pressed }) => [styles.pregBottom, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Visits"
          >
            <View style={styles.pregStat}>
              <CalendarGlyph />
              <View>
                <Text style={styles.statLabel}>Due Date</Text>
                <Text style={styles.statValue}>{shortDate(pregnancy?.estimated_due_date)}</Text>
              </View>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.pregStat}>
              <CalendarGlyph />
              <View>
                <Text style={styles.statLabel}>Next Visit</Text>
                <Text style={styles.statValue}>{shortDate(nextVisit?.scheduled_at, 'Not set')}</Text>
              </View>
            </View>
            <View style={styles.chevCircle}>
              <Chevron color={C.maroon} />
            </View>
          </Pressable>
        </View>

        {/* Doctor and birth plan */}
        <View style={styles.actionRow}>
          <ActionCard
            title={'Talk to a\nDoctor'}
            bg="#F3E7F3"
            icon={<DoctorLineIcon size={s(44)} color={C.maroon} />}
            onPress={go('/doctors')}
          />
          <ActionCard
            title={'Birth Plan\n& Preparation'}
            bg="#FCEEE3"
            icon={<ChecklistLineIcon size={s(40)} color={C.maroon} />}
            onPress={go('/birth-prep')}
          />
        </View>

        {/* SOS */}
        <Pressable
          onPress={go('/sos')}
          style={({ pressed }) => [styles.sosShadow, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="SOS, get help now"
        >
          <LinearGradient
            colors={['#8E0E26', '#9B1630']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.sosCard}
          >
            <View style={styles.sosPhoneRing}>
              <View style={styles.sosPhone}>
                <SymbolView
                  name={{ ios: 'phone.fill', android: 'call', web: 'call' }}
                  tintColor={C.white}
                  size={s(24)}
                />
              </View>
            </View>
            <View style={styles.sosDivider} />
            <View style={styles.sosCopy}>
              <Text style={styles.sosTitle}>SOS – Get Help Now</Text>
              <Text style={styles.sosSub}>
                Quick assistance, share your location and reach trusted support instantly.
              </Text>
            </View>
            <View style={styles.sosChev}>
              <Chevron color="#8E0E26" size={s(14)} />
            </View>
          </LinearGradient>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function CalendarGlyph() {
  return (
    <SymbolView
      name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }}
      tintColor={C.maroon}
      size={s(22)}
    />
  );
}

function FeatureTile({
  title,
  caption,
  colors,
  icon,
  onPress,
}: {
  title: string;
  caption?: string;
  colors: [string, string];
  icon: ReactNode;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.featureShadow, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={title.replace('\n', ' ')}
    >
      <LinearGradient
        colors={colors}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={styles.featureTile}
      >
        {icon}
        <View style={styles.featureLabelRow}>
          <View style={styles.featureLabel}>
            <Text style={styles.featureTitle} numberOfLines={2}>
              {title}
            </Text>
            {caption ? <Text style={styles.featureCaption}>{caption}</Text> : null}
          </View>
          <Chevron />
        </View>
      </LinearGradient>
    </Pressable>
  );
}

function ActionCard({
  title,
  bg,
  icon,
  onPress,
}: {
  title: string;
  bg: string;
  icon: ReactNode;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.actionCard, { backgroundColor: bg }, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={title.replace('\n', ' ')}
    >
      {icon}
      <Text style={styles.actionTitle} numberOfLines={2} adjustsFontSizeToFit>
        {title}
      </Text>
      <Chevron color={C.maroon} size={s(14)} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.pageBg },
  scroll: { paddingBottom: s(24) },
  pressed: { opacity: 0.9 },

  hero: { height: s(310), overflow: 'hidden' },
  heroImg: {
    position: 'absolute',
    right: s(-30),
    top: s(44),
    width: s(330),
    height: s(330),
  },
  heroImgFade: {
    position: 'absolute',
    left: SCREEN_W - s(300),
    top: 0,
    bottom: 0,
    width: s(36),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: s(20),
    paddingRight: s(16),
    paddingTop: s(10),
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: s(6) },
  logo: { width: s(56), height: s(56), borderRadius: s(28) },
  brandName: {
    fontSize: s(27),
    lineHeight: s(30),
    fontWeight: '800',
    color: C.maroon,
    letterSpacing: -0.3,
  },
  brandSub: { fontSize: s(15), lineHeight: s(18), color: C.maroon, fontWeight: '500' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: s(10) },
  headerBtn: {
    width: s(44),
    height: s(44),
    borderRadius: s(22),
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#5A0A23',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  bellDot: {
    position: 'absolute',
    top: s(9),
    right: s(10),
    width: s(8),
    height: s(8),
    borderRadius: s(4),
    backgroundColor: '#F2701E',
    borderWidth: 1.5,
    borderColor: C.white,
  },
  heroCopy: { paddingLeft: s(20), marginTop: s(26), width: s(232) },
  heroTitle: {
    fontSize: s(32),
    lineHeight: s(35),
    fontWeight: '800',
    color: C.maroon,
    letterSpacing: -0.4,
  },
  heroSub: {
    fontSize: s(13.5),
    lineHeight: s(18),
    color: C.ink,
    marginTop: s(12),
  },
  heroRule: {
    width: s(56),
    height: s(3),
    borderRadius: 2,
    backgroundColor: '#F0A13A',
    marginTop: s(14),
  },

  featureRow: {
    flexDirection: 'row',
    gap: FEATURE_GAP,
    paddingHorizontal: H_PAD,
  },
  featureShadow: {
    borderRadius: s(16),
    shadowColor: '#3A0716',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 3,
  },
  featureTile: {
    width: FEATURE_W,
    height: s(106),
    borderRadius: s(16),
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: s(6),
    gap: s(6),
  },
  featureLabelRow: { flexDirection: 'row', alignItems: 'center', gap: s(4) },
  featureLabel: { alignItems: 'center' },
  featureTitle: {
    color: C.white,
    fontSize: s(14),
    lineHeight: s(17),
    fontWeight: '700',
    textAlign: 'center',
  },
  featureCaption: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: s(9.5),
    lineHeight: s(12),
  },

  pregCard: {
    marginTop: s(22),
    marginHorizontal: H_PAD,
    borderRadius: s(18),
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: '#F3E1E5',
    overflow: 'hidden',
    shadowColor: '#9A5263',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 2,
  },
  pregTop: { height: s(134), justifyContent: 'center', backgroundColor: PREG_TOP_BG },
  fetusWrap: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: s(210),
  },
  fetusImg: { width: '100%', height: '100%' },
  pregCopy: { paddingLeft: s(16), width: s(300) },
  pregEyebrow: { fontSize: s(18), lineHeight: s(22), fontWeight: '700', color: C.maroon },
  pregWeek: {
    fontSize: s(30),
    lineHeight: s(36),
    fontWeight: '800',
    color: C.maroon,
    letterSpacing: -0.4,
  },
  pregMeta: { fontSize: s(13.5), lineHeight: s(18), color: C.ink, marginTop: s(2) },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: s(12), marginTop: s(12) },
  progressTrack: {
    width: s(186),
    height: s(10),
    borderRadius: 999,
    backgroundColor: '#F3CAD5',
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 999, backgroundColor: '#9D0C51' },
  progressLabel: { fontSize: s(13), color: C.ink },
  pregBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: s(20),
    paddingRight: s(16),
    height: s(56),
    backgroundColor: C.white,
  },
  pregStat: { flexDirection: 'row', alignItems: 'center', gap: s(14), flex: 1 },
  statLabel: { fontSize: s(12), lineHeight: s(15), color: C.ink },
  statValue: { fontSize: s(15), lineHeight: s(19), fontWeight: '700', color: C.ink },
  statDivider: {
    width: 1,
    height: s(32),
    backgroundColor: '#E8D3D8',
    marginRight: s(20),
  },
  chevCircle: {
    width: s(30),
    height: s(30),
    borderRadius: s(15),
    backgroundColor: '#F6DCE3',
    alignItems: 'center',
    justifyContent: 'center',
  },

  actionRow: {
    flexDirection: 'row',
    gap: s(13),
    paddingHorizontal: H_PAD,
    marginTop: s(22),
  },
  actionCard: {
    flex: 1,
    height: s(74),
    borderRadius: s(16),
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: s(14),
    paddingRight: s(12),
    gap: s(10),
  },
  actionTitle: {
    flex: 1,
    fontSize: s(16),
    lineHeight: s(19.5),
    fontWeight: '700',
    color: C.maroon,
  },

  sosShadow: {
    marginTop: s(20),
    marginHorizontal: H_PAD,
    borderRadius: s(16),
    shadowColor: '#5A0A23',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  sosCard: {
    height: s(84),
    borderRadius: s(16),
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: s(16),
    paddingRight: s(16),
  },
  sosPhoneRing: {
    width: s(62),
    height: s(62),
    borderRadius: s(31),
    backgroundColor: 'rgba(255,120,120,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sosPhone: {
    width: s(50),
    height: s(50),
    borderRadius: s(25),
    backgroundColor: '#E2383C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sosDivider: {
    width: 1.5,
    height: s(46),
    backgroundColor: 'rgba(255,255,255,0.75)',
    marginHorizontal: s(14),
  },
  sosCopy: { flex: 1, paddingRight: s(10) },
  sosTitle: { fontSize: s(19), lineHeight: s(23), fontWeight: '800', color: C.white },
  sosSub: { fontSize: s(13), lineHeight: s(17), color: 'rgba(255,255,255,0.92)', marginTop: s(2) },
  sosChev: {
    width: s(32),
    height: s(32),
    borderRadius: s(16),
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
