import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SymbolView, type SFSymbol } from 'expo-symbols';

import { Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';

type Props = {
  title: string;
  ios: SFSymbol;
  android: string;
  accent?: string;
  hint?: string;
  /** `plain` drops the card chrome for use inside a tab card. */
  variant?: 'card' | 'plain';
  children: ReactNode;
};

/** One category in the quick daily log. */
export function LogSection({ title, ios, android, accent = C.plum, hint, variant = 'card', children }: Props) {
  return (
    <View style={variant === 'card' ? styles.card : styles.plain}>
      <View style={styles.head}>
        <View style={[styles.icon, { backgroundColor: `${accent}1A` }]}>
          <SymbolView name={{ ios, android: android as never, web: android as never }} tintColor={accent} size={15} />
        </View>
        <Text style={variant === 'card' ? styles.title : styles.titlePlain} accessibilityRole="header">
          {title}
        </Text>
      </View>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: C.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.border,
    padding: 14,
    gap: 10,
  },
  plain: { gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  icon: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 16, lineHeight: 21, fontWeight: '800', color: C.ink },
  titlePlain: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: C.ink },
  hint: { fontSize: 12, lineHeight: 16, color: C.muted, marginTop: -4 },
});
