import { StyleSheet, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import type { CyclePrediction, PhaseInfo } from '@/lib/cycle/engine';
import { diffDays } from '@/lib/cycle/dates';

export type DialDayKind = 'period' | 'fertile' | 'ovulation' | 'idle';

export const DIAL_COLORS: Record<DialDayKind, { bg: string; fg: string }> = {
  period: { bg: '#C8102E', fg: C.white },
  fertile: { bg: '#DCD0F1', fg: '#4A2A78' },
  ovulation: { bg: '#3E0F55', fg: C.white },
  idle: { bg: '#FCE9DC', fg: C.ink },
};

export const HERO_DIAL_COLORS: Record<DialDayKind, { bg: string; fg: string }> = {
  period: { bg: '#F5A3B3', fg: '#5D1229' },
  fertile: { bg: '#D6E8D6', fg: '#23532B' },
  ovulation: { bg: '#206B34', fg: C.white },
  idle: { bg: '#F7F3F2', fg: '#3A262E' },
};

const BAND = '#FDF3EC';
const HERO_BAND = '#F7F3F2';
const HERO_CENTER = '#5D1229';
const BURGUNDY = '#8A1538';
const POINTER = 7;

type Props = {
  prediction: CyclePrediction;
  phase: PhaseInfo;
  size: number;
  phaseLabel: string;
  variant?: 'light' | 'hero';
};

/** Numbered day-dot dial. Every dot except recorded period days is an estimate. */
export function CycleDial({ prediction, phase, size, phaseLabel, variant = 'light' }: Props) {
  const isHero = variant === 'hero';
  const palette = isHero ? HERO_DIAL_COLORS : DIAL_COLORS;
  const total = Math.max(prediction.predictedCycleLength, phase.cycleDay);
  const fertileFrom = diffDays(prediction.basedOnCycleStart, prediction.fertileStart) + 1;
  const fertileTo = diffDays(prediction.basedOnCycleStart, prediction.fertileEnd) + 1;
  const ovulationDay = diffDays(prediction.basedOnCycleStart, prediction.ovulationDate) + 1;

  const dot = Math.min(isHero ? 19 : 24, ((Math.PI * (size - POINTER * 2)) / total) * (isHero ? 0.88 : 0.8));
  const r = size / 2 - dot / 2 - (isHero ? 3 : POINTER + 3);
  const bandWidth = dot + (isHero ? 5 : 8);
  const centerSize = r * 2 - bandWidth - (isHero ? 2 : 6);

  const kindFor = (day: number): DialDayKind => {
    if (day <= prediction.periodLength) return 'period';
    if (day === ovulationDay) return 'ovulation';
    if (day >= fertileFrom && day <= fertileTo) return 'fertile';
    return 'idle';
  };

  const angleFor = (day: number) => ((day - 1) / total) * 2 * Math.PI - Math.PI / 2 + Math.PI / total;

  const hasPointer = !isHero && ovulationDay >= 1 && ovulationDay <= total;
  const ovAngle = angleFor(ovulationDay);
  const pointerR = r + dot / 2 + POINTER / 2 + 2;

  return (
    <View
      style={{ width: size, height: size }}
      accessible
      accessibilityLabel={`Cycle day ${phase.cycleDay} of ${total}. ${phaseLabel}. Estimated.`}
    >
      <View
        style={[
          styles.band,
          {
            borderColor: isHero ? HERO_BAND : BAND,
            width: r * 2 + bandWidth,
            height: r * 2 + bandWidth,
            borderRadius: r + bandWidth / 2,
            borderWidth: bandWidth,
            left: size / 2 - r - bandWidth / 2,
            top: size / 2 - r - bandWidth / 2,
          },
        ]}
      />

      {Array.from({ length: total }, (_, i) => {
        const day = i + 1;
        const angle = angleFor(day);
        const isToday = day === phase.cycleDay;
        const d = isToday ? dot + (isHero ? 3 : 4) : dot;
        const kind = kindFor(day);
        const bg = isHero && isToday ? BURGUNDY : palette[kind].bg;
        const fg = isHero && isToday ? C.white : palette[kind].fg;
        return (
          <View
            key={day}
            style={[
              styles.dot,
              {
                width: d,
                height: d,
                borderRadius: d / 2,
                backgroundColor: bg,
                left: size / 2 + r * Math.cos(angle) - d / 2,
                top: size / 2 + r * Math.sin(angle) - d / 2,
              },
              isToday && styles.today,
            ]}
          >
            <Text
              style={[
                styles.dotText,
                { color: fg, fontSize: dot * (isHero ? 0.5 : 0.48), lineHeight: dot * 0.65 },
              ]}
              allowFontScaling={false}
            >
              {day}
            </Text>
          </View>
        );
      })}

      {hasPointer ? (
        <View
          style={[
            styles.pointer,
            {
              left: size / 2 + pointerR * Math.cos(ovAngle) - POINTER / 2 - 1,
              top: size / 2 + pointerR * Math.sin(ovAngle) - POINTER / 2,
              transform: [{ rotate: `${ovAngle + Math.PI / 2}rad` }],
            },
          ]}
        />
      ) : null}

      <View
        style={[
          isHero ? styles.heroCenter : styles.center,
          {
            width: centerSize,
            height: centerSize,
            borderRadius: centerSize / 2,
            left: (size - centerSize) / 2,
            top: (size - centerSize) / 2,
          },
        ]}
      >
        <SymbolView
          name={{ ios: 'drop.fill', android: 'water_drop', web: 'water_drop' }}
          tintColor={isHero ? '#F4A5B5' : BURGUNDY}
          size={isHero ? 16 : 18}
        />
        {isHero ? (
          <>
            <Text style={styles.heroDay} adjustsFontSizeToFit numberOfLines={1}>
              Day {phase.cycleDay}
            </Text>
            <Text style={styles.heroSub} numberOfLines={1} adjustsFontSizeToFit>
              of {total}-day cycle
            </Text>
          </>
        ) : (
          <>
            <Text style={styles.overline}>Cycle Day</Text>
            <Text style={styles.day} adjustsFontSizeToFit numberOfLines={1}>
              {phase.cycleDay} / {total}
            </Text>
            <View style={styles.pill}>
              <Text style={styles.pillText} numberOfLines={1} adjustsFontSizeToFit>
                {phaseLabel}
              </Text>
            </View>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { position: 'absolute', borderColor: BAND },
  dot: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  today: {
    borderWidth: 2,
    borderColor: C.white,
    shadowColor: BURGUNDY,
    shadowOpacity: 0.45,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
  dotText: { fontWeight: '700' },
  pointer: {
    position: 'absolute',
    width: 0,
    height: 0,
    borderLeftWidth: POINTER / 2 + 1,
    borderRightWidth: POINTER / 2 + 1,
    borderTopWidth: POINTER,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: DIAL_COLORS.ovulation.bg,
  },
  center: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    backgroundColor: C.white,
    shadowColor: '#5E174E',
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  heroCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    backgroundColor: HERO_CENTER,
    paddingHorizontal: 6,
  },
  heroDay: { fontSize: 18, fontWeight: '800', color: C.white, lineHeight: 22, marginTop: 2 },
  heroSub: { fontSize: 10, lineHeight: 13, fontWeight: '500', color: 'rgba(255,255,255,0.82)' },
  overline: { fontSize: 13, lineHeight: 17, color: C.ink, marginTop: 2 },
  day: { fontSize: 26, fontWeight: '800', color: C.ink, lineHeight: 31 },
  pill: {
    backgroundColor: BURGUNDY,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 3,
    marginTop: 3,
    maxWidth: '90%',
  },
  pillText: { fontSize: 11, lineHeight: 15, fontWeight: '700', color: C.white },
});
