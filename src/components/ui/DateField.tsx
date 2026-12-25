import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import DateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { format, isValid, parseISO } from 'date-fns';
import { SymbolView } from 'expo-symbols';

import { Text } from '@/components/ui/Text';
import { home as C } from '@/constants/homeDesign';
import { colors, spacing } from '@/constants/theme';

type Mode = 'date' | 'datetime';

type Props = {
  /** Display label above the field (optional). */
  label?: string;
  /** Value as `yyyy-MM-dd` for date, or ISO string for datetime. */
  value: string;
  onChange: (next: string) => void;
  mode?: Mode;
  placeholder?: string;
  minimumDate?: Date;
  maximumDate?: Date;
  invalid?: boolean;
  accessibilityLabel?: string;
};

function parseValue(value: string, mode: Mode): Date {
  if (!value.trim()) return new Date();
  if (mode === 'date') {
    const d = parseISO(value.length === 10 ? `${value}T12:00:00` : value);
    return isValid(d) ? d : new Date();
  }
  const d = parseISO(value);
  return isValid(d) ? d : new Date();
}

function formatDisplay(value: string, mode: Mode, placeholder: string): string {
  if (!value.trim()) return placeholder;
  const d = parseValue(value, mode);
  if (!isValid(d)) return placeholder;
  return mode === 'date' ? format(d, 'dd MMM yyyy') : format(d, 'dd MMM yyyy · HH:mm');
}

function toOutput(date: Date, mode: Mode): string {
  if (mode === 'date') return format(date, 'yyyy-MM-dd');
  return date.toISOString();
}

export function DateField({
  label,
  value,
  onChange,
  mode = 'date',
  placeholder = 'Select date',
  minimumDate,
  maximumDate,
  invalid,
  accessibilityLabel,
}: Props) {
  const [open, setOpen] = useState(false);
  const [androidStep, setAndroidStep] = useState<'date' | 'time'>('date');
  const [draft, setDraft] = useState(() => parseValue(value, mode));

  const commit = (date: Date) => {
    onChange(toOutput(date, mode));
  };

  const openPicker = () => {
    setDraft(parseValue(value, mode));
    setAndroidStep('date');
    setOpen(true);
  };

  const onAndroidChange = (event: DateTimePickerEvent, date?: Date) => {
    if (event.type === 'dismissed' || !date) {
      setOpen(false);
      return;
    }
    if (mode === 'datetime' && androidStep === 'date') {
      const next = new Date(draft);
      next.setFullYear(date.getFullYear(), date.getMonth(), date.getDate());
      setDraft(next);
      setAndroidStep('time');
      return;
    }
    if (mode === 'datetime' && androidStep === 'time') {
      const next = new Date(draft);
      next.setHours(date.getHours(), date.getMinutes(), 0, 0);
      setOpen(false);
      commit(next);
      return;
    }
    setOpen(false);
    commit(date);
  };

  const onIosChange = (_event: DateTimePickerEvent, date?: Date) => {
    if (date) {
      setDraft(date);
      commit(date);
    }
  };

  return (
    <View style={styles.wrap}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <Pressable
        onPress={openPicker}
        style={({ pressed }) => [
          styles.shell,
          invalid && styles.invalid,
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label ?? placeholder}
      >
        <SymbolView
          name={{
            ios: mode === 'datetime' ? 'calendar.badge.clock' : 'calendar',
            android: 'calendar_today',
            web: 'calendar_today',
          }}
          tintColor={invalid ? '#C43B2E' : C.purple}
          size={18}
        />
        <Text style={[styles.value, !value.trim() && styles.placeholder]} numberOfLines={1}>
          {formatDisplay(value, mode, placeholder)}
        </Text>
        <SymbolView
          name={{ ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }}
          tintColor={C.muted}
          size={14}
        />
      </Pressable>

      {Platform.OS === 'android' && open ? (
        <DateTimePicker
          value={draft}
          mode={mode === 'datetime' && androidStep === 'time' ? 'time' : 'date'}
          display="default"
          onChange={onAndroidChange}
          minimumDate={androidStep === 'date' ? minimumDate : undefined}
          maximumDate={androidStep === 'date' ? maximumDate : undefined}
        />
      ) : null}

      {Platform.OS === 'ios' && open ? (
        <Modal transparent animationType="fade" visible onRequestClose={() => setOpen(false)}>
          <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
            <View style={styles.sheet}>
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetTitle}>
                  {label ?? (mode === 'datetime' ? 'Date & time' : 'Date')}
                </Text>
                <Pressable onPress={() => setOpen(false)} hitSlop={10}>
                  <Text style={styles.done}>Done</Text>
                </Pressable>
              </View>
              <DateTimePicker
                value={draft}
                mode={mode === 'datetime' ? 'datetime' : 'date'}
                display="spinner"
                onChange={onIosChange}
                minimumDate={minimumDate}
                maximumDate={maximumDate}
                themeVariant="light"
                style={styles.iosPicker}
              />
            </View>
          </Pressable>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  label: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  shell: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E7DDE4',
    backgroundColor: C.white,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  invalid: {
    borderColor: '#E8A39C',
    backgroundColor: '#FFF8F7',
  },
  value: {
    flex: 1,
    color: C.ink,
    fontSize: 15,
    fontWeight: '500',
  },
  placeholder: {
    color: '#A898A4',
    fontWeight: '400',
  },
  pressed: { opacity: 0.92 },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(43,16,42,0.35)',
  },
  sheet: {
    backgroundColor: C.white,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingBottom: 28,
    paddingTop: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingBottom: 4,
  },
  sheetTitle: {
    color: C.ink,
    fontSize: 16,
    fontWeight: '700',
  },
  done: {
    color: C.purple,
    fontSize: 16,
    fontWeight: '700',
  },
  iosPicker: {
    alignSelf: 'center',
  },
});
