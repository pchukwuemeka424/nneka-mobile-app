import { Pressable, StyleSheet, View } from 'react-native';
import { SymbolView, type SFSymbol } from 'expo-symbols';

import { Text } from '@/components/ui';

import { cardShadow, J } from './theme';

export type TrackerTool = {
  key: string;
  title: string;
  subtitle: string;
  icon: { ios: SFSymbol; android: string; web: string };
  onPress: () => void;
  highlight?: boolean;
};

export function TrackerToolsGrid({ tools }: { tools: TrackerTool[] }) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Trackers</Text>
      <View style={styles.grid}>
        {tools.map((tool) => (
          <Pressable
            key={tool.key}
            onPress={tool.onPress}
            style={({ pressed }) => [
              styles.tile,
              tool.highlight && styles.tileHighlight,
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={`${tool.title}. ${tool.subtitle}`}
          >
            <View style={[styles.iconWrap, tool.highlight && styles.iconWrapHighlight]}>
              <SymbolView
                name={tool.icon as never}
                tintColor={tool.highlight ? J.white : J.maroon}
                size={20}
              />
            </View>
            <Text style={styles.tileTitle}>{tool.title}</Text>
            <Text style={styles.tileSub} numberOfLines={2}>
              {tool.subtitle}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  title: { color: J.maroon, fontSize: 18, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: J.card,
    borderRadius: 18,
    padding: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: J.border,
    minHeight: 124,
    ...cardShadow,
  },
  tileHighlight: { borderColor: J.gold, backgroundColor: '#FFF9EE' },
  pressed: { opacity: 0.88 },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: J.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapHighlight: { backgroundColor: J.maroon },
  tileTitle: { color: J.ink, fontSize: 15, fontWeight: '800', marginTop: 2 },
  tileSub: { color: J.body, fontSize: 12.5, lineHeight: 17 },
});
