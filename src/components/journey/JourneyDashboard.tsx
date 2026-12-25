import { Image, Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, LinearGradient as SvgGrad, Stop } from 'react-native-svg';

import { Text } from '@/components/ui';
import { fetalImageFor } from '@/content/fetalImages';
import {
  formatDueDate,
  pregnancyWeekDayDisplay,
  type PregnancySnapshot,
} from '@/lib/pregnancy/calculations';

import { J } from './theme';

const TRIMESTER_NAME: Record<1 | 2 | 3, string> = {
  1: '1st trimester',
  2: '2nd trimester',
  3: '3rd trimester',
};

const RING = 132;
const STROKE = 9;
const RADIUS = (RING - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function JourneyDashboard({
  snapshot,
  onSetup,
}: {
  snapshot: PregnancySnapshot | null;
  onSetup: () => void;
}) {
  if (!snapshot?.isValid) {
    return (
      <LinearGradient colors={J.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
        <Text style={styles.overline}>My Pregnancy</Text>
        <Text style={styles.week}>Set your due date</Text>
        <Text style={styles.meta}>Add your last period or due date to start tracking week by week.</Text>
        <Pressable
          onPress={onSetup}
          style={({ pressed }) => [styles.setupBtn, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <Text style={styles.setupText}>Start tracking</Text>
        </Pressable>
      </LinearGradient>
    );
  }

  const { week, day: days } = pregnancyWeekDayDisplay(
    snapshot.gestationalAgeWeeks,
    snapshot.gestationalAgeWeekRemainderDays
  );
  const progress = Math.max(0, Math.min(1, snapshot.progress));
  const daysLeft = Math.max(0, snapshot.daysRemaining);
  const pct = Math.round(progress * 100);

  return (
    <LinearGradient colors={J.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.ringWrap} accessibilityLabel={`${pct} percent of pregnancy complete`}>
          <Svg width={RING} height={RING} style={StyleSheet.absoluteFill}>
            <Defs>
              <SvgGrad id="ringGrad" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={J.goldGradient[0]} />
                <Stop offset="1" stopColor={J.goldGradient[1]} />
              </SvgGrad>
            </Defs>
            <Circle
              cx={RING / 2}
              cy={RING / 2}
              r={RADIUS}
              stroke="rgba(255,255,255,0.18)"
              strokeWidth={STROKE}
              fill="none"
            />
            <Circle
              cx={RING / 2}
              cy={RING / 2}
              r={RADIUS}
              stroke="url(#ringGrad)"
              strokeWidth={STROKE}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
              strokeDashoffset={CIRCUMFERENCE * (1 - Math.max(0.02, progress))}
              transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
            />
          </Svg>
          <Image
            source={fetalImageFor(week)}
            style={styles.babyImg}
            accessibilityIgnoresInvertColors
          />
        </View>

        <View style={styles.textCol}>
          <Text style={styles.overline}>My Pregnancy</Text>
          <Text style={styles.week}>
            Week {week}
            <Text style={styles.weekDays}> + {days}d</Text>
          </Text>
          <Text style={styles.meta}>{TRIMESTER_NAME[snapshot.trimester]}</Text>
          <View style={styles.pctPill}>
            <Text style={styles.pctText}>{pct}% complete</Text>
          </View>
        </View>
      </View>

      <View style={styles.statsRow}>
        <Stat
          label={snapshot.isPostTerm || daysLeft === 0 ? 'Due' : 'Days to go'}
          value={daysLeft === 0 ? 'Now' : String(daysLeft)}
        />
        <View style={styles.divider} />
        <Stat label="Due date" value={formatDueDate(snapshot.estimatedDueDate)} />
        <View style={styles.divider} />
        <Stat label="Weeks left" value={String(Math.ceil(daysLeft / 7))} />
      </View>
    </LinearGradient>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    padding: 18,
    gap: 16,
    shadowColor: J.maroonDeep,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 16,
    elevation: 6,
  },
  pressed: { opacity: 0.88 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  ringWrap: {
    width: RING,
    height: RING,
    alignItems: 'center',
    justifyContent: 'center',
  },
  babyImg: {
    width: RING - STROKE * 2 - 10,
    height: RING - STROKE * 2 - 10,
    borderRadius: (RING - STROKE * 2 - 10) / 2,
  },
  textCol: { flex: 1, gap: 4 },
  overline: { color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '600' },
  week: { color: J.white, fontSize: 30, lineHeight: 35, fontWeight: '800' },
  weekDays: { color: 'rgba(255,255,255,0.8)', fontSize: 18, fontWeight: '700' },
  meta: { color: 'rgba(255,255,255,0.85)', fontSize: 14, lineHeight: 19 },
  pctPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(245,192,101,0.2)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 4,
  },
  pctText: { color: J.goldGradient[0], fontSize: 12, fontWeight: '800' },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 16,
    paddingVertical: 12,
  },
  stat: { flex: 1, alignItems: 'center', paddingHorizontal: 6, gap: 2 },
  statValue: { color: J.white, fontSize: 17, fontWeight: '800' },
  statLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 11.5, fontWeight: '600' },
  divider: { width: 1, height: 28, backgroundColor: 'rgba(255,255,255,0.2)' },
  setupBtn: {
    alignSelf: 'flex-start',
    backgroundColor: J.gold,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  setupText: { color: J.maroonDeep, fontSize: 14, fontWeight: '800' },
});
