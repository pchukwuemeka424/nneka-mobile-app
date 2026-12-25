import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { brand, cardShadow } from '@/constants/theme';

/** Round back button used at the top of every inner screen. */
export function BackButton({ onPress }: { onPress?: () => void }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Go back"
      hitSlop={8}
      onPress={() => {
        if (onPress) return onPress();
        if (router.canGoBack()) router.back();
        else router.replace('/(tabs)');
      }}
      style={({ pressed }) => [styles.back, pressed && styles.pressed]}
    >
      <Icon name={{ ios: 'chevron.left', android: 'arrow_back' }} color={brand.ink} size={17} />
    </Pressable>
  );
}

export function PageHeader({
  title,
  subtitle,
  eyebrow,
  right,
  onBack,
  showBack = true,
}: {
  title?: string;
  subtitle?: string;
  eyebrow?: string;
  right?: ReactNode;
  onBack?: () => void;
  showBack?: boolean;
}) {
  return (
    <View style={styles.wrap}>
      {showBack || right ? (
        <View style={styles.bar}>
          {showBack ? <BackButton onPress={onBack} /> : <View />}
          {right ?? null}
        </View>
      ) : null}
      {eyebrow ? <Text style={styles.eyebrow}>{eyebrow.toUpperCase()}</Text> : null}
      {title ? (
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4, marginBottom: 2 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: brand.white,
    borderWidth: 1,
    borderColor: brand.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...cardShadow,
  },
  eyebrow: { fontSize: 11, lineHeight: 14, fontWeight: '800', letterSpacing: 0.8, color: brand.burgundy },
  title: { fontSize: 26, lineHeight: 32, fontWeight: '800', color: brand.ink, letterSpacing: -0.4 },
  subtitle: { fontSize: 14, lineHeight: 20, color: brand.muted },
  pressed: { opacity: 0.8 },
});
