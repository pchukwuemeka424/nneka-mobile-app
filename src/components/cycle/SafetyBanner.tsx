import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';

import { Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import { spacing } from '@/constants/theme';
import type { SafetyAction, SafetyResult } from '@/lib/cycle/safety';

const TONE = {
  emergency: { bg: C.dangerSoft, border: C.danger, ink: C.danger },
  urgent: { bg: C.warningSoft, border: C.warning, ink: C.warning },
  gp: { bg: C.plumSoft, border: C.plum, ink: C.plum },
  info: { bg: C.blush, border: C.blushDeep, ink: C.ink },
} as const;

export function SafetyActions({ actions }: { actions: SafetyAction[] }) {
  const router = useRouter();
  const run = (a: SafetyAction) => {
    if (a.kind === 'call') void Linking.openURL(`tel:${a.number}`);
    else if (a.kind === 'link') void WebBrowser.openBrowserAsync(a.url);
    else router.push(a.href as never);
  };
  return (
    <View style={styles.actions}>
      {actions.map((a) => (
        <Pressable
          key={a.label}
          onPress={() => run(a)}
          accessibilityRole={a.kind === 'link' ? 'link' : 'button'}
          style={({ pressed }) => [styles.action, pressed && { opacity: 0.85 }]}
        >
          <Text style={styles.actionText}>{a.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function SafetyBanner({ result }: { result: SafetyResult }) {
  if (result.level === 'none') return null;
  const tone = TONE[result.level];
  return (
    <View
      style={[styles.wrap, { backgroundColor: tone.bg, borderColor: tone.border }]}
      accessibilityRole="alert"
    >
      <Text style={[styles.title, { color: tone.ink }]}>{result.title}</Text>
      <Text style={styles.message}>{result.message}</Text>
      <SafetyActions actions={result.actions} />
      <Text style={styles.note}>This is guidance, not a diagnosis.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: 16, borderWidth: 1.5, padding: spacing.base, gap: spacing.sm },
  title: { fontSize: 16, fontWeight: '700' },
  message: { fontSize: 14, lineHeight: 21, color: C.ink },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  action: {
    backgroundColor: C.white,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 14,
    paddingVertical: 9,
    minHeight: 40,
    justifyContent: 'center',
  },
  actionText: { fontSize: 14, fontWeight: '700', color: C.plum },
  note: { fontSize: 12, color: C.muted },
});
