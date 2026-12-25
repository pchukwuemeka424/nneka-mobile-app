/**
 * Ask Nneka: safety-first, conversational answers. The server screens for warning signs,
 * then an AI model answers from the curated knowledge base and the mother's own app records.
 * Questions are not stored. Cycle data is used only when the user has given consent.
 */

import { type ComponentRef, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput as RNTextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { SymbolView } from 'expo-symbols';
import Svg, { Path } from 'react-native-svg';

import { Body, Bullets, Chip, ErrorText, Panel, cycleStyles } from '@/components/cycle/CycleUI';
import { SafetyBanner } from '@/components/cycle/SafetyBanner';
import { AnimatedNneka, type NnekaExpression } from '@/components/voice/AnimatedNneka';
import { Text } from '@/components/ui';
import { cycle as C } from '@/constants/cycleDesign';
import { spacing } from '@/constants/theme';
import { askNneka, NNEKA_LANGUAGES, type AskNnekaResponse, type NnekaLanguage } from '@/features/cycle/api';
import { formatAnswerForSpeech, useNnekaVoice } from '@/features/voice/useNnekaVoice';

const logoMark = require('../../../assets/images/home/logo-clear.png');

const HERO_MAX = 360;
const COMPACT_SCALE = 0.5;
/** How far the mic button rides up over the bottom of the portrait. */
const MIC_OVERLAP = 76;

const BRAND_MAROON = '#5E0F35';
const BRAND_MAROON_BTN = '#6B0F3B';
const PAGE_BG = '#FDF8F6';
const WAVE_BG = '#F7ECEE';

type Exchange = { id: number; question: string; response: AskNnekaResponse; at: number };

function BottomWave() {
  return (
    <View pointerEvents="none" style={styles.waveWrap}>
      <Svg width="100%" height="100%" viewBox="0 0 390 210" preserveAspectRatio="none">
        <Path
          d="M0,18 C95,12 185,54 275,64 C328,70 364,62 390,54 L390,210 L0,210 Z"
          fill={WAVE_BG}
        />
      </Svg>
    </View>
  );
}

function DoubleTick() {
  return (
    <Svg width={15} height={9} viewBox="0 0 15 9">
      <Path d="M0.8 4.8 L3.4 7.4 L8.6 1.2" stroke="#FFFFFF" strokeWidth={1.3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M6.2 6.6 L7 7.4 L12.2 1.2" stroke="#FFFFFF" strokeWidth={1.3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function formatTime(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function CenterMicButton({
  status,
  onPress,
}: {
  status: 'idle' | 'listening' | 'thinking' | 'speaking';
  onPress: () => void;
}) {
  const pulse = useRef(new Animated.Value(0)).current;
  const isListening = status === 'listening';
  const isSpeaking = status === 'speaking';
  const isThinking = status === 'thinking';
  const isActive = isListening || isSpeaking;

  useEffect(() => {
    if (!isActive) {
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: 1400,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [isActive, pulse]);

  const pulseScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.48] });
  const pulseOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.3, 0] });

  const label = isListening
    ? 'Listening… tap to stop'
    : isSpeaking
      ? 'Speaking… tap to stop'
      : isThinking
        ? 'Nneka is thinking…'
        : 'Tap to speak';

  return (
    <View style={styles.centerMicSection}>
      <View style={styles.centerMicWrap}>
        <View
          pointerEvents="none"
          style={[styles.centerMicHaloOuter, isListening && styles.centerMicHaloOuterListening]}
        />
        <View
          pointerEvents="none"
          style={[styles.centerMicHaloInner, isListening && styles.centerMicHaloInnerListening]}
        />
        {isActive ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.centerMicPulse,
              isListening && styles.centerMicPulseListening,
              { opacity: pulseOpacity, transform: [{ scale: pulseScale }] },
            ]}
          />
        ) : null}
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ busy: isThinking }}
          style={({ pressed }) => [
            styles.centerMicBtn,
            isListening && styles.centerMicBtnListening,
            pressed && { opacity: 0.9, transform: [{ scale: 0.95 }] },
          ]}
        >
          <SymbolView
            name={{
              ios: isListening || isSpeaking ? 'stop.fill' : isThinking ? 'ellipsis' : 'mic.fill',
              android: (isListening || isSpeaking ? 'stop' : isThinking ? 'more_horiz' : 'mic') as never,
              web: (isListening || isSpeaking ? 'stop' : isThinking ? 'more_horiz' : 'mic') as never,
            }}
            tintColor="#FFFFFF"
            size={32}
          />
        </Pressable>
      </View>
      <View style={styles.centerMicPill}>
        <SymbolView
          name={{ ios: 'waveform', android: 'graphic_eq' as never, web: 'graphic_eq' as never }}
          tintColor={BRAND_MAROON}
          size={17}
        />
        <Text style={styles.centerMicLabel}>{label}</Text>
      </View>
    </View>
  );
}

export default function AskNnekaScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const inputRef = useRef<ComponentRef<typeof RNTextInput>>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState<Exchange[]>([]);
  const [language, setLanguage] = useState<NnekaLanguage>('en');
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<number | null>(null);
  const [tapExpr, setTapExpr] = useState<NnekaExpression | null>(null);
  const [inputFocused, setInputFocused] = useState(false);
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextId = useRef(1);

  useEffect(() => {
    return () => {
      if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
    };
  }, []);

  const toHistoryTurns = (items: Exchange[]) =>
    items.flatMap((ex) => [
      { role: 'user' as const, text: ex.question },
      ...(ex.response.answer?.body ? [{ role: 'assistant' as const, text: ex.response.answer.body }] : []),
    ]);

  const voice = useNnekaVoice({
    getHistory: () => toHistoryTurns(history),
    getLanguage: () => language,
    onAnswer: (transcript, response) => {
      const id = nextId.current++;
      setHistory((h) => [...h, { id, question: transcript, response, at: Date.now() }]);
      setSpeakingId(id);
    },
    onNotice: (msg) => setVoiceNotice(msg),
  });

  const ask = useMutation({
    mutationFn: (q: string) => askNneka(q, toHistoryTurns(history), language),
    onSuccess: (response, q) => {
      const id = nextId.current++;
      setHistory((h) => [...h, { id, question: q, response, at: Date.now() }]);
      setQuestion('');
      if (voice.autoSpeak) {
        setSpeakingId(id);
        void voice.speakText(formatAnswerForSpeech(response));
      }
    },
  });

  const submit = (q = question) => {
    const trimmed = q.trim();
    if (trimmed.length < 2 || ask.isPending) return;
    voice.interrupt();
    ask.mutate(trimmed);
  };

  const handleToggleSpeak = (ex: Exchange) => {
    if (voice.status === 'speaking' && speakingId === ex.id) {
      voice.interrupt();
      setSpeakingId(null);
      return;
    }
    setSpeakingId(ex.id);
    void voice.speakText(formatAnswerForSpeech(ex.response));
  };

  const activeStatus = ask.isPending ? 'thinking' : voice.status;

  const expression: NnekaExpression =
    activeStatus === 'speaking'
      ? 'speaking'
      : activeStatus === 'listening'
        ? 'listening'
        : activeStatus === 'thinking'
          ? 'thinking'
          : voiceNotice || voice.permissionDenied
            ? 'sad'
            : tapExpr ?? 'happy';

  const handleAvatarTap = () => {
    if (activeStatus === 'speaking' || activeStatus === 'thinking') {
      void voice.toggleTalk();
      return;
    }
    const gestures: NnekaExpression[] = ['laughing', 'waving', 'thinking', 'caring', 'winking', 'happy'];
    const idx = tapExpr ? gestures.indexOf(tapExpr) : -1;
    setTapExpr(gestures[(idx + 1) % gestures.length]);
    if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
    tapTimerRef.current = setTimeout(() => setTapExpr(null), 2400);
  };

  const currentLangLabel = NNEKA_LANGUAGES.find((l) => l.code === language)?.label ?? 'English';
  const isListening = activeStatus === 'listening';
  const isSpeaking = activeStatus === 'speaking';
  const isThinking = activeStatus === 'thinking';
  const canSend = question.trim().length >= 2 && !ask.isPending;

  // While Nneka listens, thinks or speaks, nothing on this screen may navigate away.
  const busy = activeStatus !== 'idle';
  const hasConversation = history.length > 0 || ask.isPending || isListening;
  // The portrait shrinks while typing so the keyboard leaves room for the conversation.
  const compact = inputFocused;
  const errorMessage = ask.error ? 'Ask Nneka could not answer right now. Check your connection and try again.' : null;

  const { width: screenWidth } = useWindowDimensions();
  const heroSize = Math.min(screenWidth - 64, HERO_MAX);

  const compactAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(compactAnim, {
      toValue: compact ? 1 : 0,
      duration: 280,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: false,
    }).start();
  }, [compact, compactAnim]);
  const avatarScale = compactAnim.interpolate({ inputRange: [0, 1], outputRange: [1, COMPACT_SCALE] });
  const avatarSlotHeight = compactAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [heroSize, heroSize * COMPACT_SCALE],
  });

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <BottomWave />

      {/* Top Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.65 }]}
          >
            <SymbolView
              name={{ ios: 'chevron.left', android: 'chevron_left' as never, web: 'chevron_left' as never }}
              tintColor={BRAND_MAROON}
              size={20}
            />
          </Pressable>

          <Image source={logoMark} style={styles.logo} accessibilityIgnoresInvertColors />

          <View>
            <Text style={styles.brandName}>Nneka</Text>
            <Text style={styles.brandSub}>Mother & Child Care</Text>
          </View>
        </View>

        <Pressable
          onPress={() => router.push('/cycle/settings')}
          disabled={busy}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Cycle and Ask Nneka settings"
          accessibilityState={{ disabled: busy }}
          style={({ pressed }) => [
            styles.settingsBtn,
            busy && styles.locked,
            pressed && { opacity: 0.8, transform: [{ scale: 0.96 }] },
          ]}
        >
          <SymbolView
            name={{ ios: 'gearshape', android: 'settings' as never, web: 'settings' as never }}
            tintColor={BRAND_MAROON}
            size={20}
          />
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        <View style={styles.stage}>
          <Animated.View style={[styles.avatarSlot, { height: avatarSlotHeight }]}>
            <Animated.View style={{ transform: [{ scale: avatarScale }] }}>
              <Pressable
                onPress={handleAvatarTap}
                accessibilityRole="button"
                accessibilityLabel={isSpeaking ? 'Tap Nneka to stop speaking' : 'Tap Nneka'}
              >
                <AnimatedNneka
                  variant="hero"
                  backgroundColor={PAGE_BG}
                  expression={expression}
                  level={voice.metering}
                  size={heroSize}
                  showAura={false}
                />
              </Pressable>
            </Animated.View>
          </Animated.View>
          <View style={styles.micDock}>
            <CenterMicButton status={activeStatus} onPress={() => void voice.toggleTalk()} />
          </View>
        </View>

        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={styles.transcript}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          {!hasConversation ? (
            <View style={styles.hero}>
              <Text style={styles.heroTitle}>Ask Nneka</Text>
              <Text style={styles.heroSubtitle}>
                {'Your AI companion for pregnancy, cycle,\nbaby care and women\u2019s health.'}
              </Text>
              <Pressable
                onPress={() => setLangModalOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={`Language: ${currentLangLabel}. Tap to change language`}
                style={({ pressed }) => [styles.langButton, pressed && { opacity: 0.8 }]}
              >
                <SymbolView
                  name={{ ios: 'globe', android: 'language' as never, web: 'language' as never }}
                  tintColor={BRAND_MAROON}
                  size={18}
                />
                <Text style={styles.langButtonText}>{currentLangLabel}</Text>
                <SymbolView
                  name={{ ios: 'chevron.down', android: 'keyboard_arrow_down' as never, web: 'keyboard_arrow_down' as never }}
                  tintColor={BRAND_MAROON}
                  size={13}
                />
              </Pressable>
            </View>
          ) : null}

          {history.map((ex) => (
            <View key={ex.id} style={styles.exchange}>
              <QuestionBubble text={ex.question} at={ex.at} />
              <AnswerCard
                response={ex.response}
                onAsk={submit}
                isSpeaking={voice.status === 'speaking' && speakingId === ex.id}
                onToggleSpeak={() => handleToggleSpeak(ex)}
                linksLocked={busy}
              />
            </View>
          ))}

          {ask.isPending && ask.variables ? <QuestionBubble text={ask.variables} /> : null}
          {isListening ? <QuestionBubble text="Listening…" pending /> : null}
          {isThinking ? (
            <View style={styles.thinkingBubble}>
              <Text style={styles.thinkingText}>Nneka is thinking…</Text>
            </View>
          ) : null}

          {voice.permissionDenied ? (
            <View style={styles.noticeBox}>
              <Text style={styles.noticeText}>
                Nneka needs microphone permission to hear you. Enable it in Settings, or type your question below.
              </Text>
            </View>
          ) : null}
          {voiceNotice ? (
            <Pressable onPress={() => setVoiceNotice(null)} style={styles.noticeBox} accessibilityRole="button">
              <Text style={styles.noticeText}>{voiceNotice}</Text>
            </Pressable>
          ) : null}
          <ErrorText message={errorMessage} />
        </ScrollView>

        {/* Floating Bottom Input Bar */}
        <View style={[styles.composerOuter, { marginBottom: Math.max(insets.bottom - 18, 10) }]}>
          <View style={styles.inputPill}>
            <Pressable
              onPress={() => inputRef.current?.focus()}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Type a question"
              style={styles.keyboardIconBtn}
            >
              <SymbolView
                name={{ ios: 'keyboard', android: 'keyboard' as never, web: 'keyboard' as never }}
                tintColor={BRAND_MAROON}
                size={18}
              />
            </Pressable>

            <RNTextInput
              ref={inputRef}
              value={question}
              onChangeText={setQuestion}
              placeholder="Ask a question..."
              placeholderTextColor="#7E6B74"
              maxLength={500}
              returnKeyType="send"
              onSubmitEditing={() => submit()}
              onFocus={() => setInputFocused(true)}
              onBlur={() => setInputFocused(false)}
              style={styles.textInput}
            />

            <View style={styles.inputDivider} />

            <Pressable
              onPress={() => void voice.toggleTalk()}
              accessibilityRole="button"
              accessibilityLabel={
                isListening
                  ? 'Stop listening and ask Nneka'
                  : isSpeaking
                    ? 'Stop Nneka speaking'
                    : 'Tap to speak with Nneka'
              }
              style={({ pressed }) => [
                styles.micBtn,
                isListening && styles.micBtnListening,
                pressed && { opacity: 0.85, transform: [{ scale: 0.94 }] },
              ]}
            >
              <SymbolView
                name={{
                  ios: isListening || isSpeaking ? 'stop.fill' : 'mic',
                  android: (isListening || isSpeaking ? 'stop' : 'mic') as never,
                  web: (isListening || isSpeaking ? 'stop' : 'mic') as never,
                }}
                tintColor="#FFFFFF"
                size={17}
              />
            </Pressable>
          </View>

          <Pressable
            onPress={() => submit()}
            disabled={!canSend}
            accessibilityRole="button"
            accessibilityLabel="Send question"
            style={({ pressed }) => [
              styles.sendBtn,
              !canSend && styles.sendBtnIdle,
              pressed && canSend && { opacity: 0.88, transform: [{ scale: 0.96 }] },
            ]}
          >
            <SymbolView
              name={{ ios: 'paperplane', android: 'send' as never, web: 'send' as never }}
              tintColor="#FFFFFF"
              size={19}
            />
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      {/* Language Picker Modal */}
      <Modal
        visible={langModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLangModalOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setLangModalOpen(false)}>
          <Pressable style={styles.modalSheet} onPress={() => undefined}>
            <Text style={styles.modalTitle}>Choose Language</Text>
            {NNEKA_LANGUAGES.map((item) => {
              const active = item.code === language;
              return (
                <Pressable
                  key={item.code}
                  onPress={() => {
                    setLanguage(item.code);
                    setLangModalOpen(false);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  style={({ pressed }) => [
                    styles.modalOption,
                    active && styles.modalOptionActive,
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <Text style={[styles.modalOptionText, active && styles.modalOptionTextActive]}>
                    {item.label}
                  </Text>
                  {active ? (
                    <SymbolView
                      name={{ ios: 'checkmark', android: 'check' as never, web: 'check' as never }}
                      tintColor={BRAND_MAROON}
                      size={15}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function QuestionBubble({ text, at, pending = false }: { text: string; at?: number; pending?: boolean }) {
  return (
    <View style={[styles.question, pending && styles.questionPending]}>
      <Text style={styles.questionText}>{text}</Text>
      {at ? (
        <View style={styles.questionMeta}>
          <Text style={styles.questionTime}>{formatTime(at)}</Text>
          <DoubleTick />
        </View>
      ) : null}
    </View>
  );
}

function AnswerCard({
  response,
  onAsk,
  isSpeaking,
  onToggleSpeak,
  linksLocked,
}: {
  response: AskNnekaResponse;
  onAsk: (q: string) => void;
  isSpeaking: boolean;
  onToggleSpeak: () => void;
  linksLocked: boolean;
}) {
  const router = useRouter();
  const { safety, answer, alsoRelevant, related, suggestions, contextUsed } = response;
  return (
    <View style={{ gap: spacing.sm }}>
      {safety ? <SafetyBanner result={safety} /> : null}
      {answer ? (
        <View style={styles.answerCard}>
          <View style={styles.answerHeader}>
            <View style={styles.answerNameRow}>
              <Text style={styles.answerName}>Nneka</Text>
              <SymbolView
                name={{ ios: 'sparkle', android: 'auto_awesome' as never, web: 'auto_awesome' as never }}
                tintColor="#E39A3B"
                size={15}
                style={styles.answerSparkle}
              />
            </View>
            <Pressable
              onPress={onToggleSpeak}
              accessibilityRole="button"
              accessibilityLabel={isSpeaking ? 'Stop reading answer aloud' : 'Listen to answer'}
              style={({ pressed }) => [styles.listenBtn, isSpeaking && styles.listenBtnActive, pressed && { opacity: 0.8 }]}
            >
              <SymbolView
                name={{
                  ios: isSpeaking ? 'stop.fill' : 'speaker.wave.2.fill',
                  android: (isSpeaking ? 'stop' : 'volume_up') as never,
                  web: (isSpeaking ? 'stop' : 'volume_up') as never,
                }}
                tintColor={isSpeaking ? C.white : BRAND_MAROON}
                size={14}
              />
              <Text style={[styles.listenBtnText, isSpeaking && styles.listenBtnTextActive]}>
                {isSpeaking ? 'Stop' : 'Listen'}
              </Text>
            </Pressable>
          </View>
          {answer.title && answer.title !== 'Nneka' ? <Text style={styles.answerTitle}>{answer.title}</Text> : null}
          <Text style={styles.answerBody}>{answer.body}</Text>
          {answer.bullets?.length ? <Bullets items={answer.bullets} /> : null}
          {answer.links?.length ? (
            <View
              style={[cycleStyles.wrap, linksLocked && styles.locked]}
              pointerEvents={linksLocked ? 'none' : 'auto'}
            >
              {answer.links.map((l) => (
                <Chip key={l.href} label={l.label} selected={false} onPress={() => router.push(l.href as never)} />
              ))}
            </View>
          ) : null}
          {contextUsed ? <Text style={styles.context}>Personalised with your recorded cycle data. Dates are estimates.</Text> : null}
        </View>
      ) : null}
      {alsoRelevant ? (
        <Panel tone="blush">
          <Text style={styles.alsoTitle}>Also relevant: {alsoRelevant.title}</Text>
          <Body>{alsoRelevant.body}</Body>
        </Panel>
      ) : null}
      {related.length ? (
        <View style={{ gap: spacing.xs }}>
          <Text style={cycleStyles.label}>Read more</Text>
          {related.map((a) => (
            <Pressable
              key={a.slug}
              onPress={() => router.push(`/cycle/learn/${a.slug}`)}
              disabled={linksLocked}
              accessibilityRole="link"
              accessibilityState={{ disabled: linksLocked }}
              style={({ pressed }) => [styles.article, linksLocked && styles.locked, pressed && { opacity: 0.85 }]}
            >
              <Text style={styles.articleTitle}>{a.title}</Text>
              <Text style={cycleStyles.muted} numberOfLines={2}>
                {a.summary}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {suggestions.length ? (
        <View style={cycleStyles.wrap}>
          {suggestions.map((s) => (
            <Chip key={s} label={s} selected={false} onPress={() => onAsk(s)} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: PAGE_BG,
  },
  flex: {
    flex: 1,
  },
  waveWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 220,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 2,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backBtn: {
    width: 30,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 46,
    height: 46,
    borderRadius: 23,
  },
  brandName: {
    fontSize: 25,
    lineHeight: 28,
    fontWeight: '800',
    color: BRAND_MAROON,
    letterSpacing: -0.4,
  },
  brandSub: {
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '500',
    color: BRAND_MAROON,
  },
  settingsBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#5E0F35',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  stage: {
    alignItems: 'center',
  },
  avatarSlot: {
    alignItems: 'center',
    justifyContent: 'flex-start',
    overflow: 'visible',
  },
  hero: {
    width: '100%',
    alignItems: 'center',
    paddingTop: 4,
  },
  transcript: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 24,
    gap: 16,
  },
  questionPending: {
    opacity: 0.7,
  },
  thinkingBubble: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EADDE2',
    borderRadius: 18,
    borderBottomLeftRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  thinkingText: {
    fontSize: 14,
    fontStyle: 'italic',
    color: '#6E3249',
  },
  locked: {
    opacity: 0.45,
  },
  heroTitle: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '800',
    color: BRAND_MAROON,
    letterSpacing: -0.6,
    textAlign: 'center',
  },
  heroSubtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: '#5C4A52',
    textAlign: 'center',
    marginTop: 8,
  },
  langButton: {
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFDFC',
    borderWidth: 1,
    borderColor: '#E7DADF',
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 10,
    shadowColor: '#5E0F35',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  langButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#46182D',
  },
  centerMicSection: {
    alignItems: 'center',
    gap: 0,
  },
  centerMicWrap: {
    width: 112,
    height: 112,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerMicHaloOuter: {
    position: 'absolute',
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: 'rgba(246, 222, 228, 0.55)',
  },
  centerMicHaloOuterListening: {
    backgroundColor: 'rgba(216, 68, 60, 0.14)',
  },
  centerMicHaloInner: {
    position: 'absolute',
    width: 98,
    height: 98,
    borderRadius: 49,
    backgroundColor: 'rgba(246, 222, 228, 0.9)',
  },
  centerMicHaloInnerListening: {
    backgroundColor: 'rgba(216, 68, 60, 0.22)',
  },
  centerMicPulse: {
    position: 'absolute',
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: BRAND_MAROON_BTN,
  },
  centerMicPulseListening: {
    backgroundColor: '#D8443C',
  },
  centerMicBtn: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: BRAND_MAROON_BTN,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#5E0F35',
    shadowOpacity: 0.3,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  centerMicBtnListening: {
    backgroundColor: '#D8443C',
  },
  centerMicLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: BRAND_MAROON,
  },
  noticeBox: {
    marginTop: 14,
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
  composerOuter: {
    marginHorizontal: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    padding: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    shadowColor: '#5E0F35',
    shadowOpacity: 0.09,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  inputPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FCF9FA',
    borderWidth: 1,
    borderColor: '#E7DADF',
    borderRadius: 22,
    paddingLeft: 14,
    paddingRight: 6,
    minHeight: 48,
  },
  keyboardIconBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingRight: 6,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    color: '#2B1A2A',
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  inputDivider: {
    width: 1,
    height: 22,
    backgroundColor: '#E5D8DD',
    marginHorizontal: 8,
  },
  micBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: BRAND_MAROON_BTN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micBtnListening: {
    backgroundColor: '#D8443C',
  },
  sendBtn: {
    width: 50,
    height: 48,
    borderRadius: 18,
    backgroundColor: BRAND_MAROON_BTN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnIdle: {
    backgroundColor: BRAND_MAROON_BTN,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(43, 26, 42, 0.35)',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    gap: 6,
    shadowColor: '#5E0F35',
    shadowOpacity: 0.14,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: BRAND_MAROON,
    marginBottom: 6,
    paddingHorizontal: 6,
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 12,
  },
  modalOptionActive: {
    backgroundColor: '#F8EAF2',
  },
  modalOptionText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#2B1A2A',
  },
  modalOptionTextActive: {
    fontWeight: '700',
    color: BRAND_MAROON,
  },
  question: {
    alignSelf: 'flex-end',
    maxWidth: '86%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    columnGap: 10,
    backgroundColor: BRAND_MAROON_BTN,
    borderRadius: 22,
    borderBottomRightRadius: 6,
    paddingLeft: 18,
    paddingRight: 14,
    paddingVertical: 12,
  },
  questionText: { color: C.white, fontSize: 15.5, lineHeight: 21, flexShrink: 1 },
  questionMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 1,
  },
  questionTime: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.78)',
  },
  exchange: {
    gap: 14,
  },
  micDock: {
    marginTop: -MIC_OVERLAP,
    alignItems: 'center',
  },
  centerMicPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F7E3E8',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  answerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#F0E2E6',
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 18,
    gap: 8,
    shadowColor: '#5E0F35',
    shadowOpacity: 0.05,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  answerNameRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  answerName: {
    fontSize: 21,
    lineHeight: 26,
    fontWeight: '800',
    color: BRAND_MAROON,
    letterSpacing: -0.3,
  },
  answerSparkle: {
    marginLeft: 3,
    marginTop: -2,
  },
  answerBody: {
    fontSize: 16,
    lineHeight: 23,
    color: '#2B1A2A',
  },
  answerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  listenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#F9E4E9',
  },
  listenBtnActive: {
    backgroundColor: BRAND_MAROON_BTN,
  },
  listenBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: BRAND_MAROON,
  },
  listenBtnTextActive: {
    color: C.white,
  },
  answerTitle: { fontSize: 16, fontWeight: '700', color: C.ink },
  alsoTitle: { fontSize: 15, fontWeight: '700', color: C.burgundy },
  context: { fontSize: 13.5, lineHeight: 19, color: '#7D6B78', fontStyle: 'italic', marginTop: 2 },
  article: {
    backgroundColor: C.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    padding: spacing.md,
    gap: 2,
  },
  articleTitle: { fontSize: 15, fontWeight: '700', color: C.plum },
});
