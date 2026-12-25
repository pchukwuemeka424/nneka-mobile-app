import { useEffect, useRef, useState } from 'react';
import { FlatList, Image, Pressable, StyleSheet, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { Text } from '@/components/ui';
import {
  FETAL_MAX_WEEK,
  FETAL_MIN_WEEK,
  formatFetalLength,
  formatFetalWeight,
  getFetalWeek,
} from '@/content/fetalDevelopment';
import { fetalImageFor } from '@/content/fetalImages';

import { cardShadow, J } from './theme';

const WEEKS = Array.from(
  { length: FETAL_MAX_WEEK - FETAL_MIN_WEEK + 1 },
  (_, i) => i + FETAL_MIN_WEEK
);
const CHIP_W = 52;
const CHIP_GAP = 8;

export function BabyWeekScrubber({
  currentWeek,
  onReadMore,
}: {
  currentWeek: number;
  onReadMore: (week: number) => void;
}) {
  const todayWeek = Math.max(FETAL_MIN_WEEK, Math.min(FETAL_MAX_WEEK, currentWeek));
  const [selected, setSelected] = useState(todayWeek);
  const listRef = useRef<FlatList<number>>(null);

  useEffect(() => {
    setSelected(todayWeek);
  }, [todayWeek]);

  useEffect(() => {
    const index = selected - FETAL_MIN_WEEK;
    const id = setTimeout(() => {
      listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.5 });
    }, 50);
    return () => clearTimeout(id);
  }, [selected]);

  const data = getFetalWeek(selected);
  const isToday = selected === todayWeek;

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.title}>Baby week by week</Text>
        {!isToday ? (
          <Pressable
            onPress={() => setSelected(todayWeek)}
            style={({ pressed }) => [styles.todayChip, pressed && styles.pressed]}
            accessibilityRole="button"
            hitSlop={8}
          >
            <Text style={styles.todayText}>Back to week {todayWeek}</Text>
          </Pressable>
        ) : null}
      </View>

      <FlatList
        ref={listRef}
        horizontal
        data={WEEKS}
        keyExtractor={(w) => String(w)}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
        getItemLayout={(_, index) => ({
          length: CHIP_W + CHIP_GAP,
          offset: (CHIP_W + CHIP_GAP) * index,
          index,
        })}
        renderItem={({ item }) => {
          const active = item === selected;
          const now = item === todayWeek;
          return (
            <Pressable
              onPress={() => setSelected(item)}
              style={[styles.chip, now && styles.chipNow, active && styles.chipActive]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`Week ${item}`}
            >
              <Text style={[styles.chipTop, active && styles.chipTextActive]}>
                {now ? 'Now' : 'Wk'}
              </Text>
              <Text style={[styles.chipNum, active && styles.chipTextActive]}>{item}</Text>
            </Pressable>
          );
        }}
      />

      <View style={styles.card}>
        <View style={styles.imageWrap}>
          <Image
            source={fetalImageFor(selected)}
            style={styles.image}
            resizeMode="cover"
            accessibilityLabel={`Illustration of a baby at week ${selected}`}
          />
          <View style={styles.weekBadge}>
            <Text style={styles.weekBadgeText}>Week {selected}</Text>
          </View>
        </View>

        <Text style={styles.sizeLine}>
          About the size of <Text style={styles.sizeStrong}>{data.sizeLike}</Text>
        </Text>

        <View style={styles.metrics}>
          <Metric
            label={data.measure === 'crown-rump' ? 'Length (crown–rump)' : 'Length (head–heel)'}
            value={formatFetalLength(data.lengthCm)}
          />
          <Metric label="Weight" value={formatFetalWeight(data.weightG)} />
        </View>

        <View style={styles.facts}>
          {data.facts.map((fact) => (
            <View key={fact} style={styles.factRow}>
              <View style={styles.factDot} />
              <Text style={styles.factText}>{fact}</Text>
            </View>
          ))}
        </View>

        <Pressable
          onPress={() => onReadMore(selected)}
          style={({ pressed }) => [styles.readMore, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <Text style={styles.readMoreText}>Mother & baby guide for week {selected}</Text>
          <SymbolView
            name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
            tintColor={J.maroon}
            size={13}
            weight="semibold"
          />
        </Pressable>

        <Text style={styles.disclaimer}>
          Illustration only, not your baby. Sizes are averages and every baby grows differently.
        </Text>
      </View>
    </View>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  pressed: { opacity: 0.85 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: J.maroon, fontSize: 18, fontWeight: '800' },
  todayChip: {
    backgroundColor: J.soft,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  todayText: { color: J.maroon, fontSize: 12, fontWeight: '700' },
  chips: { gap: CHIP_GAP, paddingVertical: 2 },
  chip: {
    width: CHIP_W,
    height: 56,
    borderRadius: 16,
    backgroundColor: J.card,
    borderWidth: 1,
    borderColor: J.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipNow: { borderColor: J.maroon, borderWidth: 1.5 },
  chipActive: { backgroundColor: J.maroon, borderColor: J.maroon },
  chipTop: { color: J.muted, fontSize: 11, fontWeight: '600' },
  chipNum: { color: J.maroon, fontSize: 18, fontWeight: '800' },
  chipTextActive: { color: J.white },
  card: {
    backgroundColor: J.card,
    borderRadius: 22,
    padding: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: J.border,
    ...cardShadow,
  },
  imageWrap: { borderRadius: 18, overflow: 'hidden', aspectRatio: 1.35 },
  image: { width: '100%', height: '100%' },
  weekBadge: {
    position: 'absolute',
    left: 10,
    top: 10,
    backgroundColor: 'rgba(65,5,41,0.72)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  weekBadgeText: { color: J.white, fontSize: 13, fontWeight: '800' },
  sizeLine: { color: J.ink, fontSize: 15.5, lineHeight: 21 },
  sizeStrong: { color: J.maroon, fontWeight: '800' },
  metrics: { flexDirection: 'row', gap: 10 },
  metric: {
    flex: 1,
    backgroundColor: J.soft,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 2,
  },
  metricValue: { color: J.maroon, fontSize: 18, fontWeight: '800' },
  metricLabel: { color: J.body, fontSize: 12, fontWeight: '600' },
  facts: { gap: 8 },
  factRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  factDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: J.gold,
    marginTop: 7,
  },
  factText: { flex: 1, color: J.ink, fontSize: 14, lineHeight: 20 },
  readMore: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: J.border,
    paddingTop: 12,
  },
  readMoreText: { color: J.maroon, fontSize: 14, fontWeight: '700' },
  disclaimer: { color: J.muted, fontSize: 11.5, lineHeight: 16 },
});
