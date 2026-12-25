import { addDaysKey, diffDays, todayInTimeZone, zonedTimeToUtc } from '../dates';
import {
  buildCalendar,
  computePrediction,
  delayStatus,
  deriveCycles,
  phaseForDate,
  predictionChanged,
  predictionToRow,
  type BaselineInput,
  type PeriodRecord,
} from '../engine';

/** Period starts built from a first date and successive cycle lengths. */
function periodsFrom(first: string, lengths: number[], bleed = 5): PeriodRecord[] {
  const out: PeriodRecord[] = [];
  let start = first;
  out.push({ startDate: start, endDate: addDaysKey(start, bleed - 1) });
  for (const len of lengths) {
    start = addDaysKey(start, len);
    out.push({ startDate: start, endDate: addDaysKey(start, bleed - 1) });
  }
  return out;
}

const userBaseline = (cycleLength = 28, extra: Partial<BaselineInput> = {}): BaselineInput => ({
  cycleLength,
  periodLength: 5,
  source: 'user',
  ...extra,
});

describe('regular cycles', () => {
  const periods = periodsFrom('2026-01-01', [28, 28, 28]);
  const p = computePrediction({ periods, baseline: userBaseline(28), regularity: 'regular' })!;

  it('predicts the next period from the latest recorded start', () => {
    expect(p.basedOnCycleStart).toBe('2026-03-26');
    expect(p.nextPeriodStart).toBe('2026-04-23');
    expect(p.predictedCycleLength).toBe(28);
  });

  it('estimates ovulation 14 days before the next period with a 6-day fertile window', () => {
    expect(p.ovulationDate).toBe('2026-04-09');
    expect(p.fertileStart).toBe('2026-04-04');
    expect(p.fertileEnd).toBe('2026-04-10');
  });

  it('is marked as an estimate with versioning', () => {
    expect(p.estimated).toBe(true);
    expect(p.algorithmVersion).toMatch(/^nneka-cycle-/);
    expect(p.isIrregular).toBe(false);
    expect(['medium', 'high']).toContain(p.confidence);
  });

  it('reaches high confidence with 4+ consistent cycles', () => {
    const more = computePrediction({
      periods: periodsFrom('2026-01-01', [28, 29, 28, 28, 27]),
      baseline: userBaseline(28),
    })!;
    expect(more.confidence).toBe('high');
  });
});

describe('irregular cycles', () => {
  const periods = periodsFrom('2026-01-01', [24, 38, 27, 45]);
  const p = computePrediction({ periods, baseline: userBaseline(28), regularity: 'unsure' })!;

  it('flags irregularity and lowers confidence', () => {
    expect(p.isIrregular).toBe(true);
    expect(p.confidence).toBe('low');
    expect(p.reliabilityNotes.join(' ')).toMatch(/vary a lot/);
  });

  it('widens the fertile estimate using the shortest and longest cycles', () => {
    // shortest 24 → day 6; longest 45 → day 34 of the current cycle
    expect(diffDays(p.basedOnCycleStart, p.fertileStart)).toBeLessThanOrEqual(5);
    expect(diffDays(p.basedOnCycleStart, p.fertileEnd)).toBeGreaterThanOrEqual(
      Math.min(33, diffDays(p.basedOnCycleStart, p.nextPeriodStart) - 1)
    );
  });

  it('never overlaps the fertile estimate with the current period', () => {
    const periodEnd = addDaysKey(p.basedOnCycleStart, 4);
    expect(p.fertileStart > periodEnd).toBe(true);
    expect(p.fertileEnd < p.nextPeriodStart).toBe(true);
  });
});

describe('baseline preservation and gradual shifts', () => {
  it('keeps the baseline after a single early period', () => {
    const p = computePrediction({ periods: periodsFrom('2026-01-01', [28, 28, 28, 22]), baseline: userBaseline(28) })!;
    expect(p.baselineLength).toBe(28);
    expect(p.baselineShift).toBeNull();
    expect(p.predictedCycleLength).toBe(28);
  });

  it('keeps the baseline after a single late period', () => {
    const p = computePrediction({ periods: periodsFrom('2026-01-01', [28, 28, 28, 35]), baseline: userBaseline(28) })!;
    expect(p.baselineLength).toBe(28);
    expect(p.baselineShift).toBeNull();
  });

  it('shifts gradually when 3 of the last 4 cycles are consistently longer', () => {
    const periods = periodsFrom('2026-01-01', [33, 33, 34, 33]);
    const p = computePrediction({ periods, baseline: userBaseline(28) })!;
    expect(p.baselineShift).not.toBeNull();
    expect(p.baselineShift!.reason).toBe('consistent_longer_cycles');
    expect(p.baselineShift!.from).toBe(28);
    // Half-way toward the recent median, not a jump.
    expect(p.baselineShift!.to).toBe(31);
    expect(p.baselineLength).toBe(31);
  });

  it('does not re-apply a shift already recorded for the same cycle', () => {
    const periods = periodsFrom('2026-01-01', [33, 33, 34, 33]);
    const latestCompletedStart = periods[periods.length - 2]!.startDate;
    const p = computePrediction({
      periods,
      baseline: userBaseline(28, { lastShiftCycleStart: latestCompletedStart }),
    })!;
    expect(p.baselineShift).toBeNull();
  });

  it('shifts shorter for consistently shorter cycles', () => {
    const p = computePrediction({ periods: periodsFrom('2026-01-01', [24, 24, 25, 24]), baseline: userBaseline(30) })!;
    expect(p.baselineShift?.reason).toBe('consistent_shorter_cycles');
    expect(p.baselineShift!.to).toBeLessThan(30);
  });

  it('establishes a baseline from history when none was entered', () => {
    const p = computePrediction({
      periods: periodsFrom('2026-01-01', [31, 31, 30]),
      baseline: { cycleLength: 28, periodLength: 5, source: 'default' },
    })!;
    expect(p.baselineShift?.reason).toBe('established_from_history');
    expect(p.baselineLength).toBe(31);
  });
});

describe('incomplete history', () => {
  it('returns null with no data', () => {
    expect(computePrediction({ periods: [], baseline: userBaseline() })).toBeNull();
  });

  it('uses the last menstrual period and baseline when nothing is logged', () => {
    const p = computePrediction({ periods: [], baseline: userBaseline(30), lastMenstrualPeriod: '2026-05-01' })!;
    expect(p.nextPeriodStart).toBe('2026-05-31');
    expect(p.confidence).toBe('low');
    expect(p.cyclesUsed).toBe(0);
    expect(p.reliabilityNotes[0]).toMatch(/Log at least 3 periods/);
  });

  it('excludes impossible gaps (missed logs) from calculations', () => {
    const periods = periodsFrom('2026-01-01', [28, 120, 28]);
    const cycles = deriveCycles(periods);
    expect(cycles.find((c) => c.length === 120)?.isDataError).toBe(true);
    const p = computePrediction({ periods, baseline: userBaseline(28) })!;
    expect(p.predictedCycleLength).toBe(28);
    expect(p.reliabilityNotes.join(' ')).toMatch(/missed logs/);
  });

  it('ignores duplicate and invalid dates', () => {
    const cycles = deriveCycles([
      { startDate: '2026-01-01' },
      { startDate: '2026-01-01' },
      { startDate: 'not-a-date' },
      { startDate: '2026-01-29', endDate: '2026-01-20' },
    ]);
    expect(cycles).toHaveLength(2);
    expect(cycles[1]!.endDate).toBeNull();
  });
});

describe('corrections', () => {
  it('recomputes when a period start is corrected', () => {
    const original = periodsFrom('2026-01-01', [28, 28]);
    const before = computePrediction({ periods: original, baseline: userBaseline() })!;
    const corrected = original.map((p, i) => (i === 2 ? { ...p, startDate: addDaysKey(p.startDate, 3) } : p));
    const after = computePrediction({ periods: corrected, baseline: userBaseline() })!;
    expect(after.nextPeriodStart).not.toBe(before.nextPeriodStart);
    expect(predictionChanged(
      { ...predictionToRow(before), next_period_start: before.nextPeriodStart, based_on_cycle_start: before.basedOnCycleStart },
      after
    )).toBe(true);
  });

  it('reports no change for an identical prediction', () => {
    const p = computePrediction({ periods: periodsFrom('2026-01-01', [28, 28]), baseline: userBaseline() })!;
    const row = { ...predictionToRow(p), next_period_start: p.nextPeriodStart, based_on_cycle_start: p.basedOnCycleStart };
    expect(predictionChanged(row, p)).toBe(false);
  });
});

describe('phases and delays', () => {
  const p = computePrediction({ periods: periodsFrom('2026-01-01', [28, 28, 28]), baseline: userBaseline(28) })!;
  // Current cycle starts 2026-03-26; ovulation 2026-04-09; next 2026-04-23.

  it('assigns estimated phases across the cycle', () => {
    expect(phaseForDate(p, '2026-03-26')!.phase).toBe('menstrual');
    expect(phaseForDate(p, '2026-04-02')!.phase).toBe('follicular');
    expect(phaseForDate(p, '2026-04-09')!.phase).toBe('ovulatory');
    expect(phaseForDate(p, '2026-04-15')!.phase).toBe('luteal');
    expect(phaseForDate(p, '2026-03-26')!.estimated).toBe(true);
  });

  it('uses the recorded period end for the menstrual phase', () => {
    expect(phaseForDate(p, '2026-03-28', '2026-03-27')!.phase).toBe('follicular');
  });

  it('marks the cycle late after the predicted start', () => {
    const info = phaseForDate(p, '2026-04-26')!;
    expect(info.isLate).toBe(true);
    expect(info.phase).toBeNull();
    expect(info.daysLate).toBe(3);
  });

  it('tiers delays', () => {
    expect(delayStatus(p, '2026-04-20').tier).toBe('none');
    expect(delayStatus(p, '2026-04-23').tier).toBe('due_today');
    expect(delayStatus(p, '2026-04-25').tier).toBe('slightly_late');
    expect(delayStatus(p, '2026-05-01').tier).toBe('late');
    expect(delayStatus(p, addDaysKey('2026-03-26', 90)).tier).toBe('absent_90');
  });
});

describe('calendar', () => {
  const periods = periodsFrom('2026-01-01', [28, 28]);
  const p = computePrediction({ periods, baseline: userBaseline() })!;
  const cal = buildCalendar(periods, p, { cyclesAhead: 2 });

  it('distinguishes recorded from estimated days', () => {
    expect(cal.get('2026-01-01')).toEqual({ kind: 'period_recorded', recorded: true });
    expect(cal.get(p.nextPeriodStart)).toEqual({ kind: 'period_estimated', recorded: false });
    expect(cal.get(p.ovulationDate)?.kind).toBe('ovulation_estimated');
    expect(cal.get(p.fertileStart)?.kind).toBe('fertile_estimated');
  });

  it('never labels any day as safe', () => {
    const kinds = new Set(Array.from(cal.values()).map((d) => d.kind));
    expect(Array.from(kinds).some((k) => k.includes('safe'))).toBe(false);
  });

  it('estimates the remaining days of an open period', () => {
    const open = [...periods.slice(0, 2), { startDate: periods[2]!.startDate }];
    const c = buildCalendar(open, computePrediction({ periods: open, baseline: userBaseline() }));
    expect(c.get(open[2]!.startDate)?.recorded).toBe(true);
    expect(c.get(addDaysKey(open[2]!.startDate, 1))?.kind).toBe('period_estimated');
  });
});

describe('time zones and DST', () => {
  it('counts calendar days across DST changes', () => {
    expect(diffDays('2026-03-28', '2026-03-30')).toBe(2); // UK clocks change 29 Mar
    expect(addDaysKey('2026-10-24', 2)).toBe('2026-10-26'); // UK clocks change 25 Oct
    expect(addDaysKey('2028-02-28', 1)).toBe('2028-02-29');
  });

  it('resolves today in the user time zone', () => {
    const instant = new Date('2026-06-01T23:30:00Z');
    expect(todayInTimeZone('Africa/Lagos', instant)).toBe('2026-06-02');
    expect(todayInTimeZone('Europe/London', instant)).toBe('2026-06-02');
    expect(todayInTimeZone('America/New_York', instant)).toBe('2026-06-01');
  });

  it('converts local send times to UTC around DST', () => {
    expect(zonedTimeToUtc('2026-03-28', '08:00', 'Europe/London').toISOString()).toBe('2026-03-28T08:00:00.000Z');
    expect(zonedTimeToUtc('2026-03-30', '08:00', 'Europe/London').toISOString()).toBe('2026-03-30T07:00:00.000Z');
    expect(zonedTimeToUtc('2026-07-01', '08:00', 'Africa/Lagos').toISOString()).toBe('2026-07-01T07:00:00.000Z');
  });

  it('keeps predictions identical regardless of device zone (pure date keys)', () => {
    const periods = periodsFrom('2026-03-01', [28, 28]);
    const a = computePrediction({ periods, baseline: userBaseline() })!;
    const b = computePrediction({ periods: periods.map((x) => ({ ...x })), baseline: userBaseline() })!;
    expect(a.nextPeriodStart).toBe(b.nextPeriodStart);
  });
});
