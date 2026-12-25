import { useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ImageSourcePropType,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BC, H_PAD, SERIF, cardShadow, s } from '@/components/babyCare/theme';
import { Text } from '@/components/ui';
import {
  FETAL_MIN_WEEK,
  formatFetalLength,
  formatFetalWeight,
  getFetalWeek,
} from '@/content/fetalDevelopment';
import { fetalImageFor } from '@/content/fetalImages';
import { getNigeriaFocusForWeek } from '@/content/nigeriaPregnancyFocus';
import { getLocalWeekContent } from '@/content/pregnancyWeeks';
import { clampPregnancyWeek } from '@/lib/pregnancy/calculations';
import { usePregnancyStore } from '@/stores/pregnancyStore';

const bodyImages: Record<1 | 2 | 3, ImageSourcePropType[]> = {
  1: [
    require('../../../../assets/images/pregnancy-week/week-body-trimester-1.jpg'),
    require('../../../../assets/images/pregnancy-week/week-body-t1-rest.jpg'),
  ],
  2: [
    require('../../../../assets/images/pregnancy-week/week-body-trimester-2.jpg'),
    require('../../../../assets/images/pregnancy-week/week-body-t2-stretch.jpg'),
  ],
  3: [
    require('../../../../assets/images/pregnancy-week/week-body-trimester-3.jpg'),
    require('../../../../assets/images/pregnancy-week/week-body-t3-bag.jpg'),
  ],
};
const antenatalImages: ImageSourcePropType[] = [
  require('../../../../assets/images/pregnancy-week/week-antenatal-visit.jpg'),
  require('../../../../assets/images/pregnancy-week/week-antenatal-scan.jpg'),
  require('../../../../assets/images/pregnancy-week/week-antenatal-vitamins.jpg'),
];
const malariaImages: ImageSourcePropType[] = [
  require('../../../../assets/images/pregnancy-week/week-malaria-net.jpg'),
  require('../../../../assets/images/pregnancy-week/week-malaria-window.jpg'),
];
const nutritionImages: ImageSourcePropType[] = [
  require('../../../../assets/images/pregnancy-week/week-nutrition.jpg'),
  require('../../../../assets/images/pregnancy-week/week-nutrition-moimoi.jpg'),
  require('../../../../assets/images/pregnancy-week/week-nutrition-breakfast.jpg'),
];

function pickForWeek<T>(list: T[], week: number, offset = 0): T {
  return list[(week - 1 + offset) % list.length];
}

const MAX_WEEK = 42;
const FULL_TERM = 40;
const WEEKS = Array.from({ length: MAX_WEEK }, (_, i) => i + 1);
const CHIP_W = s(62);
const CHIP_GAP = s(10);
const LINE = '#F0E8E6';

type Glyph = { ios: SFSymbol; android: AndroidSymbol };

function trimesterOf(week: number): 1 | 2 | 3 {
  if (week <= 13) return 1;
  if (week <= 27) return 2;
  return 3;
}

export default function WeekDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ week: string }>();
  const week = clampPregnancyWeek(Number(params.week) || 1);
  const snapshot = usePregnancyStore((st) => st.snapshot);
  const currentWeek = snapshot?.isValid ? clampPregnancyWeek(snapshot.gestationalAgeWeeks) : null;
  const isLocked = currentWeek !== null && week > currentWeek;

  const content = getLocalWeekContent(week);
  const nigeria = getNigeriaFocusForWeek(week);
  const trimester = trimesterOf(week);
  const hasFetal = week >= FETAL_MIN_WEEK;
  const fetal = getFetalWeek(week);
  const weeksToGo = Math.max(0, FULL_TERM - week);
  const progress = Math.min(1, week / FULL_TERM);

  const goTo = (n: number) => {
    if (currentWeek !== null && n > currentWeek) return;
    router.replace(`/pregnancy/week/${n}`);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <IconButton glyph={{ ios: 'chevron.left', android: 'arrow_back' }} label="Back" onPress={() => router.back()} />
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Week {week}</Text>
          <Text style={styles.headerSub}>{nigeria.trimesterLabel}</Text>
        </View>
        <IconButton
          glyph={{ ios: 'square.grid.2x2', android: 'grid_view' }}
          label="All weeks"
          onPress={() => router.push('/pregnancy/weeks')}
        />
      </View>

      <WeekStrip week={week} currentWeek={currentWeek} onSelect={goTo} />

      {isLocked && currentWeek !== null ? (
        <View style={styles.lockedScreen}>
          <View style={styles.lockedBadge}>
            <SymbolView name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} tintColor={BC.plum} size={s(32)} />
          </View>
          <Text style={styles.lockedTitle}>Week {week} is locked</Text>
          <Text style={styles.lockedBody}>
            This week will unlock when you reach week {week} of your pregnancy. You are currently on week {currentWeek}.
          </Text>
          <PrimaryButton title={`Go to Week ${currentWeek}`} onPress={() => goTo(currentWeek)} />
        </View>
      ) : (
      <ScrollView key={week} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={['#FCEEEC', '#FFF8F6']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <View style={styles.heroText}>
            <Text style={styles.heroKicker}>
              {currentWeek === week ? 'You are here' : `${nigeria.trimesterLabel}`}
            </Text>
            <Text style={styles.heroTitle}>Week {week}</Text>
            {hasFetal ? (
              <>
                <Text style={styles.heroLead}>Your baby is about the size of</Text>
                <Text style={styles.heroSize}>{fetal.sizeLike}</Text>
              </>
            ) : (
              <Text style={styles.heroLead}>
                Your pregnancy is just beginning. Weeks are counted from the first day of your last period.
              </Text>
            )}
          </View>
          <View style={styles.heroImgWrap}>
            <Image
              source={hasFetal ? fetalImageFor(week) : pickForWeek(bodyImages[1], week)}
              style={styles.heroImg}
              resizeMode="cover"
              accessibilityLabel={hasFetal ? `Illustration of baby at week ${week}` : 'Pregnant mother'}
            />
          </View>
        </LinearGradient>

        <View style={styles.statsRow}>
          <Stat label="Length" value={hasFetal ? formatFetalLength(fetal.lengthCm) : 'Too early'} />
          <View style={styles.statDivider} />
          <Stat label="Weight" value={hasFetal ? formatFetalWeight(fetal.weightG) : 'Too early'} />
          <View style={styles.statDivider} />
          <Stat label="Trimester" value={['First', 'Second', 'Third'][trimester - 1]} />
        </View>

        <View style={styles.progressBlock}>
          <View style={styles.progressLabels}>
            <View style={styles.progressLeftRow}>
              <SymbolView
                name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }}
                tintColor={BC.plum}
                size={s(15)}
              />
              <Text style={styles.progressLeft}>
                Week {week} of {FULL_TERM}
              </Text>
            </View>
            <Text style={styles.progressRight}>
              {weeksToGo > 0 ? `${weeksToGo} ${weeksToGo === 1 ? 'week' : 'weeks'} to go` : 'Full term'}
            </Text>
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${progress * 100}%` }]} />
          </View>
        </View>

        <View style={styles.notice}>
          <SymbolView name={{ ios: 'info.circle', android: 'info', web: 'info' }} tintColor={BC.warn} size={s(18)} />
          <Text style={styles.noticeText}>
            Not a substitute for hospital care. Confirm medicines and visit timing with your doctor or midwife.
          </Text>
        </View>

        <Section
          glyph={{ ios: 'heart.circle', android: 'favorite' }}
          eyebrow="Baby"
          title="Your baby this week"
        >
          <Body>{content.babyDevelopment}</Body>
          {hasFetal ? fetal.facts.map((f) => <Bullet key={f}>{f}</Bullet>) : null}
          {hasFetal ? (
            <Text style={styles.footnote}>
              {fetal.measure === 'crown-rump' ? 'Length measured from head to bottom.' : 'Length measured from head to heel.'}{' '}
              Every baby grows at their own pace.
            </Text>
          ) : null}
        </Section>

        <Section
          image={hasFetal ? pickForWeek(bodyImages[trimester], week) : undefined}
          glyph={{ ios: 'figure.stand', android: 'pregnant_woman' }}
          eyebrow="Mother"
          title="Your body"
        >
          <Body>{content.motherChanges}</Body>
          <Body muted>{content.whatToExpect}</Body>
          <Highlight glyph={{ ios: 'lightbulb', android: 'lightbulb' }} title="Tip for this week">
            {content.guidance}
          </Highlight>
        </Section>

        <Section
          image={pickForWeek(antenatalImages, week)}
          glyph={{ ios: 'stethoscope', android: 'medical_services' }}
          eyebrow="Antenatal Care"
          title="Your clinic care"
        >
          <Body>{nigeria.ancFocus}</Body>
          <Body muted>{content.antenatalCare}</Body>
          <Text style={styles.subhead}>Medicines to ask about</Text>
          <View style={styles.chips}>
            {nigeria.medicinesAsk.map((m) => (
              <View key={m} style={styles.chip}>
                <Text style={styles.chipText}>{m}</Text>
              </View>
            ))}
          </View>
          <PrimaryButton
            title="Open Antenatal Care visit guide"
            onPress={() => router.push(`/anc/${nigeria.ancPackId}`)}
          />
        </Section>

        <Section
          image={pickForWeek(malariaImages, week)}
          glyph={{ ios: 'shield.lefthalf.filled', android: 'shield' }}
          eyebrow="Protection"
          title="Malaria prevention"
        >
          <Body>{nigeria.malariaFocus}</Body>
        </Section>

        <Section
          image={pickForWeek(nutritionImages, week)}
          glyph={{ ios: 'leaf', android: 'eco' }}
          eyebrow="Nutrition"
          title="Eat well this week"
        >
          <Body>{nigeria.nutritionLocal}</Body>
          <Body muted>{content.nutrition}</Body>
        </Section>

        <Section
          glyph={{ ios: 'checklist', android: 'checklist' }}
          eyebrow="To do"
          title="This week’s checklist"
        >
          {nigeria.thingsToDo.map((t) => (
            <CheckItem key={t}>{t}</CheckItem>
          ))}
          <CheckItem>{content.preparation}</CheckItem>
        </Section>

        <Section
          glyph={{ ios: 'questionmark.bubble', android: 'help' }}
          eyebrow="At your visit"
          title="Questions for your clinic"
        >
          {nigeria.askAtClinic.map((q, i) => (
            <View key={q} style={styles.qRow}>
              <View style={styles.qNum}>
                <Text style={styles.qNumText}>{i + 1}</Text>
              </View>
              <Text style={styles.qText}>{q}</Text>
            </View>
          ))}
        </Section>

        <View style={styles.danger}>
          <View style={styles.dangerHead}>
            <View style={styles.dangerIcon}>
              <SymbolView
                name={{ ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }}
                tintColor="#FFFFFF"
                size={s(18)}
              />
            </View>
            <Text style={styles.dangerTitle}>Get help now if you notice</Text>
          </View>
          <Text style={styles.dangerBody}>{nigeria.dangerSigns}</Text>
          <Text style={styles.dangerBodyMuted}>{content.warningSigns}</Text>
          <Pressable
            onPress={() => router.push('/sos')}
            style={({ pressed }) => [styles.sosBtn, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <SymbolView name={{ ios: 'phone.fill', android: 'call', web: 'call' }} tintColor="#FFFFFF" size={s(20)} />
            <Text style={styles.sosText}>Open SOS</Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => router.push('/check-in')}
          style={({ pressed }) => [styles.checkIn, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <View style={styles.checkInIcon}>
            <SymbolView name={{ ios: 'face.smiling', android: 'mood', web: 'mood' }} tintColor={BC.plum} size={s(22)} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.checkInTitle}>How are you feeling?</Text>
            <Text style={styles.checkInSub}>Do a quick check in</Text>
          </View>
          <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} tintColor={BC.muted} size={s(16)} />
        </Pressable>

        <View style={styles.navRow}>
          {week > 1 ? (
            <NavCard direction="prev" week={week - 1} onPress={() => goTo(week - 1)} />
          ) : (
            <View style={styles.flex} />
          )}
          {week < MAX_WEEK ? (
            <NavCard
              direction="next"
              week={week + 1}
              locked={currentWeek !== null && week + 1 > currentWeek}
              onPress={() => goTo(week + 1)}
            />
          ) : (
            <View style={styles.flex} />
          )}
        </View>
      </ScrollView>
      )}
    </SafeAreaView>
  );
}

function WeekStrip({
  week,
  currentWeek,
  onSelect,
}: {
  week: number;
  currentWeek: number | null;
  onSelect: (n: number) => void;
}) {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const width = useRef(0);

  const scrollToWeek = (animated: boolean) => {
    const x = (week - 1) * (CHIP_W + CHIP_GAP) - (width.current - CHIP_W) / 2 + H_PAD;
    ref.current?.scrollTo({ x: Math.max(0, x), animated });
  };

  useEffect(() => {
    if (width.current) scrollToWeek(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [week]);

  return (
    <View style={styles.stripWrap}>
      <ScrollView
        ref={ref}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.strip}
        onLayout={(e) => {
          width.current = e.nativeEvent.layout.width;
          scrollToWeek(false);
        }}
      >
        {WEEKS.map((n) => {
          const active = n === week;
          const locked = currentWeek !== null && n > currentWeek;
          const completed = currentWeek !== null && n < currentWeek;
          return (
            <Pressable
              key={n}
              disabled={locked}
              onPress={() => onSelect(n)}
              style={({ pressed }) => [
                styles.calCard,
                active && styles.calCardActive,
                locked && styles.calCardLocked,
                pressed && !locked && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: active, disabled: locked }}
              accessibilityLabel={locked ? `Week ${n}, locked` : `Week ${n}`}
            >
              <View style={[styles.calTop, active && styles.calTopActive, locked && styles.calTopLocked]}>
                <Text style={[styles.calTopText, active && styles.calTopTextActive, locked && styles.calTopTextLocked]}>
                  WEEK
                </Text>
              </View>
              <View style={styles.calBody}>
                <Text style={[styles.calNum, active && styles.calNumActive, locked && styles.calNumLocked]}>{n}</Text>
                <View style={styles.calFoot}>
                  {locked ? (
                    <SymbolView
                      name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }}
                      tintColor="#A79CA4"
                      size={s(11)}
                    />
                  ) : currentWeek === n ? (
                    <View style={[styles.nowDot, active && styles.nowDotActive]} />
                  ) : completed ? (
                    <SymbolView
                      name={{ ios: 'checkmark', android: 'check', web: 'check' }}
                      tintColor={active ? '#F3D9E6' : BC.success}
                      size={s(11)}
                    />
                  ) : null}
                </View>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function IconButton({ glyph, label, onPress }: { glyph: Glyph; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <SymbolView name={{ ...glyph, web: glyph.android }} tintColor={BC.plum} size={s(20)} />
    </Pressable>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Section({
  image,
  glyph,
  eyebrow,
  title,
  children,
}: {
  image?: ImageSourcePropType;
  glyph: Glyph;
  eyebrow: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      {image ? <Image source={image} style={styles.sectionImg} resizeMode="cover" accessibilityIgnoresInvertColors /> : null}
      <View style={styles.sectionBody}>
        <View style={styles.sectionHead}>
          <View style={styles.sectionIcon}>
            <SymbolView name={{ ...glyph, web: glyph.android }} tintColor={BC.plum} size={s(18)} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.eyebrow}>{eyebrow}</Text>
            <Text style={styles.sectionTitle}>{title}</Text>
          </View>
        </View>
        {children}
      </View>
    </View>
  );
}

function Body({ children, muted }: { children: ReactNode; muted?: boolean }) {
  return <Text style={[styles.body, muted && styles.bodyMuted]}>{children}</Text>;
}

function Bullet({ children }: { children: ReactNode }) {
  return (
    <View style={styles.bulletRow}>
      <View style={styles.bulletDot} />
      <Text style={styles.bulletText}>{children}</Text>
    </View>
  );
}

function CheckItem({ children }: { children: ReactNode }) {
  return (
    <View style={styles.checkRow}>
      <SymbolView
        name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }}
        tintColor={BC.success}
        size={s(20)}
      />
      <Text style={styles.checkText}>{children}</Text>
    </View>
  );
}

function Highlight({ glyph, title, children }: { glyph: Glyph; title: string; children: ReactNode }) {
  return (
    <View style={styles.highlight}>
      <SymbolView name={{ ...glyph, web: glyph.android }} tintColor={BC.gold} size={s(18)} />
      <View style={styles.flex}>
        <Text style={styles.highlightTitle}>{title}</Text>
        <Text style={styles.highlightText}>{children}</Text>
      </View>
    </View>
  );
}

function PrimaryButton({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
      accessibilityRole="button"
    >
      <Text style={styles.primaryBtnText}>{title}</Text>
      <SymbolView name={{ ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' }} tintColor="#FFFFFF" size={s(16)} />
    </Pressable>
  );
}

function NavCard({
  direction,
  week,
  locked,
  onPress,
}: {
  direction: 'prev' | 'next';
  week: number;
  locked?: boolean;
  onPress: () => void;
}) {
  const prev = direction === 'prev';
  return (
    <Pressable
      disabled={locked}
      onPress={onPress}
      style={({ pressed }) => [
        styles.navCard,
        !prev && !locked && styles.navCardNext,
        locked && styles.navCardLocked,
        pressed && !locked && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityState={{ disabled: locked }}
      accessibilityLabel={locked ? `Week ${week}, locked` : `${prev ? 'Previous' : 'Next'} week, week ${week}`}
    >
      {prev ? (
        <SymbolView name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }} tintColor={BC.plum} size={s(16)} />
      ) : null}
      <View style={[styles.flex, !prev && styles.alignEnd]}>
        <Text style={styles.navHint}>{locked ? 'Locked' : prev ? 'Previous' : 'Next'}</Text>
        <Text style={[styles.navWeek, locked && styles.navWeekLocked]}>Week {week}</Text>
      </View>
      {!prev ? (
        <SymbolView
          name={
            locked
              ? { ios: 'lock.fill', android: 'lock', web: 'lock' }
              : { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }
          }
          tintColor={locked ? BC.muted : BC.plum}
          size={s(16)}
        />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFFFFF' },
  flex: { flex: 1 },
  alignEnd: { alignItems: 'flex-end' },
  pressed: { opacity: 0.75 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: H_PAD,
    paddingTop: s(6),
    paddingBottom: s(10),
  },
  headerCenter: { flex: 1, alignItems: 'center' },
  headerTitle: { fontSize: s(19), fontWeight: '700', color: BC.ink },
  headerSub: { fontSize: s(13), color: BC.muted, marginTop: s(1) },
  iconBtn: {
    width: s(42),
    height: s(42),
    borderRadius: s(21),
    borderWidth: 1,
    borderColor: LINE,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },

  stripWrap: { borderBottomWidth: 1, borderBottomColor: LINE, backgroundColor: '#FFFFFF' },
  strip: { paddingHorizontal: H_PAD, paddingTop: s(4), paddingBottom: s(14), gap: CHIP_GAP },
  calCard: {
    width: CHIP_W,
    borderRadius: s(14),
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE1DE',
    overflow: 'hidden',
    ...cardShadow,
  },
  calCardActive: {
    backgroundColor: BC.plum,
    borderColor: BC.plum,
  },
  calCardLocked: {
    backgroundColor: '#F7F5F5',
    borderColor: '#ECE9E9',
    shadowOpacity: 0,
    elevation: 0,
  },
  calTop: {
    paddingVertical: s(4),
    alignItems: 'center',
    backgroundColor: '#FBF0EE',
  },
  calTopActive: {
    backgroundColor: BC.plumDeep,
  },
  calTopLocked: {
    backgroundColor: '#EFECEC',
  },
  calTopText: {
    fontSize: s(9.5),
    fontWeight: '700',
    letterSpacing: 0.7,
    color: BC.plum,
  },
  calTopTextActive: {
    color: '#F3D9E6',
  },
  calTopTextLocked: {
    color: '#9C9199',
  },
  calBody: {
    paddingTop: s(6),
    paddingBottom: s(7),
    alignItems: 'center',
    justifyContent: 'center',
  },
  calNum: {
    fontSize: s(20),
    lineHeight: s(24),
    fontWeight: '700',
    color: BC.ink,
  },
  calNumActive: {
    color: '#FFFFFF',
  },
  calNumLocked: {
    color: '#9C9199',
  },
  calFoot: {
    height: s(14),
    marginTop: s(2),
    alignItems: 'center',
    justifyContent: 'center',
  },
  nowDot: { width: s(6), height: s(6), borderRadius: s(3), backgroundColor: BC.gold },
  nowDotActive: { backgroundColor: BC.goldBright },

  lockedScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: s(32),
    gap: s(14),
  },
  lockedBadge: {
    width: s(76),
    height: s(76),
    borderRadius: s(38),
    backgroundColor: BC.iconBox,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: s(4),
  },
  lockedTitle: { fontFamily: SERIF, fontSize: s(28), lineHeight: s(34), fontWeight: '700', color: BC.ink, textAlign: 'center' },
  lockedBody: { fontSize: s(15), lineHeight: s(22), color: BC.muted, textAlign: 'center', marginBottom: s(8) },

  scroll: { paddingHorizontal: H_PAD, paddingTop: s(18), paddingBottom: s(40), gap: s(18) },

  hero: {
    borderRadius: s(24),
    flexDirection: 'row',
    alignItems: 'center',
    padding: s(18),
    minHeight: s(190),
  },
  heroText: { flex: 1, paddingRight: s(10) },
  heroKicker: {
    fontSize: s(12),
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: BC.plum,
  },
  heroTitle: { fontFamily: SERIF, fontSize: s(38), lineHeight: s(46), fontWeight: '700', color: BC.ink, marginTop: s(4) },
  heroLead: { fontSize: s(14), lineHeight: s(20), color: BC.muted, marginTop: s(8) },
  heroSize: { fontSize: s(18), fontWeight: '700', color: BC.plum, marginTop: s(2), lineHeight: s(24) },
  heroImgWrap: {
    width: s(150),
    height: s(150),
    borderRadius: s(75),
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: s(4),
    borderColor: '#FFFFFF',
    ...cardShadow,
  },
  heroImg: { width: '100%', height: '100%' },

  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: LINE,
    borderRadius: s(18),
    paddingVertical: s(14),
  },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: s(17), fontWeight: '700', color: BC.ink },
  statLabel: { fontSize: s(12), color: BC.muted, marginTop: s(2) },
  statDivider: { width: 1, height: s(30), backgroundColor: LINE },

  progressBlock: { gap: s(8) },
  progressLabels: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressLeftRow: { flexDirection: 'row', alignItems: 'center', gap: s(6) },
  progressLeft: { fontSize: s(14), fontWeight: '600', color: BC.ink },
  progressRight: { fontSize: s(14), color: BC.muted },
  track: { height: s(8), borderRadius: s(4), backgroundColor: '#F3EAE8', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: s(4), backgroundColor: BC.plum },

  notice: {
    flexDirection: 'row',
    gap: s(10),
    padding: s(14),
    borderRadius: s(14),
    backgroundColor: BC.warnSoft,
  },
  noticeText: { flex: 1, fontSize: s(13), lineHeight: s(19), color: '#7A5414' },

  section: {
    backgroundColor: '#FFFFFF',
    borderRadius: s(22),
    borderWidth: 1,
    borderColor: LINE,
    overflow: 'hidden',
  },
  sectionImg: { width: '100%', height: s(180) },
  sectionBody: { padding: s(18), gap: s(10) },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: s(12), marginBottom: s(2) },
  sectionIcon: {
    width: s(38),
    height: s(38),
    borderRadius: s(12),
    backgroundColor: BC.iconBox,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    fontSize: s(11),
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: BC.plum,
  },
  sectionTitle: { fontSize: s(19), fontWeight: '700', color: BC.ink, marginTop: s(1) },
  body: { fontSize: s(15.5), lineHeight: s(23), color: BC.ink },
  bodyMuted: { color: BC.muted },
  subhead: { fontSize: s(14), fontWeight: '700', color: BC.ink, marginTop: s(4) },
  footnote: { fontSize: s(12), lineHeight: s(17), color: BC.muted, marginTop: s(2) },

  bulletRow: { flexDirection: 'row', gap: s(10), alignItems: 'flex-start' },
  bulletDot: { width: s(6), height: s(6), borderRadius: s(3), backgroundColor: BC.gold, marginTop: s(9) },
  bulletText: { flex: 1, fontSize: s(15), lineHeight: s(22), color: BC.ink },

  checkRow: { flexDirection: 'row', gap: s(10), alignItems: 'flex-start' },
  checkText: { flex: 1, fontSize: s(15), lineHeight: s(22), color: BC.ink },

  highlight: {
    flexDirection: 'row',
    gap: s(10),
    padding: s(14),
    borderRadius: s(14),
    backgroundColor: BC.tipBg,
    marginTop: s(4),
  },
  highlightTitle: { fontSize: s(13), fontWeight: '700', color: BC.ink },
  highlightText: { fontSize: s(14), lineHeight: s(20), color: BC.ink, marginTop: s(2) },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: s(8) },
  chip: { paddingHorizontal: s(12), paddingVertical: s(7), borderRadius: s(20), backgroundColor: BC.chip },
  chipText: { fontSize: s(13), color: BC.plumDeep, fontWeight: '600' },

  primaryBtn: {
    marginTop: s(6),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: s(8),
    backgroundColor: BC.plum,
    borderRadius: s(14),
    paddingVertical: s(14),
    paddingHorizontal: s(24),
  },
  primaryBtnText: { fontSize: s(15), fontWeight: '700', color: '#FFFFFF' },

  qRow: { flexDirection: 'row', gap: s(12), alignItems: 'center' },
  qNum: {
    width: s(26),
    height: s(26),
    borderRadius: s(13),
    backgroundColor: BC.iconBox,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qNumText: { fontSize: s(13), fontWeight: '700', color: BC.plum },
  qText: { flex: 1, fontSize: s(15), lineHeight: s(22), color: BC.ink },

  danger: {
    borderRadius: s(22),
    padding: s(18),
    backgroundColor: BC.dangerSoft,
    gap: s(10),
  },
  dangerHead: { flexDirection: 'row', alignItems: 'center', gap: s(12) },
  dangerIcon: {
    width: s(36),
    height: s(36),
    borderRadius: s(18),
    backgroundColor: BC.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerTitle: { flex: 1, fontSize: s(18), fontWeight: '700', color: '#8E2219' },
  dangerBody: { fontSize: s(15), lineHeight: s(22), color: BC.ink },
  dangerBodyMuted: { fontSize: s(14), lineHeight: s(21), color: '#7A4A45' },
  sosBtn: {
    marginTop: s(4),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: s(8),
    backgroundColor: BC.danger,
    borderRadius: s(14),
    paddingVertical: s(14),
  },
  sosText: { fontSize: s(15), fontWeight: '700', color: '#FFFFFF' },

  checkIn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: s(12),
    padding: s(16),
    borderRadius: s(18),
    borderWidth: 1,
    borderColor: LINE,
  },
  checkInIcon: {
    width: s(42),
    height: s(42),
    borderRadius: s(21),
    backgroundColor: BC.iconBox,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkInTitle: { fontSize: s(16), fontWeight: '700', color: BC.ink },
  checkInSub: { fontSize: s(13), color: BC.muted, marginTop: s(1) },

  navRow: { flexDirection: 'row', gap: s(12) },
  navCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: s(8),
    padding: s(14),
    borderRadius: s(16),
    backgroundColor: '#F8F3F2',
  },
  navCardNext: { backgroundColor: BC.iconBox },
  navCardLocked: { backgroundColor: '#F6F4F4', opacity: 0.7 },
  navHint: { fontSize: s(12), color: BC.muted },
  navWeek: { fontSize: s(16), fontWeight: '700', color: BC.plum, marginTop: s(1) },
  navWeekLocked: { color: BC.muted },
});
