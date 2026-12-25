import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconSpec } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { brand, cardShadow, tones, type ToneName } from '@/constants/theme';

/** A content card with an icon bubble heading. `tinted` fills the card with the tone's soft colour. */
export function SectionCard({
  title,
  eyebrow,
  icon,
  tone = 'plum',
  tinted = false,
  action,
  onPress,
  accessibilityLabel,
  style,
  children,
}: {
  title?: string;
  eyebrow?: string;
  icon?: IconSpec;
  tone?: ToneName;
  tinted?: boolean;
  action?: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const t = tones[tone];
  const surface = tinted
    ? { backgroundColor: t.bg, borderColor: t.border }
    : { backgroundColor: brand.white, borderColor: brand.border, ...cardShadow };

  const content = (
    <>
      {title || icon ? (
        <View style={styles.head}>
          {icon ? (
            <View style={[styles.bubble, { backgroundColor: tinted ? brand.white : t.bg }]}>
              <Icon name={icon} color={t.fg} size={17} />
            </View>
          ) : null}
          <View style={styles.headCopy}>
            {eyebrow ? <Text style={[styles.eyebrow, { color: t.fg }]}>{eyebrow.toUpperCase()}</Text> : null}
            {title ? (
              <Text style={[styles.title, tone === 'danger' && { color: t.fg }]} accessibilityRole="header">
                {title}
              </Text>
            ) : null}
          </View>
          {action ??
            (onPress ? <Icon name={{ ios: 'chevron.right', android: 'chevron_right' }} color={brand.faint} size={14} /> : null)}
        </View>
      ) : null}
      {children}
    </>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        style={({ pressed }) => [styles.card, surface, pressed && styles.pressed, style]}
      >
        {content}
      </Pressable>
    );
  }
  return <View style={[styles.card, surface, style]}>{content}</View>;
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: 1, padding: 16, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bubble: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  headCopy: { flex: 1, gap: 1 },
  eyebrow: { fontSize: 10, lineHeight: 13, fontWeight: '800', letterSpacing: 0.7 },
  title: { fontSize: 16, lineHeight: 21, fontWeight: '800', color: brand.ink },
  pressed: { opacity: 0.88 },
});
