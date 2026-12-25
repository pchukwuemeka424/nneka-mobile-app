import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';

import { Text } from '@/components/ui/Text';
import { splash } from '@/constants/theme';

const mark = require('../../../assets/images/splash-mark.png');

/** Must match `imageWidth` × mark fill (0.72) of the native splash in app.json for a seamless handoff. */
const MARK_SIZE = 144;
const MIN_VISIBLE_MS = 1400;

type Props = {
  /** True once the app has finished bootstrapping and can be revealed. */
  ready: boolean;
  onFinish: () => void;
};

export function BrandSplash({ ready, onFinish }: Props) {
  const [introDone, setIntroDone] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  const lift = useRef(new Animated.Value(0)).current;
  const copy = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const dots = useRef(new Animated.Value(0)).current;
  const exit = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
  }, []);

  useEffect(() => {
    const intro = Animated.sequence([
      Animated.delay(150),
      Animated.parallel([
        Animated.timing(lift, {
          toValue: 1,
          duration: 700,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(copy, {
          toValue: 1,
          duration: 700,
          delay: 200,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]);
    intro.start();

    const pulseLoop = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: 2400,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    );
    const dotsLoop = Animated.loop(
      Animated.timing(dots, {
        toValue: 1,
        duration: 1200,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    if (!reduceMotion) {
      pulseLoop.start();
      dotsLoop.start();
    }

    const timer = setTimeout(() => setIntroDone(true), MIN_VISIBLE_MS);
    return () => {
      clearTimeout(timer);
      intro.stop();
      pulseLoop.stop();
      dotsLoop.stop();
    };
  }, [copy, dots, lift, pulse, reduceMotion]);

  useEffect(() => {
    if (!ready || !introDone) return;
    Animated.timing(exit, {
      toValue: 0,
      duration: 380,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start(({ finished }) => finished && onFinish());
  }, [exit, introDone, onFinish, ready]);

  const markTranslate = lift.interpolate({ inputRange: [0, 1], outputRange: [0, -44] });
  const copyTranslate = copy.interpolate({ inputRange: [0, 1], outputRange: [16, 0] });
  const exitScale = exit.interpolate({ inputRange: [0, 1], outputRange: [1.04, 1] });

  const ring = (offset: number) => {
    const t = Animated.modulo(Animated.add(pulse, offset), 1);
    return {
      opacity: t.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.22, 0] }),
      transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.9] }) }],
    };
  };

  const dot = (i: number) => {
    const t = Animated.modulo(Animated.add(dots, 1 - i * 0.2), 1);
    return {
      opacity: t.interpolate({ inputRange: [0, 0.3, 0.6, 1], outputRange: [0.35, 1, 0.35, 0.35] }),
    };
  };

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.root, { opacity: exit }]}
      onLayout={() => void SplashScreen.hideAsync().catch(() => undefined)}
      accessible
      accessibilityLabel="Nneka, mother and child care. Loading."
      accessibilityRole="progressbar"
    >
      <StatusBar style="light" />
      <LinearGradient
        colors={[splash.top, splash.base, splash.bottom]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.glow, styles.glowTop]} />
      <View style={[styles.glow, styles.glowBottom]} />

      <Animated.View style={[styles.center, { transform: [{ scale: exitScale }] }]}>
        <Animated.View style={{ transform: [{ translateY: markTranslate }] }}>
          {!reduceMotion && (
            <>
              <Animated.View style={[styles.ring, ring(0)]} />
              <Animated.View style={[styles.ring, ring(0.5)]} />
            </>
          )}
          <Image source={mark} style={styles.mark} resizeMode="contain" />
        </Animated.View>

        <Animated.View
          style={[styles.copy, { opacity: copy, transform: [{ translateY: copyTranslate }] }]}
        >
          <Text style={styles.wordmark}>Nneka</Text>
          <View style={styles.divider} />
          <Text style={styles.tagline}>Mother & Child Care</Text>
        </Animated.View>
      </Animated.View>

      <Animated.View style={[styles.footer, { opacity: copy }]}>
        <View style={styles.dots}>
          {[0, 1, 2].map((i) => (
            <Animated.View key={i} style={[styles.dot, reduceMotion ? null : dot(i)]} />
          ))}
        </View>
        <Text style={styles.footerText}>Care for you and your baby, every step of the way</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: splash.base,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
    elevation: 1000,
    overflow: 'hidden',
  },
  glow: {
    position: 'absolute',
    width: 420,
    height: 420,
    borderRadius: 210,
    backgroundColor: splash.glow,
  },
  glowTop: { top: -200, right: -160 },
  glowBottom: { bottom: -220, left: -180 },
  center: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    width: MARK_SIZE,
    height: MARK_SIZE,
    borderRadius: MARK_SIZE / 2,
    borderWidth: 1.5,
    borderColor: splash.ink,
  },
  mark: { width: MARK_SIZE, height: MARK_SIZE },
  copy: {
    position: 'absolute',
    top: '50%',
    marginTop: MARK_SIZE / 2 - 8,
    alignItems: 'center',
  },
  wordmark: {
    color: splash.ink,
    fontSize: 40,
    lineHeight: 46,
    fontWeight: '800',
    letterSpacing: 1,
  },
  divider: {
    width: 32,
    height: 2,
    borderRadius: 1,
    backgroundColor: splash.accent,
    marginVertical: 10,
  },
  tagline: {
    color: splash.accent,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    letterSpacing: 3,
    textTransform: 'uppercase',
  },
  footer: {
    position: 'absolute',
    bottom: 56,
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 32,
  },
  dots: { flexDirection: 'row', gap: 8 },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: splash.ink,
    opacity: 0.6,
  },
  footerText: {
    color: splash.muted,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
});
