import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';
import { format } from 'date-fns';

import { Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import { addDaysKey, diffDays, keyToDisplayDate } from '@/lib/cycle/dates';
import type { CyclePrediction, PhaseInfo } from '@/lib/cycle/engine';

export type CircleTone = 'period' | 'fertile' | 'late' | 'neutral';

const SEGMENT: Record<'period' | 'fertile' | 'ovulation' | 'late' | 'idle', string> = {
  period: C.period,
  fertile: '#7CCBCB',
  ovulation: C.fertile,
  late: '#F2C98B',
  idle: '#F3E3E8',
};

const LABEL_ON_SEGMENT: Record<keyof typeof SEGMENT, string> = {
  period: C.white,
  fertile: C.ink,
  ovulation: C.white,
  late: C.ink,
  idle: C.muted,
};

export const CIRCLE_FILL: Record<CircleTone, string[]> = {
  period: ['#FFE3EA', '#FFF4F6'],
  fertile: ['#DDF3F3', '#F3FBFB'],
  late: ['#FCEBD3', '#FFF8EE'],
  neutral: ['#FBEFF2', '#FFFAFB'],
};

function polar(cx: number, cy: number, r: number, angle: number) {
  return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
}

function arc(cx: number, cy: number, r: number, a0: number, a1: number) {
  const s = polar(cx, cy, r, a0);
  const e = polar(cx, cy, r, a1);
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M ${s.x} ${s.y} A ${r} ${r} 0 ${large} 1 ${e.x} ${e.y}`;
}

type Props = {
  prediction: CyclePrediction;
  phase: PhaseInfo;
  size: number;
  tone: CircleTone;
  overline: string;
  headline: string;
  subline?: string;
  children?: ReactNode;
};

/**
 * Flo-style cycle ring: one arc segment per cycle day, coloured by recorded/estimated
 * period, fertile window and ovulation, with a marker on today.
 */
export function CycleCircle({ prediction, phase, size, tone, overline, headline, subline, children }: Props) {
  const total = Math.max(prediction.predictedCycleLength, phase.cycleDay);
  const fertileFrom = diffDays(prediction.basedOnCycleStart, prediction.fertileStart) + 1;
  const fertileTo = diffDays(prediction.basedOnCycleStart, prediction.fertileEnd) + 1;
  const ovulationDay = diffDays(prediction.basedOnCycleStart, prediction.ovulationDate) + 1;

  const stroke = Math.max(12, size * 0.055);
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - stroke / 2 - 8;
  const gap = Math.min(0.035, (Math.PI * 2) / total / 4);
  const step = (Math.PI * 2) / total;
  const start = -Math.PI / 2;

  const kindFor = (day: number): keyof typeof SEGMENT => {
    if (day > prediction.predictedCycleLength) return 'late';
    if (day <= prediction.periodLength) return 'period';
    if (day === ovulationDay) return 'ovulation';
    if (day >= fertileFrom && day <= fertileTo) return 'fertile';
    return 'idle';
  };

  const todayAngle = start + (phase.cycleDay - 0.5) * step;
  const knob = polar(cx, cy, r, todayAngle);
  const fill = CIRCLE_FILL[tone];
  const inner = r - stroke / 2 - 10;

  const dateFor = (day: number) => format(keyToDisplayDate(addDaysKey(prediction.basedOnCycleStart, day - 1)), 'd');
  const labelSize = Math.min(10, stroke * 0.62);
  // Long cycles leave too little arc per day for every number, so thin the labels out.
  const labelEvery = (r * step) / labelSize < 2.2 ? 2 : 1;
  const knobR = stroke / 2 + 5;

  return (
    <View
      style={{ width: size, height: size, alignSelf: 'center' }}
      accessible
      accessibilityLabel={`${overline} ${headline}. ${subline ?? ''} Cycle day ${phase.cycleDay}. Estimated.`}
    >
      <Svg width={size} height={size}>
        <Circle cx={cx} cy={cy} r={inner} fill={fill[0]} />
        <Circle cx={cx} cy={cy} r={inner - 14} fill={fill[1]} />
        {Array.from({ length: total }, (_, i) => {
          const day = i + 1;
          const a0 = start + i * step + gap;
          const a1 = start + (i + 1) * step - gap;
          const past = day < phase.cycleDay;
          const kind = kindFor(day);
          const mid = polar(cx, cy, r, start + (i + 0.5) * step);
          const showLabel = day !== phase.cycleDay && (day === 1 || (day - 1) % labelEvery === 0);
          return (
            <G key={day}>
              <Path
                d={arc(cx, cy, r, a0, a1)}
                stroke={SEGMENT[kind]}
                strokeOpacity={past ? 0.55 : 1}
                strokeWidth={stroke}
                fill="none"
              />
              {showLabel ? (
                <SvgText
                  x={mid.x}
                  y={mid.y + labelSize * 0.36}
                  fontSize={labelSize}
                  fontWeight="700"
                  fill={LABEL_ON_SEGMENT[kind]}
                  fillOpacity={past ? 0.75 : 1}
                  textAnchor="middle"
                >
                  {dateFor(day)}
                </SvgText>
              ) : null}
            </G>
          );
        })}
        <Circle cx={knob.x} cy={knob.y} r={knobR} fill={C.white} stroke={C.plum} strokeWidth={3} />
        <SvgText
          x={knob.x}
          y={knob.y + Math.min(12, knobR * 0.9) * 0.36}
          fontSize={Math.min(12, knobR * 0.9)}
          fontWeight="800"
          fill={C.plum}
          textAnchor="middle"
        >
          {dateFor(phase.cycleDay)}
        </SvgText>
      </Svg>

      <View style={[StyleSheet.absoluteFill, styles.centre]} pointerEvents="box-none">
        <View style={[styles.centreInner, { maxWidth: inner * 1.6 }]} pointerEvents="box-none">
          <Text style={styles.overline} numberOfLines={1}>
            {overline}
          </Text>
          <Text style={styles.headline} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
            {headline}
          </Text>
          {subline ? (
            <Text style={styles.subline} numberOfLines={2}>
              {subline}
            </Text>
          ) : null}
          {children}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  centre: { alignItems: 'center', justifyContent: 'center' },
  centreInner: { alignItems: 'center', gap: 4 },
  overline: { fontSize: 15, lineHeight: 20, fontWeight: '600', color: C.ink },
  headline: { fontSize: 44, lineHeight: 52, fontWeight: '800', color: C.ink, letterSpacing: -1 },
  subline: { fontSize: 13, lineHeight: 18, color: C.muted, textAlign: 'center' },
});
