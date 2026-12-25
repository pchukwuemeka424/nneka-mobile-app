import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { Text } from '@/components/ui';
import { AnimatedNneka, type NnekaExpression } from '@/components/voice/AnimatedNneka';
import { cycle as C } from '@/constants/cycleDesign';
import { spacing } from '@/constants/theme';
import { NNEKA_LANGUAGES, type NnekaLanguage } from '@/features/cycle/api';
import { levelToUnit } from '@/features/voice/vad';
import type { NnekaVoiceStatus } from '@/features/voice/useNnekaVoice';

const WAVE_BARS: { height: number; color: string }[] = [
  { height: 6, color: '#F3B6C8' },
  { height: 11, color: '#E895B0' },
  { height: 7, color: '#DC7599' },
  { height: 17, color: '#CC5682' },
  { height: 12, color: '#B83D6D' },
  { height: 24, color: '#A3285B' },
  { height: 15, color: '#8E1A45' },
  { height: 30, color: '#7A1642' },
  { height: 20, color: '#6E1448' },
  { height: 34, color: '#5E174E' },
  { height: 24, color: '#7A2563' },
  { height: 28, color: '#8E3574' },
  { height: 16, color: '#A24B87' },
  { height: 22, color: '#B5639B' },
  { height: 12, color: '#C77EB0' },
  { height: 17, color: '#D699C3' },
  { height: 9, color: '#E3B4D5' },
  { height: 12, color: '#ECCCE3' },
  { height: 6, color: '#F3DFEE' },
];

function VoiceWaveform({ active, level }: { active: boolean; level?: number }) {
  const pulse = useRef(new Animated.Value(0)).current;
  const levelAnim = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    if (!active) {
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 550, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 550, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active, pulse]);

  useEffect(() => {
    const unit = active ? Math.max(0.38, levelToUnit(level)) : 0.28;
    Animated.timing(levelAnim, { toValue: unit, duration: 120, useNativeDriver: true }).start();
  }, [active, level, levelAnim]);

  const evenScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.65, 1.25] });
  const oddScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1.25, 0.65] });

  return (
    <View style={styles.waveRow} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {WAVE_BARS.map((bar, idx) => {
        const scaleY = active ? Animated.multiply(levelAnim, idx % 2 === 0 ? evenScale : oddScale) : 0.65;
        return (
          <Animated.View
            key={idx}
            style={[
              styles.waveBar,
              {
                height: bar.height,
                backgroundColor: bar.color,
                transform: [{ scaleY }],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

function GlowingMicButton({
  status,
  level,
  onPress,
}: {
  status: NnekaVoiceStatus;
  level?: number;
  onPress: () => void;
}) {
  const pulse = useRef(new Animated.Value(0)).current;
  const live = useRef(new Animated.Value(0)).current;
  const isActive = status === 'listening' || status === 'speaking';
  const isListening = status === 'listening';

  useEffect(() => {
    if (!isActive) {
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: 1500,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [isActive, pulse]);

  useEffect(() => {
    Animated.timing(live, {
      toValue: isActive ? levelToUnit(level) : 0,
      duration: 110,
      useNativeDriver: true,
    }).start();
  }, [isActive, level, live]);

  const pulseScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.55] });
  const pulseOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.32, 0] });
  const liveScale = live.interpolate({ inputRange: [0, 1], outputRange: [1, 1.16] });

  const actionLabel =
    status === 'listening'
      ? 'End'
      : status === 'speaking'
        ? 'Stop'
        : status === 'thinking'
          ? 'Wait'
          : 'Talk';

  const a11yLabel =
    status === 'speaking'
      ? 'Stop Nneka speaking'
      : status === 'listening'
        ? 'Listening. Tap to finish and ask Nneka'
        : status === 'thinking'
          ? 'Nneka is finding your answer'
          : 'Tap to talk to Nneka';

  const iosIcon =
    status === 'listening' || status === 'speaking'
      ? 'stop.fill'
      : status === 'thinking'
        ? 'ellipsis'
        : 'mic.fill';

  const androidIcon =
    status === 'listening' || status === 'speaking'
      ? 'stop'
      : status === 'thinking'
        ? 'more_horiz'
        : 'mic';

  return (
    <View style={styles.micWrap}>
      <View pointerEvents="none" style={[styles.micHaloOuter, isListening && styles.micHaloOuterListening]} />
      <View pointerEvents="none" style={[styles.micHaloMid, isListening && styles.micHaloMidListening]} />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.micHaloInner,
          isListening && styles.micHaloInnerListening,
          { transform: [{ scale: liveScale }] },
        ]}
      />
      {isActive ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.micPulseRing,
            isListening && styles.micPulseRingListening,
            { opacity: pulseOpacity, transform: [{ scale: pulseScale }] },
          ]}
        />
      ) : null}
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={a11yLabel}
        accessibilityState={{ busy: status === 'thinking' }}
        style={({ pressed }) => [
          styles.micButton,
          isListening && styles.micButtonListening,
          status === 'speaking' && styles.micButtonSpeaking,
          pressed && { transform: [{ scale: 0.94 }] },
        ]}
      >
        <SymbolView
          name={{ ios: iosIcon, android: androidIcon as never, web: androidIcon as never }}
          tintColor={C.white}
          size={28}
        />
        <Text style={styles.micActionLabel}>{actionLabel}</Text>
      </Pressable>
    </View>
  );
}

export function VoiceAskPanel({
  status,
  metering,
  spokenText,
  autoSpeak,
  language,
  permissionDenied,
  notice,
  onToggleTalk,
  onToggleAutoSpeak,
  onSelectLanguage,
  onDismissNotice,
}: {
  status: NnekaVoiceStatus;
  metering: number | undefined;
  spokenText?: string;
  autoSpeak: boolean;
  language: NnekaLanguage;
  permissionDenied: boolean;
  notice: string | null;
  onToggleTalk: () => void;
  onToggleAutoSpeak: (next: boolean) => void;
  onSelectLanguage: (next: NnekaLanguage) => void;
  onDismissNotice: () => void;
}) {
  const [tapExpr, setTapExpr] = useState<NnekaExpression | null>(null);
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
    };
  }, []);

  const expression: NnekaExpression =
    status === 'speaking'
      ? 'speaking'
      : status === 'listening'
        ? 'listening'
        : status === 'thinking'
          ? 'thinking'
          : notice || permissionDenied
            ? 'sad'
            : tapExpr ?? 'happy';

  const handleAvatarTap = () => {
    if (status === 'speaking' || status === 'thinking') {
      onToggleTalk();
      return;
    }
    const gestures: NnekaExpression[] = ['laughing', 'waving', 'thinking', 'caring', 'winking', 'sad', 'happy'];
    const idx = tapExpr ? gestures.indexOf(tapExpr) : -1;
    setTapExpr(gestures[(idx + 1) % gestures.length]);
    if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
    tapTimerRef.current = setTimeout(() => setTapExpr(null), 2400);
  };

  const headline =
    status === 'speaking'
      ? 'Nneka is speaking… tap Stop to interrupt'
      : status === 'thinking'
        ? 'Nneka is thinking…'
        : status === 'listening'
          ? 'Listening… pause or tap End when done'
          : 'Tap Talk to speak with Nneka';

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.badge}>
          <SymbolView
            name={{ ios: 'waveform', android: 'graphic_eq' as never, web: 'graphic_eq' as never }}
            tintColor={C.plum}
            size={14}
          />
          <Text style={styles.badgeText}>Ask Nneka</Text>
        </View>

        <Pressable
          onPress={() => onToggleAutoSpeak(!autoSpeak)}
          accessibilityRole="switch"
          accessibilityState={{ checked: autoSpeak }}
          accessibilityLabel="Speak answers aloud"
          style={({ pressed }) => [styles.speakToggle, autoSpeak && styles.speakToggleOn, pressed && { opacity: 0.8 }]}
        >
          <SymbolView
            name={{
              ios: autoSpeak ? 'speaker.wave.2.fill' : 'speaker.slash.fill',
              android: (autoSpeak ? 'volume_up' : 'volume_off') as never,
              web: (autoSpeak ? 'volume_up' : 'volume_off') as never,
            }}
            tintColor={autoSpeak ? C.white : C.plum}
            size={14}
          />
          <Text style={[styles.speakToggleText, autoSpeak && styles.speakToggleTextOn]}>
            {autoSpeak ? 'Voice on' : 'Voice off'}
          </Text>
        </Pressable>
      </View>

      <View style={styles.langRow} accessibilityRole="radiogroup" accessibilityLabel="Choose Nneka's language">
        {NNEKA_LANGUAGES.map((item) => {
          const active = item.code === language;
          return (
            <Pressable
              key={item.code}
              onPress={() => onSelectLanguage(item.code)}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`Speak in ${item.label}`}
              style={({ pressed }) => [styles.langPill, active && styles.langPillActive, pressed && { opacity: 0.8 }]}
            >
              <Text style={[styles.langPillText, active && styles.langPillTextActive]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <Pressable
        onPress={handleAvatarTap}
        accessibilityRole="button"
        accessibilityLabel={status === 'speaking' ? 'Tap Nneka to interrupt' : 'Tap Nneka to see a gesture'}
        style={({ pressed }) => [styles.avatarWrap, pressed && { transform: [{ scale: 0.97 }] }]}
      >
        <AnimatedNneka expression={expression} level={metering} size={190} />
      </Pressable>

      <View style={styles.waveContainer}>
        <VoiceWaveform active={status === 'listening' || status === 'speaking'} level={metering} />
      </View>

      <Text style={styles.headline}>{headline}</Text>

      <GlowingMicButton status={status} level={metering} onPress={onToggleTalk} />

      {permissionDenied ? (
        <View style={styles.noticeBox}>
          <Text style={styles.noticeText}>
            Nneka needs microphone permission to hear you. Enable it in Settings, or type your question below.
          </Text>
        </View>
      ) : null}

      {notice ? (
        <Pressable onPress={onDismissNotice} style={styles.noticeBox} accessibilityRole="button">
          <Text style={styles.noticeText}>{notice}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: C.white,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.border,
    padding: spacing.md,
    alignItems: 'center',
    gap: 8,
    shadowColor: '#5E174E',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  topRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.blush,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: C.plum,
  },
  speakToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.white,
  },
  speakToggleOn: {
    backgroundColor: C.plum,
    borderColor: C.plum,
  },
  speakToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: C.plum,
  },
  speakToggleTextOn: {
    color: C.white,
  },
  langRow: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    marginTop: 2,
  },
  langPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.white,
  },
  langPillActive: {
    backgroundColor: C.burgundy,
    borderColor: C.burgundy,
  },
  langPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: C.ink,
  },
  langPillTextActive: {
    color: C.white,
    fontWeight: '700',
  },
  avatarWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  waveContainer: {
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  waveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3.5,
  },
  waveBar: {
    width: 3.5,
    borderRadius: 2,
  },
  headline: {
    fontSize: 16,
    fontWeight: '700',
    color: C.ink,
    textAlign: 'center',
  },
  micWrap: {
    width: 144,
    height: 144,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micHaloOuter: {
    position: 'absolute',
    width: 138,
    height: 138,
    borderRadius: 69,
    backgroundColor: 'rgba(142, 26, 69, 0.07)',
  },
  micHaloOuterListening: {
    backgroundColor: 'rgba(216, 68, 60, 0.09)',
  },
  micHaloMid: {
    position: 'absolute',
    width: 118,
    height: 118,
    borderRadius: 59,
    backgroundColor: 'rgba(142, 26, 69, 0.13)',
  },
  micHaloMidListening: {
    backgroundColor: 'rgba(216, 68, 60, 0.16)',
  },
  micHaloInner: {
    position: 'absolute',
    width: 98,
    height: 98,
    borderRadius: 49,
    backgroundColor: 'rgba(142, 26, 69, 0.2)',
  },
  micHaloInnerListening: {
    backgroundColor: 'rgba(216, 68, 60, 0.24)',
  },
  micPulseRing: {
    position: 'absolute',
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: C.burgundy,
  },
  micPulseRingListening: {
    backgroundColor: '#D8443C',
  },
  micButton: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: C.burgundy,
    borderWidth: 2,
    borderColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    shadowColor: '#5E0B2E',
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  micButtonListening: {
    backgroundColor: '#D8443C',
  },
  micButtonSpeaking: {
    backgroundColor: C.plum,
  },
  micActionLabel: {
    color: C.white,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  noticeBox: {
    width: '100%',
    backgroundColor: C.blush,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  noticeText: {
    fontSize: 13,
    lineHeight: 18,
    color: C.burgundy,
    textAlign: 'center',
  },
});
