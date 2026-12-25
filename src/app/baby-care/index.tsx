import { useCallback, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ImageSourcePropType,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import { SafeAreaView } from 'react-native-safe-area-context';
import { differenceInCalendarDays, format, parseISO, subYears } from 'date-fns';

import { DateField, Text } from '@/components/ui';
import {
  AppleIcon,
  BabyFaceLineIcon,
  ChecklistCalendarIcon,
  FeetIcon,
  FemaleIcon,
  MaleIcon,
  RulerIcon,
  ScaleIcon,
  SyringeIcon,
} from '@/components/babyCare/BabyCareIcons';
import {
  Banner,
  BCard,
  CardHeading,
  ChoiceChips,
  FieldLabel,
  IconBox,
  MeasureInput,
  MoreMenu,
  PrimaryButton,
} from '@/components/babyCare/parts';
import { BC, H_PAD, cardShadow, s } from '@/components/babyCare/theme';
import { getBabyCareMonthContent } from '@/content/babyCareMonths';
import { getBabyCareWeekContent } from '@/content/babyCareWeeks';
import { feedingStageForAge } from '@/content/babyFeeding';
import { milestoneBandForAge } from '@/content/babyMilestones';
import { omugwoDayFromBirth, OMUGWO_TOTAL_DAYS } from '@/content/omugwoDays';
import { getBabyCareSnapshot, listGrowthLogs, startBabyCare } from '@/features/babyCare/api';
import { useMotherNotifications } from '@/features/notifications/useNotifications';
import { startOmugwo } from '@/features/omugwo/api';
import {
  addDeliveredBaby,
  fetchActivePregnancy,
  fetchLatestDeliveredPregnancy,
  recordBirth,
} from '@/features/pregnancy/api';
import { ageInMonths, daysSinceBirth, friendlyAge } from '@/lib/babyCare/age';
import { growthSeries, latestWithChange, parseMeasurement } from '@/lib/babyCare/tracking';
import { formatFriendlyDate } from '@/lib/format';
import { syncAllReminders } from '@/lib/notifications/reminders/sync';
import { useRealtimeTable } from '@/lib/supabase/realtime';
import { useAuthStore } from '@/stores/authStore';
import { usePregnancyStore } from '@/stores/pregnancyStore';
import type { BabyGrowthLog, BabySex, Pregnancy } from '@/types/database';

const heroImg = require('../../../assets/images/baby-care/hero-mother-baby.jpg');
const logoMark = require('../../../assets/images/home/logo-clear.png');
const babyPortrait = require('../../../assets/images/home/child-baby.jpg');
const guideImg = require('../../../assets/images/baby-care/baby-growth-hero.jpg');
const clinicImg = require('../../../assets/images/baby-care/baby-clinic-hero.jpg');

type Snapshot = NonNullable<Awaited<ReturnType<typeof getBabyCareSnapshot>>>;

type HubCache = {
  userId: string;
  baby: Pregnancy | null;
  snapshot: Snapshot | null;
  growthLogs: BabyGrowthLog[];
};

let hubCache: HubCache | null = null;

type Glyph = { ios: SFSymbol; android: AndroidSymbol };

export default function BabyCareHubScreen() {
  const router = useRouter();
  const userId = useAuthStore((st) => st.user?.id);
  const activePregnancy = usePregnancyStore((st) => st.pregnancy);
  const setPregnancy = usePregnancyStore((st) => st.setPregnancy);
  const { unreadCount: unreadNotifications } = useMotherNotifications();

  const cached = hubCache && hubCache.userId === userId ? hubCache : null;
  const [snapshot, setSnapshot] = useState<Snapshot | null>(cached?.snapshot ?? null);
  const [baby, setBaby] = useState<Pregnancy | null>(cached?.baby ?? null);
  const [growthLogs, setGrowthLogs] = useState<BabyGrowthLog[]>(cached?.growthLogs ?? []);
  const [initialLoading, setInitialLoading] = useState(!cached);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showNext, setShowNext] = useState(false);

  const [birthDate, setBirthDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [birthWeight, setBirthWeight] = useState('');
  const [birthLength, setBirthLength] = useState('');
  const [sex, setSex] = useState<BabySex | null>(null);
  const [saving, setSaving] = useState(false);

  const reload = useCallback(async () => {
    if (!userId) return;
    void fetchActivePregnancy(userId)
      .then((active) => setPregnancy(active))
      .catch(() => undefined);

    const delivered = await fetchLatestDeliveredPregnancy(userId);
    if (!delivered?.birth_date) {
      setBaby(null);
      setSnapshot(null);
      setGrowthLogs([]);
      hubCache = { userId, baby: null, snapshot: null, growthLogs: [] };
      return;
    }

    setBaby(delivered);
    const [initialSnap, logs] = await Promise.all([
      getBabyCareSnapshot(delivered.id),
      listGrowthLogs(delivered.id),
    ]);
    let snap = initialSnap;
    if (!snap) {
      await startBabyCare({ userId, pregnancyId: delivered.id, birthDate: delivered.birth_date });
      snap = await getBabyCareSnapshot(delivered.id);
    }
    setSnapshot(snap);
    setGrowthLogs(logs);
    hubCache = { userId, baby: delivered, snapshot: snap, growthLogs: logs };

    void syncAllReminders(userId);
  }, [userId, setPregnancy]);

  useFocusEffect(
    useCallback(() => {
      void reload()
        .catch((e) => setError(e instanceof Error ? e.message : 'Could not load Baby Care.'))
        .finally(() => setInitialLoading(false));
    }, [reload])
  );

  useRealtimeTable(['pregnancies', 'baby_care_progress', 'baby_growth_logs'], () => {
    void reload().catch(() => undefined);
  });

  const saveBirth = async () => {
    if (!userId) return;
    const weight = parseMeasurement(birthWeight, 0.3, 8);
    const length = parseMeasurement(birthLength, 20, 80);
    if (weight === undefined) {
      setError('Enter the birth weight in kg, e.g. 3.2, or leave it empty.');
      return;
    }
    if (length === undefined) {
      setError('Enter the birth length in cm, e.g. 50, or leave it empty.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const details = {
        birthDate,
        birthWeightKg: weight,
        birthLengthCm: length,
        babySex: sex ?? 'unspecified',
      } as const;
      const delivered = activePregnancy?.id
        ? await recordBirth({ pregnancyId: activePregnancy.id, ...details })
        : await addDeliveredBaby({ userId, ...details });
      const born = delivered.birth_date!;
      if (daysSinceBirth(born) <= OMUGWO_TOTAL_DAYS) {
        await startOmugwo({ userId, pregnancyId: delivered.id, birthDate: born });
      }
      await startBabyCare({ userId, pregnancyId: delivered.id, birthDate: born });
      await setPregnancy(null);
      void syncAllReminders(userId, { force: true });
      setMessage('Congratulations! Your baby’s care plan is ready.');
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save your baby’s details.');
    } finally {
      setSaving(false);
    }
  };

  const birth = baby?.birth_date ?? null;
  const months = birth ? ageInMonths(birth) : 0;

  const omugwoDay = birth ? omugwoDayFromBirth(birth) : null;
  const showOmugwo = omugwoDay != null && omugwoDay <= OMUGWO_TOTAL_DAYS;

  const menuItems = [
    ...(showOmugwo
      ? [{ label: 'Omugwo recovery plan', ios: 'heart.text.square' as const, android: 'favorite' as const, onPress: () => router.push('/omugwo') }]
      : []),
    {
      label: 'Reminder settings',
      ios: 'bell' as const,
      android: 'notifications' as const,
      onPress: () => router.push('/(tabs)/profile'),
    },
    {
      label: 'Find a hospital',
      ios: 'cross.case' as const,
      android: 'local_hospital' as const,
      onPress: () => router.push('/hospital'),
    },
    {
      label: 'Emergency SOS',
      ios: 'exclamationmark.triangle' as const,
      android: 'emergency' as const,
      onPress: () => router.push('/sos'),
      danger: true,
    },
  ];

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.top}>
          <View style={styles.heroArt} pointerEvents="none">
            <View style={styles.heroHalo} />
            <Image source={heroImg} style={styles.heroImg} resizeMode="cover" accessibilityIgnoresInvertColors />
          </View>

          <View style={styles.header}>
            <Pressable
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              hitSlop={10}
              style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Back"
            >
              <SymbolView
                name={{ ios: 'chevron.left', android: 'arrow_back_ios', web: 'arrow_back_ios' }}
                tintColor={BC.plum}
                size={s(18)}
                weight="semibold"
              />
            </Pressable>
            <Image source={logoMark} style={styles.logo} accessibilityIgnoresInvertColors />
            <View style={styles.brand}>
              <Text style={styles.brandName}>Nneka</Text>
              <Text style={styles.brandSub}>Mother & Child Care</Text>
            </View>
            <View style={styles.headerActions}>
              <HeaderButton
                glyph={{ ios: 'bell', android: 'notifications' }}
                label={
                  unreadNotifications > 0
                    ? `Notifications, ${unreadNotifications} unread`
                    : 'Notifications'
                }
                showDot={unreadNotifications > 0}
                onPress={() => router.push('/notifications')}
              />
              <HeaderButton
                glyph={{ ios: 'ellipsis', android: 'more_horiz' }}
                label="More options"
                onPress={() => setMenuOpen(true)}
              />
            </View>
          </View>

          <View style={styles.heroCopy}>
            <Text style={styles.heroTitle}>Baby Care</Text>
            <Text style={styles.heroSub}>
              Your baby’s growth, vaccines, visits and development, from birth to age 5.
            </Text>
            <View style={styles.heroRule} />
          </View>
        </View>

        <View style={styles.content}>
          {initialLoading ? (
            <BCard style={styles.centered}>
              <ActivityIndicator color={BC.plum} />
            </BCard>
          ) : !baby || !snapshot ? (
            <>
              <LinearGradient colors={BC.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.babyCard}>
                <View style={styles.babyTop}>
                  <View style={styles.flex}>
                    <Text style={styles.babyOverline}>My Baby</Text>
                    <Text style={styles.babyTitle}>Welcome, little one</Text>
                    <Text style={styles.babyMeta}>
                      Record the birth below to start growth, vaccine and clinic visit tracking.
                    </Text>
                  </View>
                  <View style={styles.portraitRing}>
                    <Image source={babyPortrait} style={styles.portrait} accessibilityIgnoresInvertColors />
                  </View>
                </View>
              </LinearGradient>

              <BCard>
                <CardHeading
                  icon={<FeetIcon size={s(40)} />}
                  title="Add Baby Details"
                  subtitle="Record your baby’s birth details to get personalised care, reminders and growth tracking."
                />
                <View style={styles.field}>
                  <FieldLabel>Baby’s Date of Birth</FieldLabel>
                  <DateField
                    value={birthDate}
                    onChange={setBirthDate}
                    placeholder="Select date of birth"
                    accessibilityLabel="Baby’s date of birth"
                    maximumDate={new Date()}
                    minimumDate={subYears(new Date(), 5)}
                  />
                </View>
                <View style={styles.row}>
                  <View style={[styles.field, styles.flex]}>
                    <FieldLabel>Birth Weight (kg)</FieldLabel>
                    <MeasureInput
                      icon={<ScaleIcon size={s(20)} />}
                      value={birthWeight}
                      onChangeText={setBirthWeight}
                      placeholder="e.g. 3.2"
                      accessibilityLabel="Birth weight in kilograms"
                    />
                  </View>
                  <View style={[styles.field, styles.flex]}>
                    <FieldLabel>Birth Length (cm)</FieldLabel>
                    <MeasureInput
                      icon={<RulerIcon size={s(20)} />}
                      value={birthLength}
                      onChangeText={setBirthLength}
                      placeholder="e.g. 50"
                      accessibilityLabel="Birth length in centimetres"
                    />
                  </View>
                </View>
                <View style={styles.field}>
                  <FieldLabel>Sex</FieldLabel>
                  <ChoiceChips<BabySex>
                    value={sex}
                    onChange={setSex}
                    options={[
                      { value: 'boy', label: 'Boy', icon: (c) => <MaleIcon size={s(18)} color={c} /> },
                      { value: 'girl', label: 'Girl', icon: (c) => <FemaleIcon size={s(18)} color={c} /> },
                      { value: 'unspecified', label: 'Prefer not to say' },
                    ]}
                  />
                </View>
                {error ? <Banner tone="danger" message={error} /> : null}
                <PrimaryButton title="Record the Birth" loading={saving} onPress={() => void saveBirth()} />
              </BCard>

              <Pressable
                onPress={() => setShowNext((v) => !v)}
                style={({ pressed }) => [pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityState={{ expanded: showNext }}
              >
                <BCard>
                  <View style={styles.nextRow}>
                    <IconBox size={s(58)}>
                      <ChecklistCalendarIcon size={s(32)} />
                    </IconBox>
                    <View style={styles.flex}>
                      <Text style={styles.nextTitle}>What happens next?</Text>
                      <Text style={styles.nextSub}>
                        We’ll set up your baby’s vaccine schedule, growth tracker and key care reminders.
                      </Text>
                    </View>
                    <SymbolView
                      name={{
                        ios: showNext ? 'chevron.down' : 'chevron.right',
                        android: showNext ? 'expand_more' : 'chevron_right',
                        web: showNext ? 'expand_more' : 'chevron_right',
                      }}
                      tintColor={BC.ink}
                      size={s(16)}
                      weight="semibold"
                    />
                  </View>
                  {showNext ? (
                    <View style={styles.nextList}>
                      {[
                        ['Vaccine dates', 'Nigeria’s childhood vaccine schedule with reminders before each dose.'],
                        ['Clinic visits', 'Postnatal and well-baby check-ups added to your calendar.'],
                        ['Growth tracker', 'Birth measurements saved so you can follow weight and length over time.'],
                        ['Milestones & feeding', 'Age-matched development checklists and feeding guides up to age 5.'],
                        ['Omugwo', 'A 40-day recovery plan for you if your baby was born recently.'],
                      ].map(([t, d]) => (
                        <View key={t} style={styles.nextItem}>
                          <View style={styles.dot} />
                          <Text style={styles.nextItemText}>
                            <Text style={styles.bold}>{t}: </Text>
                            {d}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </BCard>
              </Pressable>
            </>
          ) : (
            <BabyDashboard
              baby={baby}
              snapshot={snapshot}
              growthLogs={growthLogs}
              ageMonths={months}
              showOmugwo={showOmugwo}
              omugwoDay={omugwoDay}
            />
          )}

          {message ? <Banner tone="success" message={message} /> : null}
          {error && baby ? <Banner tone="danger" message={error} /> : null}
        </View>
      </ScrollView>

      <MoreMenu visible={menuOpen} onClose={() => setMenuOpen(false)} items={menuItems} />
    </SafeAreaView>
  );
}

type Panel = 'guide' | 'milestones' | 'visits';

function BabyDashboard({
  baby,
  snapshot,
  growthLogs,
  ageMonths,
  showOmugwo,
  omugwoDay,
}: {
  baby: Pregnancy;
  snapshot: Snapshot;
  growthLogs: BabyGrowthLog[];
  ageMonths: number;
  showOmugwo: boolean;
  omugwoDay: number | null;
}) {
  const router = useRouter();
  const [panel, setPanel] = useState<Panel>('guide');
  const birth = baby.birth_date!;
  const guideMonth = Math.max(3, snapshot.month);
  const guidance =
    ageMonths < 24
      ? snapshot.useWeekly
        ? getBabyCareWeekContent(snapshot.week)
        : getBabyCareMonthContent(guideMonth)
      : null;
  const guideHref = snapshot.useWeekly
    ? `/baby-care/week/${snapshot.week}?current=${snapshot.week}`
    : `/baby-care/month/${guideMonth}`;

  const series = growthSeries(
    {
      date: birth,
      weightKg: baby.birth_weight_kg == null ? null : Number(baby.birth_weight_kg),
      lengthCm: baby.birth_length_cm == null ? null : Number(baby.birth_length_cm),
    },
    growthLogs
  );
  const weight = latestWithChange(series, 'weightKg');
  const length = latestWithChange(series, 'lengthCm');

  const band = milestoneBandForAge(ageMonths);
  const achieved = snapshot.progress?.achieved_milestone_keys ?? [];
  const bandDone = band.milestones.filter((m) => achieved.includes(m.key)).length;
  const stage = feedingStageForAge(ageMonths);

  const counted = snapshot.immunizations.filter((i) => i.status !== 'skipped');
  const vaccinesDone = counted.filter((i) => i.status === 'done').length;
  const vaccinePct = counted.length ? Math.round((vaccinesDone / counted.length) * 100) : 0;

  const nextVaccine = snapshot.nextImmunization;
  const growthLine = weight
    ? `${weight.value} kg${length ? ` · ${length.value} cm` : ''}`
    : 'Log weight and length';

  return (
    <>
      <LinearGradient colors={BC.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.babyCard}>
        <View style={styles.babyTop}>
          <View style={styles.flex}>
            <Text style={styles.babyOverline}>My Baby</Text>
            <Text style={styles.babyTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
              {capitalize(friendlyAge(birth))}
            </Text>
            <Text style={styles.babyMeta} numberOfLines={1}>
              {lifeStage(ageMonths)} · {nextVaccine ? `Next vaccine ${shortDue(nextVaccine.due_date)}` : 'Vaccines up to date'}
            </Text>
            <View
              style={styles.barRow}
              accessible
              accessibilityLabel={`${vaccinesDone} of ${counted.length} vaccines done`}
            >
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${Math.max(vaccinePct, 3)}%` }]} />
              </View>
              <Text style={styles.barPct}>{vaccinePct}%</Text>
            </View>
            <Text style={styles.barCaption}>
              {vaccinesDone} of {counted.length} vaccines done
            </Text>
          </View>
          <View style={styles.portraitRing}>
            <Image source={babyPortrait} style={styles.portrait} accessibilityIgnoresInvertColors />
          </View>
        </View>

        <View style={styles.babyDivider} />

        <View style={styles.statsRow}>
          <BabyStat glyph={{ ios: 'calendar', android: 'calendar_month' }} label="Born" value={format(parseISO(birth), 'd MMM yyyy')} />
          <BabyStat
            glyph={{ ios: 'figure.and.child.holdinghands', android: 'child_care' }}
            label="Stage"
            value={lifeStage(ageMonths)}
          />
          <BabyStat
            glyph={{ ios: 'scalemass', android: 'monitor_weight' }}
            label="Weight"
            value={weight ? `${weight.value} kg` : '—'}
          />
        </View>
      </LinearGradient>

      <Text style={styles.sectionTitle}>Your Baby Trackers</Text>
      <View style={styles.trackers}>
        <TrackerCard
          icon={<BabyFaceLineIcon size={s(30)} />}
          title="Growth"
          sub={growthLine}
          onPress={() => router.push('/baby-care/growth')}
        />
        <TrackerCard
          icon={<SyringeIcon size={s(30)} />}
          title="Vaccines"
          sub={nextVaccine ? dueLabel(nextVaccine.due_date) : 'All caught up'}
          onPress={() => router.push('/baby-care/immunizations')}
        />
        <TrackerCard
          icon={<AppleIcon size={s(30)} />}
          title="Feeding"
          sub={ageMonths < 12 ? `Log feeds · ${stage.label}` : stage.label}
          onPress={() => router.push('/baby-care/feeding')}
        />
      </View>

      <View style={styles.pills}>
        <Pill
          glyph={{ ios: 'leaf', android: 'eco' }}
          label={snapshot.useWeekly ? 'Week by Week' : 'Month by Month'}
          on={panel === 'guide'}
          onPress={() => setPanel('guide')}
        />
        <Pill
          glyph={{ ios: 'chart.bar', android: 'bar_chart' }}
          label="Milestones"
          on={panel === 'milestones'}
          onPress={() => setPanel('milestones')}
        />
        <Pill
          glyph={{ ios: 'calendar', android: 'calendar_month' }}
          label="Visits"
          on={panel === 'visits'}
          onPress={() => setPanel('visits')}
        />
      </View>

      {panel === 'guide' ? (
        <PanelCard
          image={guideImg}
          badge={snapshot.ageLabel}
          title={guidance ? `Your Baby at ${snapshot.ageLabel}` : `Growing up · ${band.label}`}
          body={guidance ? guidance.whatToExpect : stage.headline}
          cta={guidance ? (snapshot.useWeekly ? 'See full week guide' : 'See full month guide') : 'See milestones'}
          onPress={() => router.push(guidance ? guideHref : '/baby-care/milestones')}
        />
      ) : panel === 'milestones' ? (
        <PanelCard
          image={guideImg}
          badge={band.label}
          title={`${bandDone} of ${band.milestones.length} milestones`}
          body={`Tick off what your baby can do at ${band.label}. Share anything you are unsure about at the next clinic visit.`}
          progress={band.milestones.length ? bandDone / band.milestones.length : 0}
          cta="Open checklist"
          onPress={() => router.push('/baby-care/milestones')}
        />
      ) : (
        <PanelCard
          image={clinicImg}
          badge={snapshot.nextVisit ? shortDue(snapshot.nextVisit.due_date) : 'Up to date'}
          title={snapshot.nextVisit?.label ?? 'No visits due'}
          body={
            snapshot.nextVisit
              ? `${dueLabel(snapshot.nextVisit.due_date)}. Bring your baby’s health card for weighing and any due vaccines.`
              : 'All scheduled clinic visits are done. Keep your baby’s health card safe.'
          }
          cta="See all visits"
          onPress={() => router.push('/baby-care/visits')}
        />
      )}

      {showOmugwo ? (
        <Pressable
          onPress={() => router.push('/omugwo')}
          style={({ pressed }) => [styles.omugwo, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <IconBox size={s(48)}>
            <SymbolView
              name={{ ios: 'heart.text.square', android: 'favorite', web: 'favorite' }}
              tintColor={BC.plum}
              size={s(24)}
            />
          </IconBox>
          <View style={styles.flex}>
            <Text style={styles.trackerTitle}>
              Omugwo · Day {omugwoDay} of {OMUGWO_TOTAL_DAYS}
            </Text>
            <Text style={styles.trackerSub}>Today’s recovery tips for you and your baby.</Text>
          </View>
          <ArrowDot />
        </Pressable>
      ) : null}

      <Pressable
        onPress={() => router.push('/baby-care/illness')}
        style={({ pressed }) => [styles.tip, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="Know the danger signs"
      >
        <View style={styles.tipIcon}>
          <SymbolView
            name={{ ios: 'info.circle', android: 'info', web: 'info' }}
            tintColor={BC.plum}
            size={s(26)}
          />
        </View>
        <Text style={styles.tipText}>
          Not feeding, a fit, very sleepy or fast breathing? Take your baby to a hospital now.
        </Text>
        <Pressable
          onPress={() => router.push('/sos')}
          style={({ pressed }) => [styles.sosBtn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Emergency SOS"
        >
          <Text style={styles.sosText}>SOS</Text>
        </Pressable>
      </Pressable>
    </>
  );
}

function lifeStage(months: number) {
  if (months < 1) return 'Newborn';
  if (months < 12) return 'Infant';
  if (months < 36) return 'Toddler';
  return 'Preschooler';
}

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function shortDue(iso: string) {
  const days = differenceInCalendarDays(parseISO(iso), new Date());
  if (days < 0) return 'overdue';
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days <= 14) return `in ${days} days`;
  return `on ${format(parseISO(iso), 'd MMM')}`;
}

function dueLabel(iso: string) {
  const days = differenceInCalendarDays(parseISO(iso), new Date());
  if (days < 0) return `Was due ${formatFriendlyDate(iso)}`;
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  if (days <= 14) return `Due in ${days} days`;
  return `Due ${format(parseISO(iso), 'd MMM yyyy')}`;
}

function HeaderButton({
  glyph,
  label,
  showDot,
  onPress,
}: {
  glyph: Glyph;
  label: string;
  showDot?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.headerBtn, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <SymbolView
        name={{ ios: glyph.ios, android: glyph.android, web: glyph.android }}
        tintColor={BC.plum}
        size={s(21)}
      />
      {showDot ? <View style={styles.headerBtnDot} /> : null}
    </Pressable>
  );
}

function BabyStat({ glyph, label, value }: { glyph: Glyph; label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <SymbolView
        name={{ ios: glyph.ios, android: glyph.android, web: glyph.android }}
        tintColor="rgba(255,255,255,0.9)"
        size={s(22)}
      />
      <View style={styles.flex}>
        <Text style={styles.statLabel}>{label}</Text>
        <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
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
  onPress,
}: {
  icon: ReactNode;
  title: string;
  sub: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.tracker, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${title}: ${sub}`}
    >
      {icon}
      <View style={styles.trackerHead}>
        <Text style={styles.trackerTitle} numberOfLines={1}>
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

function Pill({ glyph, label, on, onPress }: { glyph: Glyph; label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.pill, on && styles.pillOn, pressed && styles.pressed]}
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
    >
      <SymbolView
        name={{ ios: glyph.ios, android: glyph.android, web: glyph.android }}
        tintColor={on ? BC.card : BC.plum}
        size={s(16)}
      />
      <Text style={[styles.pillText, on && styles.pillTextOn]} numberOfLines={1}>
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
  progress,
  onPress,
}: {
  image: ImageSourcePropType;
  badge: string;
  title: string;
  body: string;
  cta: string;
  progress?: number;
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
        <Text style={styles.panelTitle}>{title}</Text>
        {progress != null ? (
          <View style={styles.panelTrack}>
            <View style={[styles.panelFill, { width: `${Math.round(progress * 100)}%` }]} />
          </View>
        ) : null}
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

const HERO_IMG = s(212);
const PORTRAIT = s(112);
const PANEL_IMG = s(160);

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BC.bg },
  scroll: { paddingBottom: s(40) },
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: s(12) },
  field: { gap: s(8) },
  centered: { alignItems: 'center', justifyContent: 'center', minHeight: s(120) },
  pressed: { opacity: 0.88 },
  bold: { fontWeight: '700' },

  top: { minHeight: s(248) },
  heroArt: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  heroHalo: {
    position: 'absolute',
    right: s(-70),
    top: s(70),
    width: s(250),
    height: s(250),
    borderRadius: s(125),
    backgroundColor: BC.peach,
  },
  heroImg: {
    position: 'absolute',
    right: s(-22),
    top: s(54),
    width: HERO_IMG,
    height: HERO_IMG,
    borderRadius: HERO_IMG / 2,
  },

  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: H_PAD, height: s(60), gap: s(8) },
  backBtn: { width: s(28), height: s(40), justifyContent: 'center' },
  logo: { width: s(46), height: s(46), borderRadius: s(23) },
  brand: { flex: 1 },
  brandName: { color: BC.plum, fontSize: s(22), lineHeight: s(26), fontWeight: '800' },
  brandSub: { color: BC.muted, fontSize: s(13), fontWeight: '600' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: s(10) },
  headerBtn: {
    width: s(42),
    height: s(42),
    borderRadius: s(21),
    backgroundColor: BC.card,
    alignItems: 'center',
    justifyContent: 'center',
    ...cardShadow,
  },
  headerBtnDot: {
    position: 'absolute',
    top: s(9),
    right: s(9),
    width: s(8),
    height: s(8),
    borderRadius: s(4),
    backgroundColor: '#E8913A',
    borderWidth: 1.5,
    borderColor: BC.card,
  },

  heroCopy: { paddingHorizontal: H_PAD, paddingTop: s(14), width: s(270), gap: s(6) },
  heroTitle: { color: BC.plum, fontSize: s(40), lineHeight: s(46), fontWeight: '800', letterSpacing: -0.5 },
  heroSub: { color: BC.ink, fontSize: s(15.5), lineHeight: s(21) },
  heroRule: { width: s(60), height: s(4), borderRadius: 2, backgroundColor: BC.gold, marginTop: s(8) },

  content: { paddingHorizontal: H_PAD, gap: s(16), marginTop: s(8) },

  babyCard: {
    borderRadius: s(24),
    padding: s(20),
    gap: s(14),
    shadowColor: BC.plumDeep,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 16,
    elevation: 6,
  },
  babyTop: { flexDirection: 'row', alignItems: 'center', gap: s(12) },
  babyOverline: { color: 'rgba(255,255,255,0.9)', fontSize: s(15), fontWeight: '600' },
  babyTitle: { color: BC.card, fontSize: s(32), lineHeight: s(38), fontWeight: '800', marginTop: s(2) },
  babyMeta: { color: 'rgba(255,255,255,0.88)', fontSize: s(14.5), lineHeight: s(20), marginTop: s(2) },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: s(10), marginTop: s(12) },
  barTrack: { flex: 1, height: s(12), borderRadius: s(6), backgroundColor: 'rgba(255,255,255,0.22)', overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: s(6), backgroundColor: BC.goldBright },
  barPct: { color: BC.card, fontSize: s(15), fontWeight: '800', minWidth: s(40), textAlign: 'right' },
  barCaption: { color: 'rgba(255,255,255,0.75)', fontSize: s(12.5), marginTop: s(4) },
  portraitRing: {
    width: PORTRAIT + s(10),
    height: PORTRAIT + s(10),
    borderRadius: (PORTRAIT + s(10)) / 2,
    backgroundColor: 'rgba(255,190,170,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  portrait: { width: PORTRAIT, height: PORTRAIT, borderRadius: PORTRAIT / 2 },
  babyDivider: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.3)' },
  statsRow: { flexDirection: 'row', gap: s(8) },
  stat: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: s(8) },
  statLabel: { color: 'rgba(255,255,255,0.75)', fontSize: s(12.5), fontWeight: '600' },
  statValue: { color: BC.card, fontSize: s(14.5), fontWeight: '800' },

  sectionTitle: { color: BC.plum, fontSize: s(21), fontWeight: '800', marginTop: s(4), marginBottom: s(-4) },
  trackers: { flexDirection: 'row', gap: s(10) },
  tracker: {
    flex: 1,
    backgroundColor: BC.tile,
    borderRadius: s(18),
    borderWidth: 1,
    borderColor: BC.border,
    padding: s(12),
    gap: s(8),
  },
  trackerHead: { flexDirection: 'row', alignItems: 'center', gap: s(6) },
  trackerTitle: { flex: 1, color: BC.ink, fontSize: s(16), fontWeight: '800' },
  trackerSub: { color: BC.muted, fontSize: s(13), lineHeight: s(18) },
  arrowDot: {
    width: s(26),
    height: s(26),
    borderRadius: s(13),
    backgroundColor: '#F6D9D8',
    alignItems: 'center',
    justifyContent: 'center',
  },

  pills: { flexDirection: 'row', gap: s(8) },
  pill: {
    height: s(44),
    paddingHorizontal: s(14),
    borderRadius: s(22),
    backgroundColor: BC.card,
    borderWidth: 1,
    borderColor: BC.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: s(7),
    ...cardShadow,
  },
  pillOn: { backgroundColor: BC.plum, borderColor: BC.plum },
  pillText: { color: BC.ink, fontSize: s(14), fontWeight: '700' },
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
  panelImgWrap: { width: PANEL_IMG, height: PANEL_IMG + s(10), borderRadius: s(18), overflow: 'hidden', backgroundColor: BC.peach },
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
  panelTrack: { height: s(8), borderRadius: s(4), backgroundColor: BC.tile, overflow: 'hidden' },
  panelFill: { height: '100%', borderRadius: s(4), backgroundColor: BC.plum },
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

  omugwo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: s(12),
    backgroundColor: BC.card,
    borderRadius: s(18),
    borderWidth: 1,
    borderColor: BC.border,
    padding: s(14),
    ...cardShadow,
  },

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
  tipIcon: { width: s(30), alignItems: 'center' },
  tipText: { flex: 1, color: BC.ink, fontSize: s(14), lineHeight: s(20) },
  sosBtn: {
    height: s(34),
    paddingHorizontal: s(14),
    borderRadius: s(17),
    backgroundColor: BC.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sosText: { color: BC.card, fontSize: s(13.5), fontWeight: '800' },

  nextRow: { flexDirection: 'row', alignItems: 'center', gap: s(14) },
  nextTitle: { color: BC.plum, fontSize: s(19), fontWeight: '800' },
  nextSub: { color: BC.ink, fontSize: s(14), lineHeight: s(19), marginTop: s(2) },
  nextList: { gap: s(8), paddingTop: s(4) },
  nextItem: { flexDirection: 'row', gap: s(10), alignItems: 'flex-start' },
  dot: { width: s(7), height: s(7), borderRadius: s(4), backgroundColor: BC.gold, marginTop: s(7) },
  nextItemText: { flex: 1, color: BC.ink, fontSize: s(14), lineHeight: s(20) },
});
