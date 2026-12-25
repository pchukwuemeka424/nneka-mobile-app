import * as Speech from 'expo-speech';
import { synthesiseNnekaVoice } from '@/features/cycle/api';
import { onSpokenWord, resetLipSync, startTextTimeline } from './lipSync';
import { preparePlayback, speaker } from './player';

/** Strips markdown-ish symbols so read-aloud does not say "asterisk". */
export function speakableText(text: string): string {
  return text
    .replace(/[*_#`>]+/g, '')
    .replace(/\[(.*?)\]\((.*?)\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

type DeviceVoiceChoice = { identifier?: string; language: string; pitch: number };

let cachedDeviceVoice: DeviceVoiceChoice | null = null;
let speakToken = 0;

/** iOS voice names and Android Google TTS voice codes that are female. */
const FEMALE_VOICE_RE =
  /female|ezinne|tessa|samantha|karen|moira|martha|serena|kate|stephanie|victoria|allison|ava|zoe|nicky|fiona|veena|isha|sangeeta|kathy|shelley|sandy|flo|-x-(sfg|tpf|tpc|iob|iog|gba|gbc|gbg|afh|aua|auc|ena|enc|ahp)\b/i;
const MALE_VOICE_RE =
  /\bmale\b|abeo|daniel|arthur|oliver|aaron|alex|fred|gordon|rishi|lee|malcolm|martin|albert|bruce|junior|ralph|reed|eddy|grandpa|rocko|-x-(iol|iom|tpd|gbb|gbd|rjs|aub|aud|end)\b/i;

/**
 * Picks an installed voice that is known to be female, preferring Nigerian, then other African and UK accents.
 * Voices of unknown gender are never used, because the phone's default can be male.
 */
async function pickFemaleDeviceVoice(): Promise<DeviceVoiceChoice> {
  if (cachedDeviceVoice !== null) return cachedDeviceVoice;
  const safeDefault: DeviceVoiceChoice = { language: 'en-US', pitch: 1.1 };
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    const norm = (lang?: string) => (lang ?? '').toLowerCase().replace('_', '-');
    const label = (v: Speech.Voice) => `${v.name ?? ''} ${v.identifier ?? ''}`;
    const isFemale = (v: Speech.Voice) => FEMALE_VOICE_RE.test(label(v)) && !MALE_VOICE_RE.test(label(v));

    const female = voices.filter((v) => norm(v.language).startsWith('en') && isFemale(v));
    const byLocale = (locale: string) => female.filter((v) => norm(v.language) === locale);
    const best = (list: Speech.Voice[]) =>
      list.find((v) => v.quality === Speech.VoiceQuality.Enhanced) ?? list[0];

    const picked =
      best(byLocale('en-ng')) ??
      best(byLocale('en-za')) ??
      best(byLocale('en-gb')) ??
      best(female);

    cachedDeviceVoice = picked
      ? { identifier: picked.identifier, language: picked.language || 'en-US', pitch: 1.0 }
      : safeDefault;
  } catch {
    cachedDeviceVoice = safeDefault;
  }
  return cachedDeviceVoice;
}

export interface SpeakCallbacks {
  onStart?: () => void;
  onDone?: () => void;
}

/**
 * Speaks an answer aloud. If the server returned MP3 audio (`audioBase64`), plays it through
 * `AudioQueue`; otherwise falls back to on-device `expo-speech` so mothers always hear Nneka.
 */
export async function speakAnswer(
  text: string,
  audioBase64?: string | null,
  callbacks?: SpeakCallbacks,
): Promise<void> {
  stopSpeaking();
  const token = speakToken;
  await preparePlayback();
  if (token !== speakToken) return;

  const clean = speakableText(text);
  let mp3 = audioBase64 ?? null;

  // If no audio was bundled (e.g. typed question or Listen button), fetch Microsoft Nigerian TTS.
  if (!mp3 && clean) {
    for (let attempt = 0; attempt < 2 && !mp3; attempt += 1) {
      mp3 = await synthesiseNnekaVoice(clean.slice(0, 1400)).catch(() => null);
      if (token !== speakToken) return;
    }
  }

  if (!clean && !mp3) {
    callbacks?.onDone?.();
    return;
  }

  if (mp3) {
    const unsubStart = speaker.onStart(() => {
      // Only used if playback sampling is unavailable; live audio levels override it.
      startTextTimeline(clean);
      callbacks?.onStart?.();
    });
    const unsubIdle = speaker.onIdle(() => {
      unsubStart();
      unsubIdle();
      unsubFail();
      callbacks?.onDone?.();
    });
    const unsubFail = speaker.onFail(() => {
      unsubStart();
      unsubIdle();
      unsubFail();
      if (token !== speakToken) return;
      void speakWithDeviceVoice(clean, token, callbacks);
    });
    speaker.enqueue(mp3);
    return;
  }

  await speakWithDeviceVoice(clean, token, callbacks);
}

async function speakWithDeviceVoice(
  clean: string,
  token: number,
  callbacks?: SpeakCallbacks,
): Promise<void> {
  const picked = await pickFemaleDeviceVoice();
  if (token !== speakToken) return;
  const spoken = clean.slice(0, 2000);
  const finish = () => {
    resetLipSync();
    callbacks?.onDone?.();
  };
  callbacks?.onStart?.();
  startTextTimeline(spoken);
  Speech.speak(spoken, {
    language: picked.language,
    voice: picked.identifier,
    rate: 0.94,
    pitch: picked.pitch,
    onBoundary: ({ charIndex, charLength }: { charIndex: number; charLength: number }) =>
      onSpokenWord(spoken.substr(charIndex, charLength)),
    onDone: finish,
    onStopped: finish,
    onError: finish,
  });
}

export function stopSpeaking(): void {
  speakToken += 1;
  speaker.stop();
  resetLipSync();
  try {
    Speech.stop();
  } catch {
    // ignore
  }
}
