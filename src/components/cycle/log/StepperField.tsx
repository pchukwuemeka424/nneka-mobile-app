import { Pressable, StyleSheet, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';

type Props = {
  label: string;
  value: number | null;
  onChange: (next: number | null) => void;
  step: number;
  min: number;
  max: number;
  /** Value used for the first tap on "+" when nothing is logged yet. */
  start: number;
  unit: string;
  disabled?: boolean;
};

/** Minus / value / plus control for sleep hours and water glasses. */
export function StepperField({ label, value, onChange, step, min, max, start, unit, disabled }: Props) {
  const round = (n: number) => Math.round(n * 10) / 10;
  const dec = () => {
    if (value == null) return;
    const next = round(value - step);
    onChange(next < min ? null : next);
  };
  const inc = () => onChange(value == null ? start : Math.min(max, round(value + step)));

  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.control}>
        <Pressable
          onPress={dec}
          disabled={disabled || value == null}
          accessibilityRole="button"
          accessibilityLabel={`Decrease ${label}`}
          hitSlop={6}
          style={({ pressed }) => [styles.btn, (disabled || value == null) && styles.btnOff, pressed && styles.pressed]}
        >
          <SymbolView name={{ ios: 'minus', android: 'remove', web: 'remove' }} tintColor={C.plum} size={14} />
        </Pressable>
        <Text style={styles.value} accessibilityLiveRegion="polite">
          {value == null ? '—' : `${value} ${unit}`}
        </Text>
        <Pressable
          onPress={inc}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={`Increase ${label}`}
          hitSlop={6}
          style={({ pressed }) => [styles.btn, disabled && styles.btnOff, pressed && styles.pressed]}
        >
          <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} tintColor={C.plum} size={14} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  label: { fontSize: 14, lineHeight: 19, fontWeight: '600', color: C.ink, flex: 1 },
  control: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  btn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: C.plumSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnOff: { opacity: 0.4 },
  pressed: { opacity: 0.8 },
  value: { minWidth: 84, textAlign: 'center', fontSize: 15, lineHeight: 20, fontWeight: '800', color: C.ink },
});
