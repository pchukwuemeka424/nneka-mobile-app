/**
 * Live mouth-openness signal (0 = closed, 1 = wide open) for Nneka's avatar.
 *
 * Fed by whatever is speaking: real PCM levels from the server MP3 when expo-audio can
 * sample playback, otherwise a syllable timeline from the text that re-anchors on every
 * word the device voice reports, so the mouth stays in step with what is heard.
 */

type Cue = { at: number; open: number };

// Audio levels older than this are ignored and the text timeline takes over.
const SAMPLE_STALE_MS = 160;
// Dynamic range mapped onto the mouth: peak loudness = wide open, 14 dB below = closed.
// Nneka's TTS voice sits within ~10 dB of its peak while voicing and drops 15+ dB between words.
const RANGE_DB = 14;
const SILENCE_DB = -52;

let audioOpen = 0;
let audioAt = 0;
let peakDb = -24;
let cues: Cue[] = [];
let wordMode = false;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** Converts one buffer of PCM frames (-1..1) from the playing voice into mouth openness. */
export function pushPcmFrames(frames: number[]): void {
  if (!frames.length) return;
  let sum = 0;
  for (let i = 0; i < frames.length; i++) sum += frames[i] * frames[i];
  const db = 20 * Math.log10(Math.max(Math.sqrt(sum / frames.length), 1e-6));
  peakDb = Math.max(db, peakDb - 0.12);
  audioOpen = db < SILENCE_DB ? 0 : clamp01((db - (peakDb - RANGE_DB)) / (RANGE_DB * 0.8));
  audioAt = Date.now();
}

function wordCues(word: string, start: number, msPerSyllable: number): Cue[] {
  const lower = word.toLowerCase().replace(/[^a-z']/g, '');
  const groups = lower.match(/[aeiouy]+/g) ?? (lower ? ['a'] : []);
  const out: Cue[] = [];
  let t = start;
  for (const v of groups) {
    out.push({ at: t, open: /[ao]/.test(v) ? 0.9 : /[eu]/.test(v) ? 0.65 : 0.45 });
    t += msPerSyllable * 0.65;
    out.push({ at: t, open: 0.12 });
    t += msPerSyllable * 0.35;
  }
  out.push({ at: t, open: /[.!?]$/.test(word) ? 0 : 0.05 });
  return out;
}

/** Starts a text-paced mouth timeline (~145 words per minute) from now. */
export function startTextTimeline(text: string): void {
  wordMode = false;
  cues = [];
  let t = Date.now();
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = wordCues(word, t, 190);
    cues.push(...next);
    t = next[next.length - 1].at + (/[.!?]$/.test(word) ? 340 : /[,;:]$/.test(word) ? 200 : 70);
  }
}

/** The device voice reached `word`: re-anchor the mouth to it right now. */
export function onSpokenWord(word: string): void {
  if (!wordMode) {
    wordMode = true;
    cues = [];
  }
  const now = Date.now();
  cues = [...cues.filter((c) => c.at < now), ...wordCues(word, now, 150)];
}

/** Current mouth openness, preferring live audio levels over the text timeline. */
export function mouthOpenness(now = Date.now()): number {
  if (now - audioAt < SAMPLE_STALE_MS) return audioOpen;
  if (!cues.length) return 0;
  let open = 0;
  for (const c of cues) {
    if (c.at > now) break;
    open = c.open;
  }
  if (now > cues[cues.length - 1].at + 400) return 0;
  return open;
}

export function resetLipSync(): void {
  audioOpen = 0;
  audioAt = 0;
  peakDb = -24;
  cues = [];
  wordMode = false;
}
