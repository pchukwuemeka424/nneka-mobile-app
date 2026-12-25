import { Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';

import { Text } from '@/components/ui/Text';
import { home } from '@/constants/homeDesign';
import { radii, spacing } from '@/constants/theme';

export function SosButton({ compact = false }: { compact?: boolean }) {
  const router = useRouter();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Emergency SOS"
      onPress={() => router.push('/sos')}
      style={({ pressed }) => [
        styles.btn,
        compact && styles.compact,
        pressed && styles.pressed,
      ]}
    >
      <Text variant="label" color={home.white} style={styles.label}>
        SOS
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    backgroundColor: home.sos,
    borderRadius: radii.full,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compact: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  label: {
    letterSpacing: 1,
    fontWeight: '700',
  },
  pressed: { opacity: 0.9 },
});
