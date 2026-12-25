import { useState } from 'react';
import {
  Dimensions,
  Image,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Text, TextInput } from '@/components/ui';
import { colors, radii, spacing } from '@/constants/theme';
import { signIn } from '@/features/auth/api';
import { useAuthStore } from '@/stores/authStore';

const loginHero = require('../../../assets/images/auth/login-hero.jpg');
const HERO_H = Math.min(Dimensions.get('window').height * 0.46, 400);

export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const refreshProfile = useAuthStore((s) => s.refreshProfile);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async () => {
    setLoading(true);
    setError(null);
    try {
      await signIn(phone, password);
      await refreshProfile();
      router.replace('/(tabs)');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not log in.');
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
        <ImageBackground
          source={loginHero}
          style={[styles.hero, { height: HERO_H }]}
          resizeMode="cover"
          imageStyle={styles.heroImage}
        >
          <LinearGradient
            colors={['rgba(80,27,71,0.08)', 'rgba(80,27,71,0.45)', colors.cream]}
            locations={[0, 0.58, 1]}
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
            <Text style={styles.brandSub}>Mother & Child Care</Text>
          </View>
        </ImageBackground>

        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
          <Text variant="title">Welcome back</Text>
          <Text variant="body" color={colors.textMuted}>
            Log in with your phone number and password.
          </Text>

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
              autoComplete="password"
              textContentType="password"
              value={password}
              onChangeText={setPassword}
              placeholder="Password"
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

          {error ? (
            <Text variant="caption" color={colors.danger}>
              {error}
            </Text>
          ) : null}

          <Button title="Log in" loading={loading} onPress={() => void onSubmit()} />

          <Link href="/(auth)/forgot-password" style={styles.forgot}>
            <Text variant="label" color={colors.purple}>
              Forgot password?
            </Text>
          </Link>

          <View style={styles.links}>
            <View style={styles.signupRow}>
              <Text variant="body" color={colors.textMuted}>
                New to Nneka?
              </Text>
              <Link href="/(auth)/register">
                <Text variant="label" color={colors.purple}>
                  Create account
                </Text>
              </Link>
            </View>
          </View>
        </View>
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
  forgot: { alignSelf: 'center', paddingVertical: 10 },
  hero: {
    width: '100%',
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  heroImage: {
    width: '100%',
    height: '130%',
    top: 0,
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
    paddingBottom: spacing.xl,
    gap: 2,
  },
  logo: {
    width: 36,
    height: 36,
    marginBottom: spacing.sm,
  },
  brandName: {
    color: colors.white,
    fontSize: 34,
    fontWeight: '700',
    lineHeight: 40,
  },
  brandSub: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 14,
    fontWeight: '500',
  },
  sheet: {
    flexGrow: 1,
    marginTop: -spacing.lg,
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
  links: {
    gap: spacing.md,
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  signupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
