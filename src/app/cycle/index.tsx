/**
 * Cycle Intelligence — Today Overview.
 * CLINICAL REVIEW REQUIRED — educational estimates only; not contraception.
 */

import { useEffect, useRef, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { format } from 'date-fns';

import { CalendarLegend, MonthCalendar } from '@/components/cycle/MonthCalendar';
import { Body, CycleHeader, Disclaimer, ErrorText, InsightCard, Panel } from '@/components/cycle/CycleUI';
import { Button, LoadingState, Screen, Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import { spacing } from '@/constants/theme';
import { ENERGY_SCALE, MOOD_SCALE } from '@/content/cycle/mood';
import { PHASE_META } from '@/content/cycle/phases';
import { SYMPTOM_BY_CODE } from '@/content/cycle/symptoms';
import { useCycleSnapshot, useSexualActivity } from '@/features/cycle/hooks';
import { addDaysKey, keyToDisplayDate } from '@/lib/cycle/dates';
import { buildDailyCycleSummary } from '@/lib/cycle/dailySummary';
import { assessPregnancyAwareness } from '@/lib/cycle/pregnancyAwareness';

const logoMark = require('../../../assets/images/home/logo-clear.png');
const greetingFlower = require('../../../assets/images/cycle/cycle-greeting-flower.jpg');
const bodyWoman = require('../../../assets/images/cycle/cycle-body-woman.jpg');

const PAGE_BG = '#FDF9F7';
const HERO_BG = '#5D1229';
const BURGUNDY = '#8A1538';
const INK = '#2A1820';
const MUTED = '#6E5A63';

const d = (key: string, fmt: string) => format(keyToDisplayDate(key), fmt);

function greetingForNow() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function Icon({
  ios,
  android,
  color,
  size,
}: {
  ios: SFSymbol;
  android: string;
  color: string;
  size: number;
}) {
  return (
    <SymbolView
      name={{ ios, android: android as never, web: android as never }}
      tintColor={color}
      size={size}
    />
  );
}

export default function CycleOverviewScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { data: s, isLoading, error, refetch } = useCycleSnapshot();
  const sexualEntries = useSexualActivity(!!s?.profile?.sexual_log_enabled);
  const redirected = useRef(false);
  const [month, setMonth] = useState(() => new Date());

  useEffect(() => {
    if (!s || redirected.current) return;
    if (s.needsSetup) {
      redirected.current = true;
      router.push('/cycle/setup');
    }
  }, [router, s]);

  if (isLoading || !s) {
    return (
      <Screen>
        <CycleHeader title="Your Cycle Today" />
        {error ? (
          <>
            <ErrorText message={error instanceof Error ? error.message : 'Could not load your cycle.'} />
            <Button title="Try again" variant="outline" onPress={() => void refetch()} />
          </>
        ) : (
          <LoadingState label="Loading your cycle…" />
        )}
      </Screen>
    );
  }

  const { prediction, phase } = s;
  const go = (href: Href) => () => router.push(href);

  const todayLog = s.recentDayLogs.find((l) => l.log_date === s.today) ?? null;
  const moodValue = todayLog?.mood ? MOOD_SCALE[todayLog.mood - 1] ?? 'Logged' : 'Tap to log';
  const energyValue = todayLog?.energy ? ENERGY_SCALE[todayLog.energy - 1] ?? 'Logged' : 'Tap to log';
  const firstSymptomCode = todayLog?.symptoms[0]?.symptom_code;
  const symptomValue = firstSymptomCode
    ? SYMPTOM_BY_CODE.get(firstSymptomCode)?.label ?? firstSymptomCode
    : todayLog
      ? 'None'
      : 'Tap to log';

  const awareness = s.profile?.sexual_log_enabled
    ? assessPregnancyAwareness({
        entries: sexualEntries.data ?? [],
        lastPeriodStart: s.latestPeriod?.start_date ?? null,
        prediction,
        today: s.today,
      })
    : null;

  const phaseLabel = phase?.isLate
    ? 'Late period'
    : phase?.phase
      ? PHASE_META[phase.phase].name
      : 'Cycle';

  const heroHeadline =
    !prediction || !phase
      ? ''
      : phase.isLate
        ? `Period ${phase.daysLate} day${phase.daysLate === 1 ? '' : 's'} late`
        : s.periodInProgress || phase.phase === 'menstrual'
          ? 'Your period is ongoing'
          : `Cycle day ${phase.cycleDay}`;

  const heroDateLabel =
    !prediction || !phase
      ? ''
      : phase.isLate
        ? 'Was expected on'
        : s.periodInProgress || phase.phase === 'menstrual'
          ? 'Expected to end around'
          : 'Next period expected';

  const heroDateValue =
    !prediction || !phase
      ? ''
      : phase.isLate
        ? d(prediction.nextPeriodStart, 'EEE, d MMM')
        : s.periodInProgress || phase.phase === 'menstrual'
          ? d(addDaysKey(s.latestPeriod?.start_date ?? prediction.basedOnCycleStart, prediction.periodLength - 1), 'EEE, d MMM')
          : d(prediction.nextPeriodStart, 'EEE, d MMM');

  const dailySummary = prediction
    ? buildDailyCycleSummary({
        prediction,
        date: s.today,
        latestPeriodEnd:
          s.latestPeriod?.start_date === prediction.basedOnCycleStart
            ? s.latestPeriod?.end_date ?? null
            : null,
      })
    : null;
  const cycleUpdateTitle = dailySummary?.title ?? 'Cycle update';
  const cycleUpdateBody =
    dailySummary?.body ??
    s.dailyTip ??
    s.body?.selfCare[0] ??
    (phase?.phase ? PHASE_META[phase.phase].tagline : 'Listen to your body and rest when you need to.');

  const loggedDates = new Set(s.recentDayLogs.map((l) => l.log_date));
  const intimacyDates = new Set((sexualEntries.data ?? []).map((e) => e.activity_date));
  const fertileRange = prediction
    ? `${d(prediction.fertileStart, 'd MMM')} – ${d(prediction.fertileEnd, 'd MMM')}`
    : '';

  return (
    <View style={styles.safe}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 6 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Top bar */}
        <View style={styles.topBar}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Profile and home"
            style={styles.profileBtn}
          >
            <Icon ios="person" android="person" color={INK} size={19} />
          </Pressable>

          <View style={styles.brandCenter}>
            <View style={styles.brandRow}>
              <Image source={logoMark} style={styles.logo} accessibilityIgnoresInvertColors />
              <Text style={styles.brandName}>Nneka</Text>
            </View>
            <Text style={styles.brandSub}>Women’s Health Companion</Text>
          </View>

          <Pressable
            onPress={go('/cycle/notifications')}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Cycle notifications and alerts"
            style={styles.bellBtn}
          >
            <Icon ios="bell" android="notifications" color={INK} size={22} />
            <View style={styles.bellDot} />
          </Pressable>
        </View>

        {/* Greeting + Floral Accent */}
        <View style={styles.greetingWrap}>
          <View style={styles.flowerArt} pointerEvents="none">
            <Image source={greetingFlower} style={styles.flowerImg} resizeMode="cover" accessibilityIgnoresInvertColors />
            <LinearGradient
              colors={[PAGE_BG, 'rgba(253,249,247,0)']}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 0.55, y: 0.5 }}
              style={StyleSheet.absoluteFill}
            />
          </View>
          <Text style={styles.greetingTitle} accessibilityRole="header">
            {greetingForNow()}
          </Text>
          <Text style={styles.greetingSub}>Here’s your cycle update for today.</Text>
        </View>

        {!prediction || !phase ? (
          <Panel tone="blush">
            <Text style={styles.sectionTitle}>Start tracking your cycle</Text>
            <Body>
              Add your last period and usual cycle length. Nneka will estimate your next period, phases and
              fertile window — and get more personal as you log.
            </Body>
            <Button title="Set up Cycle Intelligence" onPress={go('/cycle/setup')} />
          </Panel>
        ) : (
          <>
            {/* Calendar + Phase Summary (no dark background) */}
            <View style={styles.heroCard}>
              <MonthCalendar
                month={month}
                onMonthChange={setMonth}
                days={s.calendar}
                selectedDate={null}
                onSelectDate={(key) => router.push(`/cycle/day/${key}`)}
                today={s.today}
                loggedDates={loggedDates}
                intimacyDates={intimacyDates}
                suggestedTestDate={awareness?.suggestedTestDate ?? null}
                safeRange={{
                  start: prediction.basedOnCycleStart,
                  end: addDaysKey(prediction.nextPeriodStart, -1),
                }}
                style={styles.calendarFlat}
              />

              <View style={styles.heroDetails}>
                <View style={styles.phasePill}>
                  <Icon ios="drop.fill" android="water_drop" color={BURGUNDY} size={11} />
                  <Text style={styles.phasePillText} numberOfLines={1}>
                    {phaseLabel}
                  </Text>
                </View>

                <Text style={styles.heroHeadline}>{heroHeadline}</Text>

                <View style={styles.heroDateRow}>
                  <Icon ios="calendar" android="calendar_today" color={MUTED} size={15} />
                  <Text style={styles.heroDateInline}>
                    {heroDateLabel} <Text style={styles.heroDateValue}>{heroDateValue}</Text>
                  </Text>
                </View>

                <Pressable
                  onPress={go('/cycle/log-period')}
                  accessibilityRole="button"
                  accessibilityLabel="Log period"
                  style={({ pressed }) => [styles.logPeriodBtn, pressed && styles.pressed]}
                >
                  <View style={styles.logPeriodPlus}>
                    <Icon ios="plus" android="add" color={BURGUNDY} size={12} />
                  </View>
                  <Text style={styles.logPeriodText}>Log period</Text>
                </Pressable>
              </View>

              <CalendarLegend showTestDate={!!awareness?.suggestedTestDate} />
            </View>

            {phase.isLate ? (
              <InsightCard
                icon="calendar.badge.exclamationmark"
                androidIcon="event_busy"
                title={`Period ${phase.daysLate} day${phase.daysLate === 1 ? '' : 's'} later than estimated`}
                body="Cycle variation is common. See possible reasons, an optional check-in, and when to consider a pregnancy test."
                onPress={go('/cycle/delayed')}
              />
            ) : null}

            {awareness?.suggestedTestDate ? (
              <InsightCard
                icon="exclamationmark.shield"
                androidIcon="health_and_safety"
                title={`Suggested pregnancy test: ${d(awareness.suggestedTestDate, 'EEE, d MMM')}`}
                body={
                  awareness.withinEmergencyContraceptionWindow
                    ? 'Unprotected or unsure-protection sex was logged recently. Emergency contraception is most effective within 3–5 days, and a home pregnancy test is most informative from the date shown.'
                    : 'Based on unprotected or unsure-protection sexual activity logged since your last period, a home pregnancy test is most informative from this date onward.'
                }
                onPress={go('/cycle/calendar')}
              />
            ) : null}

            {/* How are you feeling today? */}
            <Pressable
              onPress={go(`/cycle/day/${s.today}`)}
              accessibilityRole="button"
              accessibilityLabel="How are you feeling today? Open daily log"
              style={({ pressed }) => [styles.feelingBtn, pressed && styles.pressed]}
            >
              <View style={styles.feelingIconCircle}>
                <Icon ios="face.smiling" android="mood" color={BURGUNDY} size={20} />
              </View>
              <View style={styles.feelingTextCol}>
                <Text style={styles.feelingTitle}>How are you feeling today?</Text>
                <Text style={styles.feelingSub} numberOfLines={1}>
                  {todayLog
                    ? `${moodValue} · ${energyValue} · ${symptomValue}`
                    : 'Log your mood, energy, flow & symptoms'}
                </Text>
              </View>
              <Icon ios="chevron.right" android="chevron_right" color={MUTED} size={14} />
            </Pressable>

            {/* Cycle overview timeline */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionTitle}>Cycle overview</Text>
              <Pressable
                onPress={go('/cycle/calendar')}
                accessibilityRole="button"
                accessibilityLabel="Cycle overview timeline"
                style={({ pressed }) => [styles.timelineCard, pressed && styles.pressed]}
              >
                <View style={styles.timelineRow}>
                  {[
                    {
                      label: 'Period',
                      value: d(prediction.nextPeriodStart, 'd MMM'),
                      bar: '#F29EB0',
                      circle: '#FAD6DE',
                      iconColor: BURGUNDY,
                      ios: 'drop.fill' as SFSymbol,
                      android: 'water_drop',
                    },
                    {
                      label: 'Fertile window',
                      value: fertileRange,
                      bar: '#B8D8BA',
                      circle: '#DCF0DD',
                      iconColor: '#246B35',
                      ios: 'leaf.fill' as SFSymbol,
                      android: 'eco',
                    },
                    {
                      label: 'Ovulation',
                      value: d(prediction.ovulationDate, 'd MMM'),
                      bar: '#F6D394',
                      circle: '#FCEAC8',
                      iconColor: '#C57D16',
                      ios: 'target' as SFSymbol,
                      android: 'adjust',
                    },
                  ].map((seg) => (
                    <View key={seg.label} style={styles.timelineCol}>
                      <View style={styles.timelineTrackWrap}>
                        <View style={[styles.timelineBar, { backgroundColor: seg.bar }]} />
                        <View style={[styles.timelineCircle, { backgroundColor: seg.circle }]}>
                          <Icon ios={seg.ios} android={seg.android} color={seg.iconColor} size={14} />
                        </View>
                      </View>
                      <Text style={styles.timelineLabel}>{seg.label}</Text>
                      <Text style={styles.timelineValue} numberOfLines={1} adjustsFontSizeToFit>
                        {seg.value}
                      </Text>
                    </View>
                  ))}
                </View>
              </Pressable>
            </View>

            {/* Cycle update */}
            <Pressable
              onPress={go('/cycle/body-week')}
              accessibilityRole="button"
              accessibilityLabel={`Cycle update. ${cycleUpdateTitle}. ${cycleUpdateBody}`}
              style={({ pressed }) => [styles.bodyCard, pressed && styles.pressed]}
            >
              <View style={styles.bodyIconCircle}>
                <Icon ios="heart.text.square" android="favorite" color={BURGUNDY} size={18} />
              </View>
              <View style={styles.bodyTextCol}>
                <Text style={styles.bodyCardEyebrow}>CYCLE UPDATE</Text>
                <Text style={styles.bodyCardTitle}>{cycleUpdateTitle}</Text>
                <Text style={styles.bodyCardSub} numberOfLines={4}>
                  {cycleUpdateBody}
                </Text>
              </View>
              <Image source={bodyWoman} style={styles.bodyWomanImg} resizeMode="cover" accessibilityIgnoresInvertColors />
            </Pressable>

            {/* Coming up */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionTitle}>Coming up</Text>
              <View style={styles.comingRow}>
                {[
                  {
                    label: 'Next period',
                    value: d(prediction.nextPeriodStart, 'd MMM'),
                    bg: '#FAF0F0',
                    iconColor: BURGUNDY,
                    ios: 'calendar' as SFSymbol,
                    android: 'calendar_today',
                    href: '/cycle/calendar' as Href,
                  },
                  {
                    label: 'Fertile window',
                    value: fertileRange,
                    bg: '#F1F7F1',
                    iconColor: '#246B35',
                    ios: 'leaf.fill' as SFSymbol,
                    android: 'eco',
                    href: '/cycle/learn' as Href,
                  },
                  {
                    label: 'Ovulation',
                    value: d(prediction.ovulationDate, 'd MMM'),
                    bg: '#FBF5EA',
                    iconColor: '#C57D16',
                    ios: 'target' as SFSymbol,
                    android: 'adjust',
                    href: '/cycle/insights' as Href,
                  },
                ].map((card) => (
                  <Pressable
                    key={card.label}
                    onPress={go(card.href)}
                    accessibilityRole="button"
                    accessibilityLabel={`${card.label}: ${card.value}`}
                    style={({ pressed }) => [styles.comingCard, { backgroundColor: card.bg }, pressed && styles.pressed]}
                  >
                    <Icon ios={card.ios} android={card.android} color={card.iconColor} size={16} />
                    <Text style={styles.comingLabel} numberOfLines={1}>
                      {card.label}
                    </Text>
                    <Text style={styles.comingValue} numberOfLines={1} adjustsFontSizeToFit>
                      {card.value}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </>
        )}

        <Disclaimer />
      </ScrollView>
    </View>
  );
}

const cardShadow = {
  shadowColor: '#5D1229',
  shadowOpacity: 0.05,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 3 },
  elevation: 2,
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: PAGE_BG },
  scroll: {
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.xl,
    gap: 16,
  },
  pressed: { opacity: 0.85 },

  /* Top bar */
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  profileBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: '#EFE4E6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandCenter: { alignItems: 'center' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  logo: { width: 28, height: 28 },
  brandName: { fontSize: 22, fontWeight: '800', color: INK, lineHeight: 26, letterSpacing: -0.3 },
  brandSub: { fontSize: 11, lineHeight: 14, color: MUTED, fontWeight: '500' },
  bellBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#C8102E',
    borderWidth: 1.5,
    borderColor: PAGE_BG,
  },

  /* Greeting */
  greetingWrap: {
    marginHorizontal: -spacing.base,
    paddingHorizontal: spacing.base,
    paddingVertical: 4,
    minHeight: 62,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  flowerArt: {
    position: 'absolute',
    right: -14,
    top: -18,
    width: 170,
    height: 112,
  },
  flowerImg: { width: '100%', height: '100%' },
  greetingTitle: {
    fontSize: 25,
    lineHeight: 30,
    fontWeight: '800',
    color: INK,
    letterSpacing: -0.4,
  },
  greetingSub: {
    fontSize: 13,
    lineHeight: 18,
    color: MUTED,
    marginTop: 2,
  },

  /* Calendar + Phase Summary (clean, no dark background) */
  heroCard: {
    backgroundColor: 'transparent',
    gap: 14,
  },
  calendarFlat: {
    backgroundColor: C.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#F1E6E8',
    ...cardShadow,
  },
  heroDetails: {
    alignItems: 'center',
    gap: 8,
  },
  phasePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F8E6EC',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  phasePillText: {
    fontSize: 12,
    lineHeight: 15,
    fontWeight: '700',
    color: BURGUNDY,
  },
  heroHeadline: {
    fontSize: 20,
    lineHeight: 25,
    fontWeight: '800',
    color: INK,
    textAlign: 'center',
  },
  heroDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  heroDateInline: {
    fontSize: 12,
    lineHeight: 17,
    color: MUTED,
  },
  heroDateValue: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
    color: INK,
  },
  logPeriodBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: BURGUNDY,
    borderRadius: 999,
    paddingLeft: 10,
    paddingRight: 16,
    paddingVertical: 9,
    marginTop: 4,
  },
  logPeriodPlus: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logPeriodText: {
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '700',
    color: C.white,
  },

  /* Sections */
  sectionBlock: { gap: 10 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '800',
    color: INK,
  },
  editLink: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '700',
    color: BURGUNDY,
  },

  /* My daily log */
  feelingBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: C.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  feelingIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F6E8EC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  feelingTextCol: {
    flex: 1,
    gap: 2,
  },
  feelingTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
    color: INK,
  },
  feelingSub: {
    fontSize: 12,
    lineHeight: 16,
    color: MUTED,
  },
  logRow: { flexDirection: 'row', gap: 10 },
  logCard: {
    flex: 1,
    backgroundColor: C.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#F1E6E8',
    padding: 12,
    gap: 4,
    ...cardShadow,
  },
  logCardLabel: {
    fontSize: 11,
    lineHeight: 14,
    color: MUTED,
    marginTop: 4,
  },
  logCardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  logCardValue: {
    flex: 1,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '800',
    color: INK,
  },

  /* Cycle overview timeline */
  timelineCard: {
    backgroundColor: '#FAF1EF',
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 14,
  },
  timelineRow: {
    flexDirection: 'row',
    gap: 8,
  },
  timelineCol: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  timelineTrackWrap: {
    width: '100%',
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 8,
    borderRadius: 4,
  },
  timelineCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FAF1EF',
  },
  timelineLabel: {
    fontSize: 11,
    lineHeight: 14,
    color: MUTED,
    fontWeight: '500',
  },
  timelineValue: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '800',
    color: INK,
  },

  /* Your body this week */
  bodyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAF0EE',
    borderRadius: 18,
    paddingLeft: 14,
    overflow: 'hidden',
    minHeight: 88,
    gap: 10,
  },
  bodyIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F6DFE2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyTextCol: {
    flex: 1,
    paddingVertical: 12,
    gap: 3,
  },
  bodyCardEyebrow: {
    fontSize: 10,
    lineHeight: 13,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: BURGUNDY,
  },
  bodyCardTitle: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '800',
    color: INK,
  },
  bodyCardSub: {
    fontSize: 12,
    lineHeight: 16,
    color: MUTED,
  },
  bodyWomanImg: {
    width: 84,
    height: 88,
  },

  /* Coming up */
  comingRow: { flexDirection: 'row', gap: 10 },
  comingCard: {
    flex: 1,
    borderRadius: 16,
    padding: 12,
    gap: 5,
  },
  comingLabel: {
    fontSize: 11,
    lineHeight: 14,
    color: MUTED,
    marginTop: 2,
  },
  comingValue: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '800',
    color: INK,
  },
});
