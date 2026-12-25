import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { SymbolView, type SFSymbol } from 'expo-symbols';

import { Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import type { ExpectationCard, ExpectationTone } from '@/lib/cycle/expectations';

const TONE: Record<ExpectationTone, { bg: string; accent: string; ios: SFSymbol; android: string }> = {
  pregnancy: { bg: '#F1E8FA', accent: '#6B3FA0', ios: 'heart.circle.fill', android: 'pregnant_woman' },
  alert: { bg: C.warningSoft, accent: C.warning, ios: 'exclamationmark.circle.fill', android: 'error' },
  period: { bg: C.periodSoft, accent: '#C8264F', ios: 'drop.fill', android: 'water_drop' },
  fertile: { bg: C.fertileSoft, accent: C.fertile, ios: 'sparkles', android: 'auto_awesome' },
  care: { bg: C.plumSoft, accent: C.plum, ios: 'heart.text.square.fill', android: 'spa' },
  info: { bg: '#F2F0F5', accent: '#5B5470', ios: 'lightbulb.fill', android: 'lightbulb' },
};

/** Horizontal "Today for you" carousel built from the expectation engine. */
export function ExpectationCards({ cards }: { cards: ExpectationCard[] }) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(320, width * 0.78);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      snapToInterval={cardWidth + 12}
      decelerationRate="fast"
      contentContainerStyle={styles.row}
      style={styles.scroller}
    >
      {cards.map((card) => {
        const t = TONE[card.tone];
        const cta = card.cta;
        return (
          <Pressable
            key={card.id}
            disabled={!cta}
            onPress={cta ? () => router.push(cta.href as Href) : undefined}
            accessibilityRole={cta ? 'button' : undefined}
            accessibilityLabel={`${card.title}. ${card.body}${cta ? ` ${cta.label}` : ''}`}
            style={({ pressed }) => [
              styles.card,
              { width: cardWidth, backgroundColor: t.bg },
              pressed && styles.pressed,
            ]}
          >
            <View style={[styles.icon, { backgroundColor: C.white }]}>
              <SymbolView
                name={{ ios: t.ios, android: t.android as never, web: t.android as never }}
                tintColor={t.accent}
                size={18}
              />
            </View>
            <Text style={styles.title}>{card.title}</Text>
            <Text style={styles.body}>{card.body}</Text>
            {cta ? (
              <View style={styles.ctaRow}>
                <Text style={[styles.cta, { color: t.accent }]}>{cta.label}</Text>
                <SymbolView
                  name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                  tintColor={t.accent}
                  size={11}
                />
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroller: { marginHorizontal: -16 },
  row: { paddingHorizontal: 16, gap: 12 },
  card: { borderRadius: 20, padding: 16, gap: 8, minHeight: 170 },
  pressed: { opacity: 0.88 },
  icon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 16, lineHeight: 21, fontWeight: '800', color: C.ink },
  body: { fontSize: 13, lineHeight: 19, color: C.ink, opacity: 0.85 },
  ctaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 'auto' },
  cta: { fontSize: 13, lineHeight: 17, fontWeight: '800' },
});
