import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';

import { Text } from '@/components/ui/Text';
import { home as C } from '@/constants/homeDesign';

const logoMark = require('../../../assets/images/home/logo-clear.png');

type Props = {
  /** Replaces the default SOS chip on the right. */
  right?: ReactNode;
  showSos?: boolean;
};

export function AppHeader({ right, showSos = true }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.brandRow}>
        <Image source={logoMark} style={styles.logo} accessibilityIgnoresInvertColors />
        <View>
          <Text style={styles.brandName}>Nneka</Text>
          <Text style={styles.brandSub}>Mother & Child Care</Text>
        </View>
      </View>
      {right ?? (showSos ? <SosChip /> : null)}
    </View>
  );
}

export function SosChip() {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push('/sos')}
      style={({ pressed }) => [styles.sosChip, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel="Emergency SOS"
      hitSlop={6}
    >
      <SymbolView
        name={{ ios: 'phone.fill', android: 'call', web: 'call' }}
        tintColor={C.white}
        size={14}
      />
      <Text style={styles.sosChipText}>SOS</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: { width: 38, height: 38, borderRadius: 19 },
  brandName: { fontSize: 18, lineHeight: 22, fontWeight: '800', color: C.purple },
  brandSub: { fontSize: 12, lineHeight: 15, color: C.muted, fontWeight: '500' },
  sosChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.sos,
    borderRadius: 999,
    paddingHorizontal: 16,
    minHeight: 44,
  },
  sosChipText: { color: C.white, fontSize: 14, fontWeight: '800', letterSpacing: 0.5 },
  pressed: { opacity: 0.9 },
});
