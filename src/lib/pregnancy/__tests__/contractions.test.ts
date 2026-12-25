import {
  formatSeconds,
  summarizeContractions,
  type TimedContraction,
} from '@/lib/pregnancy/contractions';
import { formatElapsed, kickOutcome, KICK_WINDOW_MS } from '@/lib/pregnancy/kicks';
import { fetalImageWeek } from '@/content/fetalImages';
import { FETAL_WEEKS, formatFetalWeight, getFetalWeek } from '@/content/fetalDevelopment';

const MIN = 60 * 1000;
const now = Date.UTC(2026, 11, 24, 12);

function series(count: number, everyMin: number, durationSec: number): TimedContraction[] {
  return Array.from({ length: count }, (_, i) => {
    const startedAt = now - (count - 1 - i) * everyMin * MIN - durationSec * 1000;
    return { startedAt, endedAt: startedAt + durationSec * 1000 };
  });
}

describe('summarizeContractions', () => {
  it('flags a sustained 5-1-1 pattern', () => {
    const s = summarizeContractions(series(13, 5, 65), now);
    expect(s.meets511).toBe(true);
    expect(s.avgIntervalSec).toBe(300);
    expect(s.avgDurationSec).toBe(65);
  });

  it('does not flag short contractions', () => {
    expect(summarizeContractions(series(13, 5, 40), now).meets511).toBe(false);
  });

  it('does not flag contractions far apart', () => {
    expect(summarizeContractions(series(7, 10, 70), now).meets511).toBe(false);
  });

  it('does not flag a pattern shorter than an hour', () => {
    expect(summarizeContractions(series(6, 5, 70), now).meets511).toBe(false);
  });

  it('handles empty input', () => {
    expect(summarizeContractions([], now)).toEqual({
      countLastHour: 0,
      avgDurationSec: null,
      avgIntervalSec: null,
      meets511: false,
    });
  });

  it('formats seconds', () => {
    expect(formatSeconds(45)).toBe('45s');
    expect(formatSeconds(125)).toBe('2m 05s');
  });
});

describe('kick counter', () => {
  it('reports outcome', () => {
    expect(kickOutcome(10, 20 * MIN)).toBe('goal_met');
    expect(kickOutcome(4, KICK_WINDOW_MS)).toBe('reduced');
    expect(kickOutcome(4, 30 * MIN)).toBe('in_progress');
  });

  it('formats elapsed time', () => {
    expect(formatElapsed(65 * 1000)).toBe('01:05');
    expect(formatElapsed(KICK_WINDOW_MS)).toBe('2:00:00');
  });
});

describe('fetal development data', () => {
  it('covers weeks 4 to 42 in order', () => {
    expect(FETAL_WEEKS.map((w) => w.week)).toEqual(
      Array.from({ length: 39 }, (_, i) => i + 4)
    );
  });

  it('clamps lookups', () => {
    expect(getFetalWeek(1).week).toBe(4);
    expect(getFetalWeek(50).week).toBe(42);
    expect(getFetalWeek(23).sizeLike).toBe('a large mango');
  });

  it('maps every week to an illustrated week', () => {
    expect(fetalImageWeek(3)).toBe(4);
    expect(fetalImageWeek(17)).toBe(17);
    expect(fetalImageWeek(42)).toBe(40);
  });

  it('formats weight', () => {
    expect(formatFetalWeight(0)).toBe('under 1 g');
    expect(formatFetalWeight(430)).toBe('430 g');
    expect(formatFetalWeight(3400)).toBe('3.4 kg');
  });
});
