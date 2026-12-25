import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import {
  askNnekaVoice,
  type AskNnekaHistoryTurn,
  type AskNnekaResponse,
  type NnekaLanguage,
} from '@/features/cycle/api';
import {
  deleteRecording,
  ensureMicPermission,
  readRecordingBase64,
  recordingFormat,
} from './recording';
import { speakAnswer, stopSpeaking } from './tts';
import { useVoiceRecorder } from './useVoiceRecorder';
import { ANDROID_VAD, DEFAULT_VAD, VadTracker } from './vad';

const MIN_UTTERANCE_MS = 350;
const MAX_IDLE_LISTEN_MS = 20000;
const END_TAP_GRACE_MS = 2000;

export type NnekaVoiceStatus = 'idle' | 'listening' | 'thinking' | 'speaking';

export interface NnekaVoiceHandlers {
  getHistory?: () => AskNnekaHistoryTurn[];
  getLanguage?: () => NnekaLanguage;
  onAnswer?: (transcript: string, response: AskNnekaResponse) => void;
  onNotice?: (message: string | null) => void;
}

export interface NnekaVoice {
  status: NnekaVoiceStatus;
  recording: boolean;
  metering: number | undefined;
  spokenText: string;
  permissionDenied: boolean;
  autoSpeak: boolean;
  setAutoSpeak(on: boolean): void;
  toggleTalk(): Promise<void>;
  speakText(text: string, audioBase64?: string | null): Promise<void>;
  interrupt(): void;
}

export function formatAnswerForSpeech(response: AskNnekaResponse): string {
  const parts: string[] = [];
  if (response.safety?.message) parts.push(response.safety.message);
  if (response.answer?.title && response.answer.title !== 'Nneka') parts.push(response.answer.title);
  if (response.answer?.body) parts.push(response.answer.body);
  if (response.answer?.bullets?.length) {
    parts.push(response.answer.bullets.slice(0, 3).join('. '));
  }
  return parts.join('. ');
}

/**
 * Voice interaction hook for Ask Nneka (adapted from edu-javis Angela).
 * Tap-to-talk with metering VAD silence detection, server STT + KB answer,
 * and spoken replies via server MP3 or on-device expo-speech fallback.
 */
export function useNnekaVoice(handlers: NnekaVoiceHandlers): NnekaVoice {
  const recorder = useVoiceRecorder();
  const [status, setStatus] = useState<NnekaVoiceStatus>('idle');
  const [spokenText, setSpokenText] = useState('');
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);

  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;
  const autoSpeakRef = useRef(autoSpeak);
  autoSpeakRef.current = autoSpeak;
  const vad = useRef(new VadTracker(Platform.OS === 'android' ? ANDROID_VAD : DEFAULT_VAD));
  const listenStartedAt = useRef(0);
  const sending = useRef(false);
  const lastSentAt = useRef(0);
  const statusRef = useRef<NnekaVoiceStatus>('idle');
  statusRef.current = status;

  const recorderRef = useRef(recorder);
  recorderRef.current = recorder;

  useEffect(() => {
    return () => {
      stopSpeaking();
      void recorderRef.current.stop().then(({ uri }) => deleteRecording(uri)).catch(() => undefined);
    };
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active') {
        stopSpeaking();
        void recorderRef.current.stop().then(({ uri }) => deleteRecording(uri)).catch(() => undefined);
        setStatus('idle');
      }
    });
    return () => sub.remove();
  }, []);

  const speakText = useCallback(async (text: string, audioBase64?: string | null) => {
    if (!text.trim() && !audioBase64) return;
    setSpokenText(text);
    await speakAnswer(text, audioBase64, {
      onStart: () => setStatus('speaking'),
      onDone: () => {
        setSpokenText('');
        setStatus((cur) => (cur === 'speaking' ? 'idle' : cur));
      },
    });
  }, []);

  const sendRecording = useCallback(
    async (uri: string | null) => {
      if (!uri) return;
      sending.current = true;
      lastSentAt.current = Date.now();
      setStatus('thinking');
      handlersRef.current.onNotice?.(null);
      try {
        const b64 = await readRecordingBase64(uri);
        const history = handlersRef.current.getHistory?.() ?? [];
        const language = handlersRef.current.getLanguage?.() ?? 'en';
        const result = await askNnekaVoice(b64, recordingFormat(), history, language);
        if (result.errorCode || !result.response) {
          handlersRef.current.onNotice?.(
            result.errorMessage ?? 'I did not quite catch that. Try speaking again or type your question below.',
          );
          setStatus('idle');
          return;
        }
        handlersRef.current.onAnswer?.(result.transcript, result.response);
        if (autoSpeakRef.current) {
          const spoken = formatAnswerForSpeech(result.response);
          await speakText(spoken, result.audioBase64);
        } else {
          setStatus('idle');
        }
      } catch {
        handlersRef.current.onNotice?.(
          'Voice could not connect right now. You can type your question below and Nneka will still read the answer aloud.',
        );
        setStatus('idle');
      } finally {
        sending.current = false;
        deleteRecording(uri);
      }
    },
    [speakText],
  );

  const toggleTalk = useCallback(async () => {
    if (sending.current) return;
    if (statusRef.current === 'speaking' || statusRef.current === 'thinking') {
      if (statusRef.current === 'thinking' && Date.now() - lastSentAt.current < END_TAP_GRACE_MS) return;
      stopSpeaking();
      setStatus('idle');
      return;
    }
    if (recorder.isRecording) {
      sending.current = true;
      const { uri, durationMs } = await recorder.stop().catch(() => ({ uri: null, durationMs: 0 }));
      sending.current = false;
      if (!uri || durationMs < MIN_UTTERANCE_MS) {
        deleteRecording(uri);
        setStatus('idle');
        return;
      }
      await sendRecording(uri);
      return;
    }

    stopSpeaking();
    const ok = await ensureMicPermission();
    setPermissionDenied(!ok);
    if (!ok) return;

    handlersRef.current.onNotice?.(null);
    vad.current.reset();
    listenStartedAt.current = Date.now();
    try {
      await recorder.start();
      setStatus('listening');
    } catch {
      handlersRef.current.onNotice?.('Could not start the microphone. Please try again.');
      setStatus('idle');
    }
  }, [recorder, sendRecording]);

  // VAD silence detection: automatically finishes the utterance when the mother pauses.
  useEffect(() => {
    if (!recorder.isRecording || sending.current) return;
    const now = Date.now();
    const evt = vad.current.update(recorder.metering, now);
    if (evt === 'speech_end') {
      sending.current = true;
      void (async () => {
        const { uri } = await recorder.stop().catch(() => ({ uri: null, durationMs: 0 }));
        sending.current = false;
        await sendRecording(uri);
      })();
    } else if (!vad.current.isSpeaking && now - listenStartedAt.current > MAX_IDLE_LISTEN_MS) {
      sending.current = true;
      void (async () => {
        const { uri } = await recorder.stop().catch(() => ({ uri: null, durationMs: 0 }));
        deleteRecording(uri);
        sending.current = false;
        setStatus('idle');
      })();
    }
  }, [recorder, recorder.metering, recorder.isRecording, sendRecording]);

  const interrupt = useCallback(() => {
    stopSpeaking();
    setSpokenText('');
    setStatus('idle');
  }, []);

  return {
    status,
    recording: recorder.isRecording,
    metering: recorder.metering,
    spokenText,
    permissionDenied,
    autoSpeak,
    setAutoSpeak,
    toggleTalk,
    speakText,
    interrupt,
  };
}
