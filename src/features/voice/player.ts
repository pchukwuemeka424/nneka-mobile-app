import { Platform } from 'react-native';
import { createAudioPlayer, setAudioModeAsync, setIsAudioActiveAsync, type AudioPlayer } from 'expo-audio';
import { File, Paths } from 'expo-file-system';

import { pushPcmFrames, resetLipSync } from './lipSync';

let fileCounter = 0;

/** Turns base64 mp3 into something expo-audio can play: a cache file on native, a data URI on web. */
function sourceFor(base64Mp3: string): { uri: string; cleanup: () => void } {
  if (Platform.OS === 'web') {
    return { uri: `data:audio/mpeg;base64,${base64Mp3}`, cleanup: () => undefined };
  }
  fileCounter = (fileCounter + 1) % 1000;
  const file = new File(Paths.cache, `nneka-say-${Date.now()}-${fileCounter}.mp3`);
  file.write(base64Mp3, { encoding: 'base64' });
  return {
    uri: file.uri,
    cleanup: () => {
      try {
        file.delete();
      } catch {
        // Cache cleanup is best effort.
      }
    },
  };
}

export async function preparePlayback(): Promise<void> {
  try {
    await setIsAudioActiveAsync(true);
    await setAudioModeAsync({
      playsInSilentMode: true,
      allowsRecording: false,
      interruptionMode: 'mixWithOthers',
      shouldPlayInBackground: false,
      shouldRouteThroughEarpiece: false,
    });
  } catch {
    // Not supported on this platform.
  }
}

/** If a clip has not started playing after this long, treat it as failed and fall back to on-device speech. */
const START_TIMEOUT_MS = 5000;

/**
 * Plays base64 mp3 clips one after another. `stop()` cuts playback and drops anything queued.
 */
export class AudioQueue {
  private queue: { uri: string; cleanup: () => void }[] = [];
  private current: { player: AudioPlayer; cleanup: () => void; samples?: { remove(): void } } | null = null;
  private generation = 0;
  private onIdleCallbacks = new Set<() => void>();
  private onStartCallbacks = new Set<() => void>();
  private onFailCallbacks = new Set<() => void>();

  get isPlaying(): boolean {
    return this.current !== null || this.queue.length > 0;
  }

  onIdle(cb: () => void): () => void {
    this.onIdleCallbacks.add(cb);
    return () => this.onIdleCallbacks.delete(cb);
  }

  onStart(cb: () => void): () => void {
    this.onStartCallbacks.add(cb);
    return () => this.onStartCallbacks.delete(cb);
  }

  /** Fires when a clip never starts (e.g. audio failed to load), so the caller can use a fallback voice. */
  onFail(cb: () => void): () => void {
    this.onFailCallbacks.add(cb);
    return () => this.onFailCallbacks.delete(cb);
  }

  enqueue(base64Mp3: string): void {
    if (!base64Mp3) return;
    let src: { uri: string; cleanup: () => void };
    try {
      src = sourceFor(base64Mp3);
    } catch {
      return;
    }
    this.queue.push(src);
    if (!this.current) this.playNext();
  }

  stop(): void {
    this.generation += 1;
    const dropped = this.queue;
    this.queue = [];
    dropped.forEach((item) => item.cleanup());
    this.release();
    this.onIdleCallbacks.forEach((cb) => cb());
  }

  private release(): void {
    const cur = this.current;
    this.current = null;
    resetLipSync();
    if (!cur) return;
    cur.samples?.remove();
    try {
      cur.player.pause();
    } catch {
      // ignore
    }
    try {
      cur.player.remove();
    } catch {
      // ignore
    }
    cur.cleanup();
  }

  private playNext(): void {
    const src = this.queue.shift();
    if (!src) {
      this.onIdleCallbacks.forEach((cb) => cb());
      return;
    }
    this.playSource(src, 0);
  }

  private playSource(src: { uri: string; cleanup: () => void }, attempt: number): void {
    const gen = this.generation;
    const player = createAudioPlayer({ uri: src.uri });
    player.volume = 1;
    player.muted = false;
    this.current = { player, cleanup: src.cleanup };

    // Live PCM levels drive Nneka's mouth so her lips follow exactly what is heard.
    if (player.isAudioSamplingSupported) {
      try {
        player.setAudioSamplingEnabled(true);
        this.current.samples = player.addListener('audioSampleUpdate', (sample) => {
          if (gen === this.generation) pushPcmFrames(sample.channels[0]?.frames ?? []);
        });
      } catch {
        // Falls back to the text-paced mouth timeline.
      }
    }

    let started = false;
    const watchdog = setTimeout(() => {
      if (gen !== this.generation || started) return;
      sub.remove();
      if (attempt === 0 && this.current) {
        // Retry the Nigerian voice once with a fresh player before using the device voice.
        this.current.cleanup = () => undefined;
        this.release();
        this.playSource(src, 1);
        return;
      }
      this.generation += 1;
      if (__DEV__) console.warn('[nneka-audio] clip did not start; falling back to device voice');
      const dropped = this.queue;
      this.queue = [];
      dropped.forEach((item) => item.cleanup());
      this.release();
      this.onFailCallbacks.forEach((cb) => cb());
    }, START_TIMEOUT_MS);

    const sub = player.addListener('playbackStatusUpdate', (status) => {
      if (gen !== this.generation) return;
      if (__DEV__ && (status.didJustFinish || (!started && status.isLoaded))) {
        console.log('[nneka-audio]', { playing: status.playing, duration: status.duration, mute: status.mute });
      }
      if (!started && status.playing) {
        started = true;
        clearTimeout(watchdog);
        this.onStartCallbacks.forEach((cb) => cb());
      }
      if (status.didJustFinish) {
        clearTimeout(watchdog);
        sub.remove();
        this.release();
        this.playNext();
      }
    });
    try {
      player.play();
    } catch {
      clearTimeout(watchdog);
      sub.remove();
      this.release();
      this.playNext();
    }
  }
}

/** One shared queue for the whole app so only one voice speaks at a time. */
export const speaker = new AudioQueue();
