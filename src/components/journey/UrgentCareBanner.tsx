import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';

import { Text } from '@/components/ui';

import { J } from './theme';

export function UrgentCareBanner({ title, body }: { title: string; body: string }) {
  const router = useRouter();
  return (
    <View style={styles.banner} accessibilityRole="alert">
      <View style={styles.header}>
        <SymbolView
          name={{ ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }}
          tintColor={J.sos}
          size={20}
        />
        <Text style={styles.title}>{title}</Text>
      </View>
      <Text style={styles.body}>{body}</Text>
      <View style={styles.actions}>
        <Pressable
          onPress={() => router.push('/sos')}
          style={({ pressed }) => [styles.btn, styles.sosBtn, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <Text style={styles.sosText}>SOS / Call for help</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push('/hospital')}
          style={({ pressed }) => [styles.btn, styles.hospBtn, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <Text style={styles.hospText}>My hospital</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: J.sosSoft,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: J.sosBorder,
    padding: 14,
    gap: 8,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, color: J.sos, fontSize: 15.5, fontWeight: '800' },
  body: { color: J.ink, fontSize: 14, lineHeight: 20 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 2 },
  btn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  sosBtn: { backgroundColor: J.sos },
  hospBtn: { backgroundColor: J.white, borderWidth: 1, borderColor: J.sosBorder },
  sosText: { color: J.white, fontSize: 13.5, fontWeight: '800' },
  hospText: { color: J.maroon, fontSize: 13.5, fontWeight: '800' },
  pressed: { opacity: 0.88 },
});
