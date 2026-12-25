/**
 * Contraction timing helpers.
 * The 5-1-1 pattern (contractions about 5 minutes apart, lasting about
 * 1 minute, for at least 1 hour) is a common educational cue to go to the
 * hospital. CLINICAL REVIEW REQUIRED — local guidance may differ (for
 * example earlier for a first baby living far from care, or any danger sign).
 */

export type TimedContraction = {
  startedAt: number;
  endedAt: number;
};

export type ContractionSummary = {
  countLastHour: number;
  avgDurationSec: number | null;
  avgIntervalSec: number | null;
  meets511: boolean;
};

const HOUR_MS = 60 * 60 * 1000;
const PATTERN_SPAN_MS = 55 * 60 * 1000;
const MAX_AVG_INTERVAL_SEC = 5 * 60;
const MAX_SINGLE_INTERVAL_SEC = 7 * 60;
const MIN_AVG_DURATION_SEC = 60;

export function durationSec(c: TimedContraction): number {
  return Math.max(0, Math.round((c.endedAt - c.startedAt) / 1000));
}

/** Start-to-start gap from the previous contraction, in seconds. */
export function intervalsSec(sorted: TimedContraction[]): (number | null)[] {
  return sorted.map((c, i) =>
    i === 0 ? null : Math.round((c.startedAt - sorted[i - 1].startedAt) / 1000)
  );
}

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return Math.round(values.reduce((sum, v) => sum + v, 0) / values.length);
}

export function summarizeContractions(
  contractions: TimedContraction[],
  now: number = Date.now()
): ContractionSummary {
  const sorted = [...contractions].sort((a, b) => a.startedAt - b.startedAt);
  const recent = sorted.filter((c) => c.startedAt >= now - HOUR_MS);

  const durations = recent.map(durationSec);
  const intervals = intervalsSec(recent).filter((v): v is number => v != null);

  const avgDurationSec = average(durations);
  const avgIntervalSec = average(intervals);

  const span = recent.length > 1 ? recent[recent.length - 1].startedAt - recent[0].startedAt : 0;
  const meets511 =
    span >= PATTERN_SPAN_MS &&
    avgIntervalSec != null &&
    avgIntervalSec <= MAX_AVG_INTERVAL_SEC &&
    Math.max(...intervals) <= MAX_SINGLE_INTERVAL_SEC &&
    avgDurationSec != null &&
    avgDurationSec >= MIN_AVG_DURATION_SEC;

  return {
    countLastHour: recent.length,
    avgDurationSec,
    avgIntervalSec,
    meets511,
  };
}

export function formatSeconds(totalSec: number): string {
  const sec = Math.max(0, Math.round(totalSec));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m}m ${s.toString().padStart(2, '0')}s` : `${s}s`;
}
