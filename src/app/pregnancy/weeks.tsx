import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';

import { PageHeader, Screen, Text } from '@/components/ui';
import { brand, cardShadow, colors, radii, spacing, tones } from '@/constants/theme';
import { PREGNANCY_WEEKS } from '@/content/pregnancyWeeks';
import { clampPregnancyWeek } from '@/lib/pregnancy/calculations';
import { usePregnancyStore } from '@/stores/pregnancyStore';

/** Full 1–42 week browser — kept off the main Pregnancy hub for clarity. */
export default function PregnancyWeeksListScreen() {
  const router = useRouter();
  const snapshot = usePregnancyStore((s) => s.snapshot);
  const currentWeek = snapshot?.isValid ? clampPregnancyWeek(snapshot.gestationalAgeWeeks) : null;

  return (
    <Screen scroll={false} contentStyle={styles.screen}>
      <PageHeader
        eyebrow={currentWeek ? `You are in week ${currentWeek}` : 'Pregnancy'}
        title="All weeks"
        subtitle="Open any unlocked week for antenatal care focus and danger signs. Future weeks unlock as you reach them."
        onBack={() => router.back()}
      />
      <FlatList
        data={PREGNANCY_WEEKS}
        keyExtractor={(item) => String(item.weekNumber)}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => {
          const active = currentWeek !== null && item.weekNumber === currentWeek;
          const locked = currentWeek !== null && item.weekNumber > currentWeek;
          return (
            <Pressable
              disabled={locked}
              onPress={() => router.push(`/pregnancy/week/${item.weekNumber}`)}
              style={[styles.row, active && styles.rowActive, locked && styles.rowLocked]}
              accessibilityRole="button"
              accessibilityState={{ disabled: locked }}
              accessibilityLabel={locked ? `Week ${item.weekNumber}, locked` : `Week ${item.weekNumber}`}
            >
              <View style={[styles.badge, active && styles.badgeActive, locked && styles.badgeLocked]}>
                <Text
                  variant="label"
                  color={active ? colors.textInverse : locked ? colors.textMuted : brand.burgundy}
                >
                  {item.weekNumber}
                </Text>
              </View>
              <View style={styles.rowCopy}>
                <View style={styles.rowTitle}>
                  <SymbolView
                    name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }}
                    tintColor={locked ? colors.textMuted : brand.burgundy}
                    size={15}
                  />
                  <Text variant="heading" color={locked ? colors.textMuted : undefined}>
                    Week {item.weekNumber}
                  </Text>
                </View>
                <Text variant="caption" color={colors.textMuted} numberOfLines={2}>
                  {locked ? `Unlocks at week ${item.weekNumber}` : item.babyDevelopment}
                </Text>
              </View>
              {locked ? (
                <View style={styles.lockWrap}>
                  <SymbolView
                    name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }}
                    tintColor={colors.textMuted}
                    size={18}
                  />
                </View>
              ) : null}
            </Pressable>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, gap: spacing.md, paddingBottom: 0 },
  list: { gap: spacing.sm, paddingBottom: spacing.xxl },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    backgroundColor: brand.white,
    borderWidth: 1,
    borderColor: brand.border,
    borderRadius: 20,
    padding: spacing.base,
    alignItems: 'center',
    ...cardShadow,
  },
  rowActive: {
    borderColor: brand.burgundy,
    backgroundColor: tones.plum.bg,
  },
  rowLocked: {
    backgroundColor: '#F8F7F7',
    opacity: 0.72,
  },
  badge: {
    width: 40,
    height: 40,
    borderRadius: radii.full,
    backgroundColor: tones.plum.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeActive: { backgroundColor: brand.burgundy },
  badgeLocked: { backgroundColor: '#ECE9E9' },
  rowCopy: { flex: 1, gap: 2 },
  rowTitle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  lockWrap: {
    width: 32,
    height: 32,
    borderRadius: radii.full,
    backgroundColor: '#ECE9E9',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
