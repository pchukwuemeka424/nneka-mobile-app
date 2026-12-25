import { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { create } from 'zustand';

import { Text } from '@/components/ui/Text';
import { colors } from '@/constants/theme';

export type AppAlertButton = {
  text?: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void | Promise<void>;
};

export type AppAlertTone = 'info' | 'success' | 'warning' | 'danger' | 'error';

export type AppAlertOptions = {
  tone?: AppAlertTone;
  /** Tap outside to dismiss. Defaults to true when a cancel button exists or there is a single button. */
  cancelable?: boolean;
};

type AlertRequest = {
  id: number;
  title: string;
  message?: string;
  buttons: AppAlertButton[];
  tone: AppAlertTone;
  cancelable: boolean;
};

type AlertState = {
  queue: AlertRequest[];
  push: (req: AlertRequest) => void;
  shift: () => void;
};

const useAlertStore = create<AlertState>((set) => ({
  queue: [],
  push: (req) => set((s) => ({ queue: [...s.queue, req] })),
  shift: () => set((s) => ({ queue: s.queue.slice(1) })),
}));

let nextId = 1;

const ERROR_TITLE = /^(could ?n[o']t|could not|unable|failed|error|something went wrong)/i;
const SUCCESS_TITLE = /(sent|saved|success|done|thank|added|updated|complete)/i;
const WARNING_TITLE = /(no active|not configured|missing|required|permission|check)/i;

function inferTone(title: string, buttons: AppAlertButton[]): AppAlertTone {
  if (buttons.some((b) => b.style === 'destructive')) return 'danger';
  if (ERROR_TITLE.test(title)) return 'error';
  if (WARNING_TITLE.test(title)) return 'warning';
  if (SUCCESS_TITLE.test(title)) return 'success';
  return 'info';
}

/**
 * Drop-in replacement for `Alert.alert` that renders the branded in-app dialog.
 * Requires `<AppAlertHost />` to be mounted once near the app root.
 */
export function appAlert(
  title: string,
  message?: string,
  buttons?: AppAlertButton[],
  options?: AppAlertOptions
): void {
  const list = buttons && buttons.length > 0 ? buttons : [{ text: 'OK' }];
  const hasCancel = list.some((b) => b.style === 'cancel');
  useAlertStore.getState().push({
    id: nextId++,
    title,
    message,
    buttons: list,
    tone: options?.tone ?? inferTone(title, list),
    cancelable: options?.cancelable ?? (hasCancel || list.length === 1),
  });
}

const TONES: Record<
  AppAlertTone,
  { icon: { ios: SFSymbol; android: string; web: string }; fg: string; bg: string }
> = {
  info: {
    icon: { ios: 'info.circle.fill', android: 'info', web: 'info' },
    fg: colors.purple,
    bg: colors.purpleSoft,
  },
  success: {
    icon: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
    fg: colors.success,
    bg: colors.successSoft,
  },
  warning: {
    icon: { ios: 'exclamationmark.circle.fill', android: 'error', web: 'error' },
    fg: colors.warning,
    bg: colors.warningSoft,
  },
  danger: {
    icon: { ios: 'trash.fill', android: 'delete', web: 'delete' },
    fg: colors.danger,
    bg: colors.dangerSoft,
  },
  error: {
    icon: { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' },
    fg: colors.danger,
    bg: colors.dangerSoft,
  },
};

export function AppAlertHost() {
  const current = useAlertStore((s) => s.queue[0]);
  const shift = useAlertStore((s) => s.shift);

  const fade = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.92)).current;
  const closing = useRef(false);

  useEffect(() => {
    if (!current) return;
    closing.current = false;
    fade.setValue(0);
    scale.setValue(0.92);
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 180,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        damping: 16,
        stiffness: 220,
        mass: 0.8,
        useNativeDriver: true,
      }),
    ]).start();
  }, [current, fade, scale]);

  const close = (button?: AppAlertButton) => {
    if (closing.current) return;
    closing.current = true;
    Animated.parallel([
      Animated.timing(fade, { toValue: 0, duration: 140, useNativeDriver: true }),
      Animated.timing(scale, { toValue: 0.96, duration: 140, useNativeDriver: true }),
    ]).start(() => {
      shift();
      if (button?.onPress) void button.onPress();
    });
  };

  if (!current) return null;

  const tone = TONES[current.tone];
  const cancelButton = current.buttons.find((b) => b.style === 'cancel');
  const stacked =
    current.buttons.length > 2 || current.buttons.some((b) => (b.text ?? '').length > 14);
  const ordered = stacked
    ? [
        ...current.buttons.filter((b) => b.style !== 'cancel'),
        ...current.buttons.filter((b) => b.style === 'cancel'),
      ]
    : [
        ...current.buttons.filter((b) => b.style === 'cancel'),
        ...current.buttons.filter((b) => b.style !== 'cancel'),
      ];
  const primaryIndex = ordered.findIndex((b) => b.style !== 'cancel');

  const onBackdrop = () => {
    if (!current.cancelable) return;
    close(cancelButton ?? (current.buttons.length === 1 ? current.buttons[0] : undefined));
  };

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onBackdrop}
    >
      <Animated.View style={[styles.backdrop, { opacity: fade }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onBackdrop}
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
        />
        <Animated.View
          style={[styles.card, { transform: [{ scale }] }]}
          accessibilityViewIsModal
          accessibilityRole="alert"
        >
          <View style={[styles.iconWrap, { backgroundColor: tone.bg }]}>
            <SymbolView name={tone.icon as never} tintColor={tone.fg} size={28} />
          </View>

          <Text style={styles.title}>{current.title}</Text>
          {current.message ? (
            <ScrollView style={styles.messageScroll} bounces={false}>
              <Text style={styles.message}>{current.message}</Text>
            </ScrollView>
          ) : null}

          <View style={[styles.buttons, stacked && styles.buttonsStacked]}>
            {ordered.map((b, i) => {
              const isCancel = b.style === 'cancel';
              const isDestructive = b.style === 'destructive';
              const isPrimary = !isCancel && (isDestructive || i === primaryIndex);
              return (
                <Pressable
                  key={`${b.text}-${i}`}
                  onPress={() => close(b)}
                  style={({ pressed }) => [
                    styles.btn,
                    !stacked && styles.btnFlex,
                    isPrimary
                      ? { backgroundColor: isDestructive ? colors.danger : colors.purple }
                      : isCancel
                        ? styles.btnCancel
                        : styles.btnSecondary,
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                >
                  <Text
                    style={[
                      styles.btnText,
                      isPrimary
                        ? styles.btnTextPrimary
                        : isDestructive
                          ? { color: colors.danger }
                          : styles.btnTextSecondary,
                    ]}
                    numberOfLines={1}
                  >
                    {b.text ?? 'OK'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(43,10,32,0.48)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.white,
    borderRadius: 26,
    paddingTop: 24,
    paddingHorizontal: 20,
    paddingBottom: 18,
    alignItems: 'center',
    shadowColor: '#2B0A20',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.22,
    shadowRadius: 30,
    elevation: 12,
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    color: colors.text,
    fontSize: 18,
    lineHeight: 23,
    fontWeight: '800',
    textAlign: 'center',
  },
  messageScroll: { maxHeight: 220, marginTop: 8, alignSelf: 'stretch' },
  message: {
    color: '#5A4A56',
    fontSize: 14.5,
    lineHeight: 21,
    textAlign: 'center',
  },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 20, alignSelf: 'stretch' },
  buttonsStacked: { flexDirection: 'column' },
  btn: {
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  btnFlex: { flex: 1 },
  btnCancel: { backgroundColor: '#F4EEF1' },
  btnSecondary: {
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.purpleBorder,
  },
  btnText: { fontSize: 15, fontWeight: '700' },
  btnTextPrimary: { color: colors.white },
  btnTextSecondary: { color: colors.purple },
  pressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
});
