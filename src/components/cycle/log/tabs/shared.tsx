import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';

export const PREGNANCY_ACCENT = '#6B3FA0';
export const INTIMACY_ACCENT = '#B0306A';

/** The single white card each tab renders its sections into. */
export function TabCard({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

export function Divider() {
  return <View style={styles.divider} />;
}

type Tone = 'warning' | 'danger' | 'period' | 'pregnancy';

const TONES: Record<Tone, { bg: string; border: string; title: string }> = {
  warning: { bg: C.warningSoft, border: C.warning, title: C.warning },
  danger: { bg: C.dangerSoft, border: C.danger, title: C.danger },
  period: { bg: C.periodSoft, border: C.period, title: C.ink },
  pregnancy: { bg: '#F1E8FA', border: PREGNANCY_ACCENT, title: PREGNANCY_ACCENT },
};

export function Notice({ tone, title, children }: { tone: Tone; title?: string; children?: ReactNode }) {
  const t = TONES[tone];
  return (
    <View style={[styles.notice, { backgroundColor: t.bg, borderLeftColor: t.border }]}>
      {title ? <Text style={[styles.noticeTitle, { color: t.title }]}>{title}</Text> : null}
      {children}
    </View>
  );
}

export function Bullet({ text }: { text: string }) {
  return (
    <View style={styles.bulletRow}>
      <View style={styles.bulletDot} />
      <Text style={styles.bulletText}>{text}</Text>
    </View>
  );
}

export const tabStyles = StyleSheet.create({
  group: { gap: 8 },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: C.ink },
  hint: { fontSize: 12, lineHeight: 16, color: C.muted },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  success: { fontSize: 12, lineHeight: 16, fontWeight: '700', color: C.success },
  riskItem: { gap: 2 },
  riskTitle: { fontSize: 13, lineHeight: 17, fontWeight: '700', color: C.ink },
  riskBody: { fontSize: 12, lineHeight: 17, color: C.ink },
  riskDate: { fontSize: 12, lineHeight: 17, fontWeight: '700', color: C.plum },
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: C.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
    gap: 18,
  },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: C.border },
  notice: { borderRadius: 14, padding: 12, gap: 8, borderLeftWidth: 3 },
  noticeTitle: { fontSize: 14, lineHeight: 19, fontWeight: '800' },
  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  bulletDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: C.burgundy, marginTop: 7 },
  bulletText: { flex: 1, fontSize: 13, lineHeight: 18, color: C.ink },
});
