import { useEffect, useRef, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SymbolView, type SFSymbol } from 'expo-symbols';

import { Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';

export type LogTabDef<K extends string> = {
  key: K;
  label: string;
  ios: SFSymbol;
  android: string;
  /** Shows a small dot once something is logged in this category. */
  done?: boolean;
};

type Props<K extends string> = {
  tabs: LogTabDef<K>[];
  value: K;
  onChange: (key: K) => void;
};

/** Horizontally scrollable category pills for the daily log. */
export function LogTabs<K extends string>({ tabs, value, onChange }: Props<K>) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef<Record<string, number>>({});

  useEffect(() => {
    const x = offsets.current[value];
    if (x != null) scrollRef.current?.scrollTo({ x: Math.max(0, x - 24), animated: true });
  }, [value]);

  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityRole="tablist"
    >
      {tabs.map((t) => {
        const on = t.key === value;
        return (
          <Pressable
            key={t.key}
            onLayout={(e) => {
              offsets.current[t.key] = e.nativeEvent.layout.x;
            }}
            onPress={() => onChange(t.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${t.label}${t.done ? ', logged' : ''}`}
            style={({ pressed }) => [styles.tab, on && styles.tabOn, pressed && styles.pressed]}
          >
            <SymbolView
              name={{ ios: t.ios, android: t.android as never, web: t.android as never }}
              tintColor={on ? C.white : C.plum}
              size={14}
            />
            <Text style={[styles.label, on && styles.labelOn]}>{t.label}</Text>
            {t.done ? <View style={[styles.dot, on && styles.dotOn]} /> : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.white,
  },
  tabOn: { backgroundColor: C.plum, borderColor: C.plum },
  label: { fontSize: 13, lineHeight: 17, fontWeight: '700', color: C.ink },
  labelOn: { color: C.white },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.period },
  dotOn: { backgroundColor: C.white },
  pressed: { opacity: 0.85 },
});
