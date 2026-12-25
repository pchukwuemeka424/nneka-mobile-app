/**
 * Voice activity detector driven by recorder metering (dBFS, ~-160 silent to 0 loud).
 * Ported from edu-javis Angela voice stack; pure and time-injected for testability.
 */

export interface VadConfig {
  /** Level that counts as speech starting. */
  startDb: number;
  /** Level under which we count silence. Lower than startDb gives hysteresis. */
  silenceDb: number;
  /** How long silence must last before the utterance ends. */
  silenceMs: number;
  /** Speech shorter than this is treated as a bump or click and ignored. */
  minSpeechMs: number;
  /** Hard cap on a single utterance so ambient noise never traps the recorder. */
  maxSpeechMs?: number;
}

export const DEFAULT_VAD: VadConfig = {
  startDb: -38,
  silenceDb: -46,
  silenceMs: 900,
  minSpeechMs: 250,
  maxSpeechMs: 12000,
};

/** Android MediaRecorder reports a higher noise floor than iOS, so raise thresholds slightly. */
export const ANDROID_VAD: VadConfig = {
  startDb: -28,
  silenceDb: -36,
  silenceMs: 1000,
  minSpeechMs: 250,
  maxSpeechMs: 12000,
};

export type VadEvent = 'none' | 'speech_start' | 'speech_end' | 'discard';

export function isAboveThreshold(levelDb: number | undefined | null, thresholdDb: number): boolean {
  if (levelDb === undefined || levelDb === null || Number.isNaN(levelDb)) return false;
  return levelDb >= thresholdDb;
}

/** Maps dBFS to 0..1 for drawing the listening rings and waveform. */
export function levelToUnit(levelDb: number | undefined | null, floorDb = -60): number {
  if (levelDb === undefined || levelDb === null || Number.isNaN(levelDb)) return 0;
  if (levelDb <= floorDb) return 0;
  if (levelDb >= 0) return 1;
  return (levelDb - floorDb) / -floorDb;
}

export class VadTracker {
  private speaking = false;
  private speechStartedAt = 0;
  private silenceSince: number | null = null;

  constructor(private readonly config: VadConfig = DEFAULT_VAD) {}

  get isSpeaking(): boolean {
    return this.speaking;
  }

  reset(): void {
    this.speaking = false;
    this.speechStartedAt = 0;
    this.silenceSince = null;
  }

  /** Feed one metering sample. Returns what changed at this sample. */
  update(levelDb: number | undefined | null, nowMs: number): VadEvent {
    if (!this.speaking) {
      if (isAboveThreshold(levelDb, this.config.startDb)) {
        this.speaking = true;
        this.speechStartedAt = nowMs;
        this.silenceSince = null;
        return 'speech_start';
      }
      return 'none';
    }
    const quiet = !isAboveThreshold(levelDb, this.config.silenceDb);
    if (!quiet) {
      this.silenceSince = null;
      if (this.config.maxSpeechMs && nowMs - this.speechStartedAt >= this.config.maxSpeechMs) {
        this.reset();
        return 'speech_end';
      }
      return 'none';
    }
    if (this.silenceSince === null) this.silenceSince = nowMs;
    if (nowMs - this.silenceSince >= this.config.silenceMs) {
      const spokeFor = this.silenceSince - this.speechStartedAt;
      this.reset();
      return spokeFor >= this.config.minSpeechMs ? 'speech_end' : 'discard';
    }
    return 'none';
  }
}
