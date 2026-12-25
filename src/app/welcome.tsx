import { useEffect } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui';
import { home as C } from '@/constants/homeDesign';
import { markWelcomeSeen } from '@/lib/auth/welcomeGate';

const logoMark = require('../../assets/images/home/logo-clear.png');
const heroMom = require('../../assets/images/auth/welcome-hero-pro.jpg');

const FEATURES = [
  {
    title: 'Week by week guide',
    ios: 'book.fill',
    android: 'auto_stories',
  },
  {
    title: 'Visit reminders',
    ios: 'calendar',
    android: 'calendar_month',
  },
  {
    title: 'SOS to your family',
    ios: 'light.beacon.max.fill',
    android: 'campaign',
  },
] as const;

export default function WelcomeScreen() {
  const router = useRouter();

  useEffect(() => {
    markWelcomeSeen();
  }, []);

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.brandRow}>
          <Image source={logoMark} style={styles.logo} resizeMode="contain" />
          <View>
            <Text style={styles.brandName}>Nneka</Text>
            <Text style={styles.brandSub}>Mother & Child Care</Text>
          </View>
        </View>

        <View style={styles.heroRow}>
          <View style={styles.heroCopy}>
            <Text style={styles.headline} accessibilityRole="header">
              Care for you and your baby, every step of the way
            </Text>
            <View style={styles.rule} />
            <Text style={styles.sub}>
              Follow your pregnancy, remember your visits, and reach help fast.
            </Text>
          </View>
          <Image
            source={heroMom}
            style={styles.hero}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
            accessible={false}
          />
        </View>

        <View style={styles.features}>
          {FEATURES.map((f) => (
            <View key={f.title} style={styles.feature}>
              <SymbolView
                name={{ ios: f.ios, android: f.android, web: f.android }}
                tintColor={C.purple}
                size={24}
              />
              <Text style={styles.featureText}>{f.title}</Text>
            </View>
          ))}
        </View>

        <View style={styles.actions}>
          <Pressable
            onPress={() => router.push('/(auth)/register')}
            style={({ pressed }) => [styles.primary, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Text style={styles.primaryText}>Get started</Text>
            <SymbolView
              name={{ ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' }}
              tintColor={C.white}
              size={18}
            />
          </Pressable>
          <Pressable
            onPress={() => router.push('/(auth)/login')}
            style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Text style={styles.secondaryText}>I already have an account</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.white },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
    gap: 20,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: { width: 48, height: 48 },
  brandName: { color: C.purple, fontSize: 26, lineHeight: 30, fontWeight: '800' },
  brandSub: {
    color: C.purple,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  heroRow: { flexDirection: 'row', alignItems: 'center', minHeight: 280 },
  heroCopy: { flex: 1, gap: 12, zIndex: 1 },
  headline: { color: '#1F1B3A', fontSize: 28, lineHeight: 34, fontWeight: '800' },
  rule: { width: 48, height: 4, borderRadius: 2, backgroundColor: C.purple },
  sub: { color: C.muted, fontSize: 16, lineHeight: 22 },
  hero: { width: '48%', height: 300, marginLeft: -12 },
  features: { flexDirection: 'row', gap: 10 },
  feature: {
    flex: 1,
    minHeight: 96,
    borderRadius: 16,
    backgroundColor: C.purpleSoft,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 10,
  },
  featureText: {
    color: C.ink,
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  actions: { gap: 12, marginTop: 'auto' },
  primary: {
    minHeight: 56,
    borderRadius: 16,
    backgroundColor: C.purple,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  primaryText: { color: C.white, fontSize: 17, fontWeight: '800' },
  secondary: {
    minHeight: 52,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: C.purple,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: { color: C.purple, fontSize: 16, fontWeight: '700' },
  pressed: { opacity: 0.9 },
});
