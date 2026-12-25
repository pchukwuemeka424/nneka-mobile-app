import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import type { CyclePrediction, PhaseInfo } from '@/lib/cycle/engine';
import { diffDays } from '@/lib/cycle/dates';

type Props = {
  prediction: CyclePrediction;
  phase: PhaseInfo;
  size?: number;
};

/**
 * Cycle-day ring. Period arc is solid; the fertile arc is lighter to show it
 * is an estimate. The marker shows today.
 */
export function CycleRing({ prediction, phase, size = 200 }: Props) {
  const stroke = 14;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const total = Math.max(prediction.predictedCycleLength, phase.cycleDay);
  const arc = (fromDay: number, toDay: number) => {
    const start = Math.max(0, fromDay - 1) / total;
    const len = Math.max(0, toDay - fromDay + 1) / total;
    return { dasharray: `${len * circ} ${circ}`, offset: -start * circ };
  };
  const period = arc(1, prediction.periodLength);
  const fertileFrom = diffDays(prediction.basedOnCycleStart, prediction.fertileStart) + 1;
  const fertileTo = diffDays(prediction.basedOnCycleStart, prediction.fertileEnd) + 1;
  const fertile = arc(fertileFrom, fertileTo);
  const angle = ((Math.min(phase.cycleDay, total) - 0.5) / total) * 2 * Math.PI - Math.PI / 2;
  const cx = size / 2 + r * Math.cos(angle);
  const cy = size / 2 + r * Math.sin(angle);

  const label = phase.isLate
    ? `${phase.daysLate} day${phase.daysLate === 1 ? '' : 's'} late`
    : phase.daysUntilNextPeriod === 0
      ? 'Period estimated today'
      : `${phase.daysUntilNextPeriod} day${phase.daysUntilNextPeriod === 1 ? '' : 's'} to period`;

  return (
    <View
      style={{ width: size, height: size }}
      accessible
      accessibilityLabel={`Cycle day ${phase.cycleDay}. ${label}. Estimated.`}
    >
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={C.dayIdle} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={C.fertileSoft}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={fertile.dasharray}
          strokeDashoffset={fertile.offset}
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={C.period}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={period.dasharray}
          strokeDashoffset={period.offset}
        />
      </Svg>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={cx} cy={cy} r={stroke / 2 + 3} fill={C.white} stroke={C.plum} strokeWidth={3} />
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
        <Text style={styles.overline}>Cycle day</Text>
        <Text style={styles.day}>{phase.cycleDay}</Text>
        <Text style={styles.sub}>{label}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', padding: 28 },
  overline: { fontSize: 12, fontWeight: '700', color: C.muted, letterSpacing: 0.6, textTransform: 'uppercase' },
  day: { fontSize: 48, fontWeight: '700', color: C.ink, lineHeight: 54 },
  sub: { fontSize: 13, color: C.plum, fontWeight: '600', textAlign: 'center' },
});
