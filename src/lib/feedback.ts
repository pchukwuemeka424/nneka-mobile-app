import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

/**
 * Tap vibration and goal chime for the kick counter and contraction timer.
 * Controlled by the "Sound and vibration" switch in Profile > Reminders.
 */

export const FEEDBACK_KEY = 'nneka.feedback.enabled.v1';

const CHIME = require('../../assets/sounds/goal-chime.wav');

/** null until loaded from storage; defaults to on. */
let enabled: boolean | null = null;
let chime: AudioPlayer | null = null;
let audioReady: Promise<void> | null = null;

export async function loadFeedbackEnabled(): Promise<boolean> {
  if (enabled === null) {
    const raw = await AsyncStorage.getItem(FEEDBACK_KEY);
    enabled = raw === null ? true : raw === 'true';
  }
  return enabled;
}

export async function setFeedbackEnabled(on: boolean): Promise<void> {
  enabled = on;
  await AsyncStorage.setItem(FEEDBACK_KEY, on ? 'true' : 'false');
}

/** Short vibration on each tap (kick or contraction Start/Stop). */
export function tapFeedback(): void {
  if (enabled === false) return;
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/** Success vibration plus a short chime, used when the kick goal is reached. */
export function goalFeedback(): void {
  if (enabled === false) return;
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  void playChime();
}

async function playChime(): Promise<void> {
  try {
    // Play in silent mode so the chime is audible with the iPhone switch on silent.
    // Mixing keeps any music the mother is playing going.
    if (!audioReady) {
      audioReady = setAudioModeAsync({
        playsInSilentMode: true,
        interruptionMode: 'mixWithOthers',
      });
    }
    await audioReady;
    if (!chime) chime = createAudioPlayer(CHIME);
    chime.seekTo(0);
    chime.play();
  } catch {
    // Audio unavailable (for example on web); vibration still fires.
  }
}

// Load the saved preference as soon as the app bundle starts.
void loadFeedbackEnabled();
