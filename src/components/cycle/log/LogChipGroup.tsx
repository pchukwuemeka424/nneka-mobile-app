import { Pressable, StyleSheet, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import type { LogOption } from '@/content/cycle/logOptions';

type Props<T extends string> = {
  options: LogOption<T>[];
  value: T | null;
  onChange: (next: T | null) => void;
  accent?: string;
  disabled?: boolean;
};

/** Single-choice icon chips. Tapping the selected chip clears it. */
export function LogChipGroup<T extends string>({ options, value, onChange, accent = C.plum, disabled }: Props<T>) {
  return (
    <View style={styles.wrap} accessibilityRole="radiogroup">
      {options.map((o) => {
        const on = value === o.value;
        return (
          <Pressable
            key={o.value}
            disabled={disabled}
            onPress={() => onChange(on ? null : o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on, disabled }}
            accessibilityLabel={o.label}
            hitSlop={2}
            style={({ pressed }) => [
              styles.chip,
              on && { backgroundColor: accent, borderColor: accent },
              pressed && styles.pressed,
              disabled && styles.disabled,
            ]}
          >
            <View style={[styles.iconWrap, { backgroundColor: on ? 'rgba(255,255,255,0.22)' : `${accent}14` }]}>
              <SymbolView
                name={{ ios: o.ios, android: o.android as never, web: o.android as never }}
                tintColor={on ? C.white : accent}
                size={14}
              />
            </View>
            <Text style={[styles.label, on && styles.labelOn]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FCF8F9',
    paddingLeft: 5,
    paddingRight: 12,
    paddingVertical: 5,
    minHeight: 38,
  },
  iconWrap: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 13, lineHeight: 17, fontWeight: '600', color: C.ink },
  labelOn: { color: C.white, fontWeight: '800' },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
});
