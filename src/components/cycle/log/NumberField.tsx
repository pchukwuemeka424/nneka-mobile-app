import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';

type Props = {
  label: string;
  unit: string;
  value: number | null;
  onChange: (next: number | null) => void;
  min: number;
  max: number;
  placeholder: string;
  disabled?: boolean;
};

/** Decimal input for weight and temperature. Only valid, in-range values are reported. */
export function NumberField({ label, unit, value, onChange, min, max, placeholder, disabled }: Props) {
  const [text, setText] = useState(value == null ? '' : String(value));
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    setText((current) => {
      const parsed = Number(current.replace(',', '.'));
      return current !== '' && parsed === value ? current : value == null ? '' : String(value);
    });
  }, [value]);

  const handle = (raw: string) => {
    setText(raw);
    const cleaned = raw.replace(',', '.').trim();
    if (cleaned === '') {
      setInvalid(false);
      onChange(null);
      return;
    }
    const n = Number(cleaned);
    const ok = Number.isFinite(n) && n >= min && n <= max;
    setInvalid(!ok);
    if (ok) onChange(Math.round(n * 100) / 100);
  };

  return (
    <View style={styles.row}>
      <View style={styles.flex}>
        <Text style={styles.label}>{label}</Text>
        {invalid ? <Text style={styles.error}>{`Enter a value between ${min} and ${max}`}</Text> : null}
      </View>
      <View style={[styles.inputWrap, invalid && styles.inputInvalid]}>
        <TextInput
          value={text}
          onChangeText={handle}
          editable={!disabled}
          keyboardType="decimal-pad"
          placeholder={placeholder}
          placeholderTextColor={C.faint}
          accessibilityLabel={`${label} in ${unit}`}
          style={styles.input}
          maxLength={6}
        />
        <Text style={styles.unit}>{unit}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  label: { fontSize: 14, lineHeight: 19, fontWeight: '600', color: C.ink },
  error: { fontSize: 11, lineHeight: 15, color: C.danger },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    backgroundColor: '#FCF8F9',
    paddingHorizontal: 10,
    minWidth: 118,
  },
  inputInvalid: { borderColor: C.danger },
  input: { flex: 1, fontSize: 15, fontWeight: '700', color: C.ink, paddingVertical: 8, textAlign: 'right' },
  unit: { fontSize: 13, color: C.muted, marginLeft: 4 },
});
