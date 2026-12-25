import { useState } from 'react';
import {
  Dimensions,
  Image,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Text, TextInput } from '@/components/ui';
import { colors, radii, spacing } from '@/constants/theme';
import { signUpMother } from '@/features/auth/api';
import { isValidNigeriaPhone } from '@/lib/auth/phone';
import { useAuthStore } from '@/stores/authStore';

const registerHero = require('../../../assets/images/auth/register-hero-mother-baby.jpg');
const HERO_H = Math.min(Dimensions.get('window').height * 0.36, 300);

export default function RegisterScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const refreshProfile = useAuthStore((s) => s.refreshProfile);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async () => {
    if (!fullName.trim() || !isValidNigeriaPhone(phone) || password.length < 8) {
      setError(
        'Enter your full name, a valid Nigerian phone number, and a password of at least 8 characters.'
      );
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await signUpMother({ phone, password, fullName });
      await refreshProfile();
      router.replace('/onboarding');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create account.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
          contentContainerStyle={styles.scrollContent}
        >
          <ImageBackground
            source={registerHero}
            style={[styles.hero, { height: HERO_H }]}
            resizeMode="cover"
            imageStyle={styles.heroImage}
          >
            <LinearGradient
              colors={['rgba(80,27,71,0.12)', 'rgba(80,27,71,0.5)', colors.cream]}
              locations={[0, 0.55, 1]}
              style={StyleSheet.absoluteFill}
            />
            <View style={[styles.heroTop, { paddingTop: insets.top + spacing.sm }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Go back"
                onPress={() => {
                  if (router.canGoBack()) router.back();
                  else router.replace('/welcome');
                }}
                style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
              >
                <SymbolView
                  name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }}
                  tintColor={colors.white}
                  size={18}
                />
              </Pressable>
            </View>
            <View style={styles.heroBrand}>
              <Image
                source={require('../../../assets/images/home/logo-clear.png')}
                style={styles.logo}
                resizeMode="contain"
              />
              <Text style={styles.brandName}>Nneka</Text>
              <Text style={styles.brandSub}>Start your care journey</Text>
            </View>
          </ImageBackground>

          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.xl) }]}>
            <Text variant="title">Create account</Text>
            <Text variant="body" color={colors.textMuted}>
              Track your pregnancy, antenatal visits and get help fast in an emergency.
            </Text>

            <TextInput
              autoComplete="name"
              textContentType="name"
              value={fullName}
              onChangeText={setFullName}
              placeholder="Full name"
            />
            <TextInput
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
              value={phone}
              onChangeText={setPhone}
              placeholder="Phone number (0803…)"
            />

            <View>
              <TextInput
                secureTextEntry={!showPassword}
                autoComplete="new-password"
                textContentType="newPassword"
                value={password}
                onChangeText={setPassword}
                placeholder="Password (min. 8 characters)"
              />
              <Pressable
                onPress={() => setShowPassword((v) => !v)}
                style={styles.showPass}
                hitSlop={8}
              >
                <Text variant="caption" color={colors.purple}>
                  {showPassword ? 'Hide' : 'Show'}
                </Text>
              </Pressable>
            </View>

            <TextInput
              secureTextEntry={!showPassword}
              autoComplete="new-password"
              textContentType="newPassword"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Type the password again"
            />

            {error ? (
              <Text variant="caption" color={colors.danger}>
                {error}
              </Text>
            ) : null}

            <Button title="Create account" loading={loading} onPress={() => void onSubmit()} />

            <Text variant="caption" color={colors.textMuted} style={styles.legal}>
              Your health information stays private. You choose what your hospital can see.
            </Text>

            <View style={styles.signupRow}>
              <Text variant="body" color={colors.textMuted}>
                Already registered?
              </Text>
              <Link href="/(auth)/login">
                <Text variant="label" color={colors.purple}>
                  Log in
                </Text>
              </Link>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  flex: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
  },
  hero: {
    width: '100%',
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  // Keep crown/heads in frame — pin crop to the top of the photo.
  heroImage: {
    width: '100%',
    height: '118%',
    top: 0,
    left: 0,
    resizeMode: 'cover',
  },

  heroTop: {
    paddingHorizontal: spacing.base,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: radii.full,
    backgroundColor: 'rgba(43,26,42,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.85 },
  heroBrand: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    gap: 2,
  },
  logo: {
    width: 32,
    height: 32,
    marginBottom: spacing.sm,
  },
  brandName: {
    color: colors.white,
    fontSize: 30,
    fontWeight: '700',
    lineHeight: 36,
  },
  brandSub: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 14,
    fontWeight: '500',
  },
  sheet: {
    flexGrow: 1,
    marginTop: -spacing.md,
    backgroundColor: colors.cream,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    paddingHorizontal: spacing.base,
    paddingTop: spacing.lg,
    gap: spacing.base,
  },
  showPass: {
    position: 'absolute',
    right: spacing.base,
    bottom: 16,
  },
  legal: {
    textAlign: 'center',
    lineHeight: 18,
  },
  signupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
