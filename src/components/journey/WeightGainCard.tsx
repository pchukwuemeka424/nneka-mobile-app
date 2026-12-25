import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgGrad, Path, Polyline, Stop } from 'react-native-svg';
import { format, parseISO } from 'date-fns';

import { Text } from '@/components/ui';
import type { CheckIn } from '@/types/database';

import { cardShadow, J } from './theme';

const CHART_H = 110;
const PAD = 8;

export function WeightGainCard({
  checkIns,
  onLog,
}: {
  checkIns: CheckIn[];
  onLog: () => void;
}) {
  const [width, setWidth] = useState(0);

  const points = useMemo(
    () =>
      checkIns
        .filter((c) => c.weight_kg != null)
        .map((c) => ({ at: c.logged_at, kg: Number(c.weight_kg) }))
        .sort((a, b) => Date.parse(a.at) - Date.parse(b.at)),
    [checkIns]
  );

  const first = points[0];
  const last = points[points.length - 1];
  const gain = first && last ? last.kg - first.kg : 0;

  const chart = useMemo(() => {
    if (points.length < 2 || width === 0) return null;
    const kgs = points.map((p) => p.kg);
    const min = Math.min(...kgs) - 0.5;
    const max = Math.max(...kgs) + 0.5;
    const t0 = Date.parse(points[0].at);
    const t1 = Date.parse(points[points.length - 1].at);
    const span = Math.max(1, t1 - t0);
    const xy = points.map((p) => ({
      x: PAD + ((Date.parse(p.at) - t0) / span) * (width - PAD * 2),
      y: PAD + (1 - (p.kg - min) / (max - min)) * (CHART_H - PAD * 2),
    }));
    const line = xy.map((p) => `${p.x},${p.y}`).join(' ');
    const area = `M${xy[0].x},${CHART_H} L${xy.map((p) => `${p.x},${p.y}`).join(' L')} L${xy[xy.length - 1].x},${CHART_H} Z`;
    return { xy, line, area };
  }, [points, width]);

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>Weight gain</Text>
        <Pressable
          onPress={onLog}
          style={({ pressed }) => [styles.logBtn, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <Text style={styles.logText}>+ Log weight</Text>
        </Pressable>
      </View>

      {points.length === 0 ? (
        <Text style={styles.empty}>
          Log your weight in a daily check-in to see your pregnancy weight trend here.
        </Text>
      ) : (
        <>
          <View style={styles.stats}>
            <Stat label="Start" value={`${first.kg.toFixed(1)} kg`} />
            <Stat label="Latest" value={`${last.kg.toFixed(1)} kg`} />
            <Stat
              label="Change"
              value={`${gain >= 0 ? '+' : ''}${gain.toFixed(1)} kg`}
              accent
            />
          </View>

          <View style={styles.chart} onLayout={onLayout}>
            {chart ? (
              <Svg width={width} height={CHART_H}>
                <Defs>
                  <SvgGrad id="wFill" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={J.maroon} stopOpacity={0.22} />
                    <Stop offset="1" stopColor={J.maroon} stopOpacity={0} />
                  </SvgGrad>
                </Defs>
                <Path d={chart.area} fill="url(#wFill)" />
                <Polyline points={chart.line} fill="none" stroke={J.maroon} strokeWidth={2.5} />
                {chart.xy.map((p, i) => (
                  <Circle key={i} cx={p.x} cy={p.y} r={3.5} fill={J.white} stroke={J.maroon} strokeWidth={2} />
                ))}
              </Svg>
            ) : (
              <Text style={styles.empty}>Log one more weight to see your trend line.</Text>
            )}
          </View>

          <View style={styles.axis}>
            <Text style={styles.axisText}>{format(parseISO(first.at), 'd MMM')}</Text>
            <Text style={styles.axisText}>{format(parseISO(last.at), 'd MMM')}</Text>
          </View>
        </>
      )}

      <Text style={styles.disclaimer}>
        Healthy weight gain depends on your starting weight. Ask your midwife or doctor what is right for you.
      </Text>
    </View>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, accent && styles.statAccent]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: J.card,
    borderRadius: 22,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: J.border,
    ...cardShadow,
  },
  pressed: { opacity: 0.85 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: J.maroon, fontSize: 18, fontWeight: '800' },
  logBtn: { backgroundColor: J.soft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  logText: { color: J.maroon, fontSize: 13, fontWeight: '700' },
  empty: { color: J.body, fontSize: 14, lineHeight: 20 },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, backgroundColor: J.bg, borderRadius: 12, padding: 10, gap: 2 },
  statValue: { color: J.ink, fontSize: 16, fontWeight: '800' },
  statAccent: { color: J.maroon },
  statLabel: { color: J.muted, fontSize: 11.5, fontWeight: '600' },
  chart: { height: CHART_H, justifyContent: 'center' },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -6 },
  axisText: { color: J.muted, fontSize: 11 },
  disclaimer: { color: J.muted, fontSize: 11.5, lineHeight: 16 },
});
