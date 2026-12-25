import { Platform } from 'react-native';
import {
  AudioQuality,
  IOSOutputFormat,
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  type RecordingOptions,
} from 'expo-audio';
import { File } from 'expo-file-system';

/** 16 kHz mono AAC in m4a on native, webm/opus via MediaRecorder on web. Metering on for VAD. */
export const VOICE_RECORDING: RecordingOptions = {
  extension: '.m4a',
  sampleRate: 16000,
  numberOfChannels: 1,
  bitRate: 32000,
  isMeteringEnabled: true,
  android: {
    extension: '.m4a',
    outputFormat: 'mpeg4',
    audioEncoder: 'aac',
    sampleRate: 16000,
    audioSource: 'voice_communication',
  },
  ios: {
    extension: '.m4a',
    outputFormat: IOSOutputFormat.MPEG4AAC,
    audioQuality: AudioQuality.MEDIUM,
    sampleRate: 16000,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
  web: {
    mimeType: 'audio/webm',
    bitsPerSecond: 32000,
  },
};

export type VoiceFormat = 'm4a' | 'webm';

export function recordingFormat(): VoiceFormat {
  return Platform.OS === 'web' ? 'webm' : 'm4a';
}

function stripDataUrl(value: string): string {
  const idx = value.indexOf(',');
  return idx >= 0 ? value.slice(idx + 1) : value;
}

/** Asks for the microphone only when needed. Returns true when allowed. */
export async function ensureMicPermission(): Promise<boolean> {
  try {
    const current = await getRecordingPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain && Platform.OS !== 'web') return false;
    const asked = await requestRecordingPermissionsAsync();
    return asked.granted;
  } catch {
    return false;
  }
}

export async function enableRecordingMode(on: boolean): Promise<void> {
  try {
    await setAudioModeAsync({
      allowsRecording: on,
      playsInSilentMode: true,
      shouldRouteThroughEarpiece: false,
    });
  } catch {
    // Platform without audio session.
  }
}

/** Reads a finished recording as base64 (native file URI or web blob URL). */
export async function readRecordingBase64(uri: string): Promise<string> {
  if (Platform.OS === 'web') {
    const blob = await (await fetch(uri)).blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
    return stripDataUrl(dataUrl);
  }
  const file = new File(uri);
  return file.base64();
}

export function deleteRecording(uri: string | null | undefined): void {
  if (!uri || Platform.OS === 'web') return;
  try {
    new File(uri).delete();
  } catch {
    // ignore
  }
}
