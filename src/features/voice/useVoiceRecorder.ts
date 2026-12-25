import { useCallback, useRef } from 'react';
import { useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { enableRecordingMode, VOICE_RECORDING } from './recording';

export interface VoiceRecorder {
  start(): Promise<void>;
  /** Stops and returns the recording URI and its length in ms. */
  stop(): Promise<{ uri: string | null; durationMs: number }>;
  isRecording: boolean;
  metering: number | undefined;
  durationMs: number;
}

export function useVoiceRecorder(): VoiceRecorder {
  const recorder = useAudioRecorder(VOICE_RECORDING);
  const state = useAudioRecorderState(recorder, 100);
  const startedAt = useRef(0);
  const busy = useRef(false);

  const start = useCallback(async () => {
    if (busy.current || recorder.isRecording) return;
    busy.current = true;
    try {
      await enableRecordingMode(true);
      await recorder.prepareToRecordAsync();
      recorder.record();
      startedAt.current = Date.now();
    } finally {
      busy.current = false;
    }
  }, [recorder]);

  const stop = useCallback(async () => {
    if (!recorder.isRecording) return { uri: null, durationMs: 0 };
    const durationMs = Date.now() - startedAt.current;
    await recorder.stop();
    await enableRecordingMode(false);
    return { uri: recorder.uri, durationMs };
  }, [recorder]);

  return {
    start,
    stop,
    isRecording: state.isRecording,
    metering: state.metering,
    durationMs: state.durationMillis,
  };
}
