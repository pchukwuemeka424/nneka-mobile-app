import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';

type Props = {
  title: string;
  subtitle?: string;
  accent?: string;
  /** Initial state only; the user can still collapse it. */
  defaultOpen?: boolean;
  children: ReactNode;
};

/** Collapsible row that keeps rarely needed options out of the way. */
export function LogDisclosure({ title, subtitle, accent = C.plum, defaultOpen = false, children }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <View style={[styles.box, { borderColor: `${accent}33`, backgroundColor: `${accent}0D` }]}>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [styles.head, pressed && styles.pressed]}
      >
        <View style={styles.text}>
          <Text style={[styles.title, { color: accent }]}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
        <SymbolView
          name={{
            ios: open ? 'chevron.up' : 'chevron.down',
            android: open ? 'expand_less' : 'expand_more',
            web: open ? 'expand_less' : 'expand_more',
          }}
          tintColor={accent}
          size={14}
        />
      </Pressable>
      {open ? <View style={styles.body}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 14, borderWidth: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  text: { flex: 1, gap: 2 },
  title: { fontSize: 14, lineHeight: 19, fontWeight: '800' },
  subtitle: { fontSize: 12, lineHeight: 16, color: C.muted },
  body: { paddingHorizontal: 12, paddingBottom: 12, gap: 8 },
  pressed: { opacity: 0.85 },
});
