import { type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BC, H_PAD, SERIF, s } from '@/components/babyCare/theme';
import { Text } from '@/components/ui';
import { getBabyCareWeekContent } from '@/content/babyCareWeeks';

const WEEK_IMAGES: Record<number, ImageSourcePropType> = {
  1: require('../../../../assets/images/baby-care/weeks/week-1.jpg'),
  2: require('../../../../assets/images/baby-care/weeks/week-2.jpg'),
  3: require('../../../../assets/images/baby-care/weeks/week-3.jpg'),
  4: require('../../../../assets/images/baby-care/weeks/week-4.jpg'),
  5: require('../../../../assets/images/baby-care/weeks/week-5.jpg'),
  6: require('../../../../assets/images/baby-care/weeks/week-6.jpg'),
  7: require('../../../../assets/images/baby-care/weeks/week-7.jpg'),
  8: require('../../../../assets/images/baby-care/weeks/week-8.jpg'),
};

const MAX_WEEK = 8;
const WEEKS = Array.from({ length: MAX_WEEK }, (_, i) => i + 1);
const LINE = '#F0E8E6';

type Glyph = { ios: SFSymbol; android: AndroidSymbol };

function splitTitle(title: string, week: number): string {
  const parts = title.split('—');
  const sub = parts.length > 1 ? parts.slice(1).join('—').trim() : '';
  if (!sub) return `Your baby at week ${week}`;
  return sub.charAt(0).toUpperCase() + sub.slice(1);
}

export default function BabyCareWeekScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ week: string; current?: string }>();
  const week = Math.min(MAX_WEEK, Math.max(1, Number(params.week) || 1));
  const currentWeek = params.current ? Math.min(MAX_WEEK, Math.max(1, Number(params.current))) : null;
  const isLocked = currentWeek !== null && week > currentWeek;
  const content = getBabyCareWeekContent(week);
  const headline = splitTitle(content.title, week);

  const goTo = (n: number) => {
    if (currentWeek !== null && n > currentWeek) return;
    router.replace(currentWeek ? `/baby-care/week/${n}?current=${currentWeek}` : `/baby-care/week/${n}`);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <IconButton glyph={{ ios: 'chevron.left', android: 'arrow_back' }} label="Back" onPress={() => router.back()} />
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Week {week}</Text>
          <Text style={styles.headerSub}>Newborn care</Text>
        </View>
        <IconButton
          glyph={{ ios: 'syringe', android: 'vaccines' }}
          label="Immunisations"
          onPress={() => router.push('/baby-care/immunizations')}
        />
      </View>

      <View style={styles.stripWrap}>
        <View style={styles.strip}>
          {WEEKS.map((n) => {
            const active = n === week;
            const locked = currentWeek !== null && n > currentWeek;
            const completed = currentWeek !== null && n < currentWeek;
            return (
              <Pressable
                key={n}
                disabled={locked}
                onPress={() => goTo(n)}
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
                    WK
                  </Text>
                </View>
                <Text style={[styles.calNum, active && styles.calNumActive, locked && styles.calNumLocked]}>{n}</Text>
                <View style={styles.calFoot}>
                  {locked ? (
                    <SymbolView name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} tintColor="#A79CA4" size={s(10)} />
                  ) : currentWeek === n ? (
                    <View style={[styles.nowDot, active && styles.nowDotActive]} />
                  ) : completed ? (
                    <SymbolView
                      name={{ ios: 'checkmark', android: 'check', web: 'check' }}
                      tintColor={active ? '#F3D9E6' : BC.success}
                      size={s(10)}
                    />
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      {isLocked && currentWeek !== null ? (
        <View style={styles.lockedScreen}>
          <View style={styles.lockedBadge}>
            <SymbolView name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} tintColor={BC.plum} size={s(32)} />
          </View>
          <Text style={styles.lockedTitle}>Week {week} is locked</Text>
          <Text style={styles.lockedBody}>
            This week will unlock when your baby reaches week {week}. You are currently on week {currentWeek}.
          </Text>
          <Pressable
            onPress={() => goTo(currentWeek)}
            style={({ pressed }) => [styles.lockedBtn, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Text style={styles.lockedBtnText}>Go to Week {currentWeek}</Text>
            <SymbolView name={{ ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' }} tintColor="#FFFFFF" size={s(16)} />
          </Pressable>
        </View>
      ) : (
      <ScrollView key={week} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <Image source={WEEK_IMAGES[week]} style={styles.heroImg} resizeMode="cover" accessibilityIgnoresInvertColors />
          <LinearGradient
            colors={['rgba(43,16,42,0)', 'rgba(43,16,42,0.25)', 'rgba(43,16,42,0.82)']}
            style={styles.heroShade}
          />
          <View style={styles.heroCopy}>
            <View style={styles.heroPill}>
              <SymbolView
                name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }}
                tintColor="#FFFFFF"
                size={s(13)}
              />
              <Text style={styles.heroPillText}>
                {currentWeek === week ? 'This week' : `Week ${week} after birth`}
              </Text>
            </View>
            <Text style={styles.heroTitle}>{headline}</Text>
          </View>
        </View>

        <View style={styles.progressBlock}>
          <View style={styles.progressLabels}>
            <Text style={styles.progressLeft}>
              Week {week} of {MAX_WEEK}
            </Text>
            <Text style={styles.progressRight}>Newborn weeks</Text>
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${(week / MAX_WEEK) * 100}%` }]} />
          </View>
        </View>

        <Section glyph={{ ios: 'sparkles', android: 'auto_awesome' }} eyebrow="This week" title="What to expect">
          <Text style={styles.body}>{content.whatToExpect}</Text>
        </Section>

        <Section glyph={{ ios: 'checklist', android: 'checklist' }} eyebrow="To do" title="This week’s checklist">
          {content.thingsToDo.map((t) => (
            <View key={t} style={styles.checkRow}>
              <SymbolView
                name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }}
                tintColor={BC.success}
                size={s(20)}
              />
              <Text style={styles.checkText}>{t}</Text>
            </View>
          ))}
        </Section>

        <View style={styles.duo}>
          <MiniCard
            glyph={{ ios: 'drop.fill', android: 'water_drop' }}
            tint="#E8F1FB"
            iconColor="#3A6EA5"
            title="Feeding"
            body={content.feedingNote}
          />
          <MiniCard
            glyph={{ ios: 'heart.fill', android: 'favorite' }}
            tint={BC.iconBox}
            iconColor={BC.plum}
            title="Mother"
            body={content.motherNote}
          />
        </View>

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
          <Text style={styles.dangerBody}>{content.dangerSigns}</Text>
          <Pressable
            onPress={() => router.push('/sos')}
            style={({ pressed }) => [styles.sosBtn, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <SymbolView name={{ ios: 'phone.fill', android: 'call', web: 'call' }} tintColor="#FFFFFF" size={s(18)} />
            <Text style={styles.sosText}>Open SOS</Text>
          </Pressable>
        </View>

        <LinkRow
          glyph={{ ios: 'syringe', android: 'vaccines' }}
          title="Immunisations"
          sub="See which vaccines are due"
          onPress={() => router.push('/baby-care/immunizations')}
        />
        <LinkRow
          glyph={{ ios: 'cross.case', android: 'medical_services' }}
          title="Clinic visits"
          sub="Upcoming baby and mother checks"
          onPress={() => router.push('/baby-care/visits')}
        />

        <View style={styles.navRow}>
          {week > 1 ? <NavCard direction="prev" week={week - 1} onPress={() => goTo(week - 1)} /> : <View style={styles.flex} />}
          {week < MAX_WEEK ? (
            <NavCard
              direction="next"
              week={week + 1}
              locked={currentWeek !== null && week + 1 > currentWeek}
              onPress={() => goTo(week + 1)}
            />
          ) : (
            <NavCard direction="next" label="Month 3" onPress={() => router.replace('/baby-care/month/3')} />
          )}
        </View>
      </ScrollView>
      )}
    </SafeAreaView>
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

function Section({ glyph, eyebrow, title, children }: { glyph: Glyph; eyebrow: string; title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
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
  );
}

function MiniCard({
  glyph,
  tint,
  iconColor,
  title,
  body,
}: {
  glyph: Glyph;
  tint: string;
  iconColor: string;
  title: string;
  body: string;
}) {
  return (
    <View style={styles.mini}>
      <View style={[styles.miniIcon, { backgroundColor: tint }]}>
        <SymbolView name={{ ...glyph, web: glyph.android }} tintColor={iconColor} size={s(18)} />
      </View>
      <Text style={styles.miniTitle}>{title}</Text>
      <Text style={styles.miniBody}>{body}</Text>
    </View>
  );
}

function LinkRow({ glyph, title, sub, onPress }: { glyph: Glyph; title: string; sub: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.link, pressed && styles.pressed]} accessibilityRole="button">
      <View style={styles.linkIcon}>
        <SymbolView name={{ ...glyph, web: glyph.android }} tintColor={BC.plum} size={s(20)} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.linkTitle}>{title}</Text>
        <Text style={styles.linkSub}>{sub}</Text>
      </View>
      <SymbolView
        name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
        tintColor={BC.muted}
        size={s(16)}
      />
    </Pressable>
  );
}

function NavCard({
  direction,
  week,
  label,
  locked,
  onPress,
}: {
  direction: 'prev' | 'next';
  week?: number;
  label?: string;
  locked?: boolean;
  onPress: () => void;
}) {
  const prev = direction === 'prev';
  const text = label ?? `Week ${week}`;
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
      accessibilityLabel={locked ? `${text}, locked` : `${prev ? 'Previous' : 'Next'}, ${text}`}
    >
      {prev ? (
        <SymbolView name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }} tintColor={BC.plum} size={s(16)} />
      ) : null}
      <View style={[styles.flex, !prev && styles.alignEnd]}>
        <Text style={styles.navHint}>{locked ? 'Locked' : prev ? 'Previous' : 'Next'}</Text>
        <Text style={[styles.navWeek, locked && styles.navWeekLocked]}>{text}</Text>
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

  stripWrap: { borderBottomWidth: 1, borderBottomColor: LINE },
  strip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: H_PAD,
    paddingTop: s(4),
    paddingBottom: s(14),
  },
  calCard: {
    width: s(46),
    borderRadius: s(12),
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE1DE',
    overflow: 'hidden',
    alignItems: 'center',
  },
  calCardActive: { backgroundColor: BC.plum, borderColor: BC.plum },
  calCardLocked: { backgroundColor: '#F7F5F5', borderColor: '#ECE9E9' },
  calTop: { alignSelf: 'stretch', alignItems: 'center', paddingVertical: s(3), backgroundColor: '#FBF0EE' },
  calTopActive: { backgroundColor: BC.plumDeep },
  calTopLocked: { backgroundColor: '#EFECEC' },
  calTopText: { fontSize: s(9), fontWeight: '700', letterSpacing: 0.6, color: BC.plum },
  calTopTextActive: { color: '#F3D9E6' },
  calTopTextLocked: { color: '#9C9199' },
  calNum: { fontSize: s(18), lineHeight: s(22), fontWeight: '700', color: BC.ink, marginTop: s(5) },
  calNumActive: { color: '#FFFFFF' },
  calNumLocked: { color: '#9C9199' },
  calFoot: { height: s(12), alignItems: 'center', justifyContent: 'center' },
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
  lockedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: s(8),
    backgroundColor: BC.plum,
    borderRadius: s(14),
    paddingVertical: s(14),
    paddingHorizontal: s(24),
  },
  lockedBtnText: { fontSize: s(15), fontWeight: '700', color: '#FFFFFF' },

  scroll: { paddingHorizontal: H_PAD, paddingTop: s(18), paddingBottom: s(40), gap: s(18) },

  hero: { height: s(300), borderRadius: s(24), overflow: 'hidden', backgroundColor: BC.tile },
  heroImg: { width: '100%', height: '100%' },
  heroShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '60%' },
  heroCopy: { position: 'absolute', left: s(18), right: s(18), bottom: s(18) },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: s(6),
    paddingHorizontal: s(10),
    paddingVertical: s(5),
    borderRadius: s(20),
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  heroPillText: { fontSize: s(12), fontWeight: '700', color: '#FFFFFF' },
  heroTitle: {
    fontFamily: SERIF,
    fontSize: s(30),
    lineHeight: s(37),
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: s(8),
  },

  progressBlock: { gap: s(8) },
  progressLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  progressLeft: { fontSize: s(14), fontWeight: '600', color: BC.ink },
  progressRight: { fontSize: s(14), color: BC.muted },
  track: { height: s(8), borderRadius: s(4), backgroundColor: '#F3EAE8', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: s(4), backgroundColor: BC.plum },

  section: {
    backgroundColor: '#FFFFFF',
    borderRadius: s(22),
    borderWidth: 1,
    borderColor: LINE,
    padding: s(18),
    gap: s(12),
  },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: s(12) },
  sectionIcon: {
    width: s(38),
    height: s(38),
    borderRadius: s(12),
    backgroundColor: BC.iconBox,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: { fontSize: s(11), fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', color: BC.plum },
  sectionTitle: { fontSize: s(19), fontWeight: '700', color: BC.ink, marginTop: s(1) },
  body: { fontSize: s(15.5), lineHeight: s(23), color: BC.ink },
  checkRow: { flexDirection: 'row', gap: s(10), alignItems: 'flex-start' },
  checkText: { flex: 1, fontSize: s(15), lineHeight: s(22), color: BC.ink },

  duo: { flexDirection: 'row', gap: s(12) },
  mini: {
    flex: 1,
    borderRadius: s(20),
    borderWidth: 1,
    borderColor: LINE,
    padding: s(16),
    gap: s(8),
  },
  miniIcon: { width: s(36), height: s(36), borderRadius: s(12), alignItems: 'center', justifyContent: 'center' },
  miniTitle: { fontSize: s(16), fontWeight: '700', color: BC.ink, marginTop: s(2) },
  miniBody: { fontSize: s(13.5), lineHeight: s(20), color: BC.muted },

  danger: { borderRadius: s(22), padding: s(18), backgroundColor: BC.dangerSoft, gap: s(10) },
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

  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: s(12),
    padding: s(16),
    borderRadius: s(18),
    borderWidth: 1,
    borderColor: LINE,
  },
  linkIcon: {
    width: s(42),
    height: s(42),
    borderRadius: s(21),
    backgroundColor: BC.iconBox,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkTitle: { fontSize: s(16), fontWeight: '700', color: BC.ink },
  linkSub: { fontSize: s(13), color: BC.muted, marginTop: s(1) },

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
