/**
 * Nneka Cycle Intelligence — prediction engine.
 *
 * CLINICAL REVIEW REQUIRED. Calendar-based estimates only: ovulation and fertile
 * windows are never confirmed biological events and are not contraception.
 *
 * Two separate values are maintained:
 *  - Baseline cycle profile: the user's established pattern. One early or late
 *    period never changes it. It only shifts (halfway) when 3 of the last 4
 *    cycles deviate in the same direction by more than 2 days.
 *  - Adaptive prediction: a recency-weighted median of recent actual cycles,
 *    blended with the baseline according to how much history exists.
 */

import { addDaysKey, compareKeys, diffDays, isDateKey } from './dates';

export const ALGORITHM_VERSION = 'nneka-cycle-1.0.0';

export const DEFAULT_CYCLE_LENGTH = 28;
export const DEFAULT_PERIOD_LENGTH = 5;
export const LUTEAL_DAYS = 14;
export const FERTILE_DAYS_BEFORE_OVULATION = 5;
export const FERTILE_DAYS_AFTER_OVULATION = 1;

/** Cycle lengths outside this range are treated as data errors (missed log, typo). */
export const VALID_CYCLE_MIN = 15;
export const VALID_CYCLE_MAX = 90;
/** Typical adult range used to flag atypical (not erroneous) cycles. */
export const TYPICAL_CYCLE_MIN = 21;
export const TYPICAL_CYCLE_MAX = 35;

const MAX_RECENT_CYCLES = 6;
const BASELINE_SHIFT_WINDOW = 4;
const BASELINE_SHIFT_REQUIRED = 3;
const BASELINE_SHIFT_THRESHOLD_DAYS = 2;
const IRREGULAR_SD_DAYS = 7;
const IRREGULAR_RANGE_DAYS = 9;

export type CyclePhase = 'menstrual' | 'follicular' | 'ovulatory' | 'luteal';
export type Confidence = 'low' | 'medium' | 'high';
export type Regularity = 'regular' | 'irregular' | 'unsure';

export type PeriodRecord = {
  id?: string;
  startDate: string;
  endDate?: string | null;
};

export type BaselineInput = {
  cycleLength: number;
  periodLength: number;
  source: 'user' | 'history' | 'default';
  /** Cycle start of the most recent baseline shift, to avoid re-applying it. */
  lastShiftCycleStart?: string | null;
};

export type DerivedCycle = {
  startDate: string;
  endDate: string | null;
  nextStartDate: string | null;
  /** Days from this start to the next start; null for the current cycle. */
  length: number | null;
  /** Recorded bleeding days, if an end date exists. */
  periodLength: number | null;
  /** Outside 15–90 days — excluded from all calculations. */
  isDataError: boolean;
  /** Statistically unusual vs. the user's own history — excluded from the adaptive average. */
  isOutlier: boolean;
  /** Outside the typical 21–35 day range. */
  isAtypical: boolean;
  /** Difference from the baseline at the time of calculation. */
  variationFromBaseline: number | null;
};

export type Variability = {
  count: number;
  mean: number | null;
  median: number | null;
  sd: number | null;
  min: number | null;
  max: number | null;
  range: number | null;
};

export type BaselineShift = {
  from: number;
  to: number;
  basedOnCycleStart: string;
  recentLengths: number[];
  reason: 'consistent_longer_cycles' | 'consistent_shorter_cycles' | 'established_from_history';
};

export type CyclePrediction = {
  estimated: true;
  algorithmVersion: string;
  basedOnCycleStart: string;
  baselineLength: number;
  adaptiveLength: number;
  /** Rounded length actually used for the date maths. */
  predictedCycleLength: number;
  nextPeriodStart: string;
  periodLength: number;
  predictedPeriodEnd: string;
  ovulationDate: string;
  fertileStart: string;
  fertileEnd: string;
  confidence: Confidence;
  isIrregular: boolean;
  cyclesUsed: number;
  variability: Variability;
  baselineShift: BaselineShift | null;
  reliabilityNotes: string[];
};

export type PhaseInfo = {
  estimated: true;
  cycleDay: number;
  phase: CyclePhase | null;
  /** True when today is after the predicted next period and no new start is logged. */
  isLate: boolean;
  daysLate: number;
  daysUntilNextPeriod: number;
  daysSinceLastPeriodStart: number;
};

export type DelayTier = 'none' | 'due_today' | 'slightly_late' | 'late' | 'absent_90';

export type DelayStatus = {
  tier: DelayTier;
  daysLate: number;
  daysSinceLastPeriodStart: number;
  /** Late but still within the user's own historical variation. */
  withinPersonalVariation: boolean;
};

// ---------------------------------------------------------------------------
// Statistics
// ---------------------------------------------------------------------------

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1]! + sorted[mid]!) / 2 : sorted[mid]!;
}

export function weightedMedian(values: number[], weights: number[]): number | null {
  if (values.length === 0) return null;
  const pairs = values
    .map((v, i) => ({ v, w: weights[i] ?? 1 }))
    .sort((a, b) => a.v - b.v);
  const total = pairs.reduce((sum, p) => sum + p.w, 0);
  let acc = 0;
  for (let i = 0; i < pairs.length; i += 1) {
    acc += pairs[i]!.w;
    if (acc > total / 2) return pairs[i]!.v;
    if (acc === total / 2) return (pairs[i]!.v + pairs[i + 1]!.v) / 2;
  }
  return pairs[pairs.length - 1]!.v;
}

export function variability(lengths: number[]): Variability {
  if (lengths.length === 0) {
    return { count: 0, mean: null, median: null, sd: null, min: null, max: null, range: null };
  }
  const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  const sd =
    lengths.length > 1
      ? Math.sqrt(lengths.reduce((a, b) => a + (b - mean) ** 2, 0) / (lengths.length - 1))
      : 0;
  const min = Math.min(...lengths);
  const max = Math.max(...lengths);
  return {
    count: lengths.length,
    mean: round1(mean),
    median: median(lengths),
    sd: round1(sd),
    min,
    max,
    range: max - min,
  };
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

// ---------------------------------------------------------------------------
// Cycle derivation
// ---------------------------------------------------------------------------

/** Normalise, de-duplicate and sort period records (ascending). */
export function normalisePeriods(periods: PeriodRecord[]): PeriodRecord[] {
  const byStart = new Map<string, PeriodRecord>();
  for (const p of periods) {
    if (!isDateKey(p.startDate)) continue;
    const endDate =
      p.endDate && isDateKey(p.endDate) && compareKeys(p.endDate, p.startDate) >= 0
        ? p.endDate
        : null;
    byStart.set(p.startDate, { ...p, endDate });
  }
  return Array.from(byStart.values()).sort((a, b) => compareKeys(a.startDate, b.startDate));
}

export function deriveCycles(periods: PeriodRecord[], baselineLength?: number): DerivedCycle[] {
  const sorted = normalisePeriods(periods);
  const cycles: DerivedCycle[] = sorted.map((p, i) => {
    const next = sorted[i + 1];
    const length = next ? diffDays(p.startDate, next.startDate) : null;
    const isDataError = length != null && (length < VALID_CYCLE_MIN || length > VALID_CYCLE_MAX);
    return {
      startDate: p.startDate,
      endDate: p.endDate ?? null,
      nextStartDate: next?.startDate ?? null,
      length,
      periodLength: p.endDate ? diffDays(p.startDate, p.endDate) + 1 : null,
      isDataError,
      isOutlier: false,
      isAtypical:
        length != null && !isDataError && (length < TYPICAL_CYCLE_MIN || length > TYPICAL_CYCLE_MAX),
      variationFromBaseline:
        length != null && baselineLength != null && !isDataError
          ? length - Math.round(baselineLength)
          : null,
    };
  });

  // Flag statistical outliers relative to the user's own valid history.
  const valid = cycles.filter((c) => c.length != null && !c.isDataError).map((c) => c.length!);
  if (valid.length >= 4) {
    const med = median(valid)!;
    const mad = median(valid.map((v) => Math.abs(v - med)))!;
    const limit = Math.max(9, 3 * mad);
    for (const c of cycles) {
      if (c.length != null && !c.isDataError && Math.abs(c.length - med) > limit) {
        c.isOutlier = true;
      }
    }
  }
  return cycles;
}

function completedValidLengths(cycles: DerivedCycle[], includeOutliers: boolean): number[] {
  return cycles
    .filter((c) => c.length != null && !c.isDataError && (includeOutliers || !c.isOutlier))
    .map((c) => c.length!);
}

// ---------------------------------------------------------------------------
// Baseline vs adaptive
// ---------------------------------------------------------------------------

export function resolveBaseline(
  cycles: DerivedCycle[],
  input: BaselineInput
): { cycleLength: number; periodLength: number; shift: BaselineShift | null } {
  const lengths = completedValidLengths(cycles, false);
  const completed = cycles.filter((c) => c.length != null && !c.isDataError && !c.isOutlier);
  let cycleLength = clamp(input.cycleLength || DEFAULT_CYCLE_LENGTH, VALID_CYCLE_MIN, VALID_CYCLE_MAX);
  const periodLength = clamp(input.periodLength || DEFAULT_PERIOD_LENGTH, 1, 14);

  // No user-entered baseline: establish one from the first 3+ cycles.
  if (input.source === 'default' && lengths.length >= 3) {
    const established = Math.round(median(lengths)!);
    const latest = completed[completed.length - 1]!;
    if (established !== cycleLength && input.lastShiftCycleStart !== latest.startDate) {
      return {
        cycleLength: established,
        periodLength,
        shift: {
          from: cycleLength,
          to: established,
          basedOnCycleStart: latest.startDate,
          recentLengths: lengths.slice(-MAX_RECENT_CYCLES),
          reason: 'established_from_history',
        },
      };
    }
    return { cycleLength: established, periodLength, shift: null };
  }

  // Gradual baseline shift: 3 of the last 4 cycles consistently longer/shorter.
  if (completed.length >= BASELINE_SHIFT_WINDOW) {
    const window = completed.slice(-BASELINE_SHIFT_WINDOW);
    const recent = window.map((c) => c.length!);
    const longer = recent.filter((l) => l - cycleLength > BASELINE_SHIFT_THRESHOLD_DAYS).length;
    const shorter = recent.filter((l) => cycleLength - l > BASELINE_SHIFT_THRESHOLD_DAYS).length;
    const latestStart = window[window.length - 1]!.startDate;
    if (
      (longer >= BASELINE_SHIFT_REQUIRED || shorter >= BASELINE_SHIFT_REQUIRED) &&
      input.lastShiftCycleStart !== latestStart
    ) {
      const target = median(recent)!;
      const next = Math.round(cycleLength + (target - cycleLength) / 2);
      if (next !== cycleLength) {
        const shift: BaselineShift = {
          from: cycleLength,
          to: next,
          basedOnCycleStart: latestStart,
          recentLengths: recent,
          reason: longer >= BASELINE_SHIFT_REQUIRED ? 'consistent_longer_cycles' : 'consistent_shorter_cycles',
        };
        cycleLength = next;
        return { cycleLength, periodLength, shift };
      }
    }
  }

  return { cycleLength, periodLength, shift: null };
}

export function adaptiveLength(cycles: DerivedCycle[], baselineLength: number): { length: number; used: number } {
  const recent = completedValidLengths(cycles, false).slice(-MAX_RECENT_CYCLES);
  if (recent.length === 0) return { length: baselineLength, used: 0 };
  const weights = recent.map((_, i) => i + 1); // most recent weighs most
  const wm = weightedMedian(recent, weights)!;
  const w = recent.length / (recent.length + 2);
  return { length: round1(w * wm + (1 - w) * baselineLength), used: recent.length };
}

function adaptivePeriodLength(cycles: DerivedCycle[], baselinePeriod: number): number {
  const recorded = cycles
    .map((c) => c.periodLength)
    .filter((l): l is number => l != null && l >= 1 && l <= 14)
    .slice(-MAX_RECENT_CYCLES);
  if (recorded.length === 0) return baselinePeriod;
  const w = recorded.length / (recorded.length + 2);
  return clamp(Math.round(w * median(recorded)! + (1 - w) * baselinePeriod), 1, 14);
}

export function assessConfidence(
  v: Variability,
  regularity: Regularity
): { confidence: Confidence; isIrregular: boolean } {
  const isIrregular =
    (v.count >= 3 && ((v.sd ?? 0) > IRREGULAR_SD_DAYS || (v.range ?? 0) > IRREGULAR_RANGE_DAYS)) ||
    (v.count < 3 && regularity === 'irregular');
  if (isIrregular) return { confidence: 'low', isIrregular };
  if (v.count >= 4 && (v.sd ?? 99) <= 2) return { confidence: 'high', isIrregular };
  if (v.count >= 2 || (v.count >= 1 && (v.sd ?? 99) <= 4)) return { confidence: 'medium', isIrregular };
  return { confidence: 'low', isIrregular };
}

// ---------------------------------------------------------------------------
// Prediction
// ---------------------------------------------------------------------------

export type PredictionInput = {
  periods: PeriodRecord[];
  baseline: BaselineInput;
  regularity?: Regularity;
  /** Used only when no period has been logged yet. */
  lastMenstrualPeriod?: string | null;
};

export function computePrediction(input: PredictionInput): CyclePrediction | null {
  const periods = [...input.periods];
  if (periods.length === 0 && input.lastMenstrualPeriod && isDateKey(input.lastMenstrualPeriod)) {
    periods.push({ startDate: input.lastMenstrualPeriod, endDate: null });
  }
  const preliminary = deriveCycles(periods);
  if (preliminary.length === 0) return null;

  const baseline = resolveBaseline(preliminary, input.baseline);
  const cycles = deriveCycles(periods, baseline.cycleLength);
  const latest = cycles[cycles.length - 1]!;

  const adaptive = adaptiveLength(cycles, baseline.cycleLength);
  const predictedCycleLength = clamp(Math.round(adaptive.length), VALID_CYCLE_MIN, VALID_CYCLE_MAX);
  const periodLength = Math.min(
    adaptivePeriodLength(cycles, baseline.periodLength),
    predictedCycleLength - 1
  );

  const allValid = completedValidLengths(cycles, true).slice(-MAX_RECENT_CYCLES);
  const v = variability(allValid);
  const { confidence, isIrregular } = assessConfidence(v, input.regularity ?? 'unsure');

  const nextPeriodStart = addDaysKey(latest.startDate, predictedCycleLength);
  const ovulationDate = addDaysKey(nextPeriodStart, -LUTEAL_DAYS);

  let fertileStart = addDaysKey(ovulationDate, -FERTILE_DAYS_BEFORE_OVULATION);
  let fertileEnd = addDaysKey(ovulationDate, FERTILE_DAYS_AFTER_OVULATION);

  // Irregular cycles: widen using the shortest/longest recent cycles (calendar rule).
  if (isIrregular && v.min != null && v.max != null) {
    const firstDay = Math.max(v.min - 18, 1);
    const lastDay = Math.max(v.max - 11, firstDay);
    fertileStart = minKey(fertileStart, addDaysKey(latest.startDate, firstDay - 1));
    fertileEnd = maxKey(fertileEnd, addDaysKey(latest.startDate, lastDay - 1));
  }

  // Never overlap the fertile estimate with the current period's estimated bleed.
  const periodEnd = latest.endDate ?? addDaysKey(latest.startDate, periodLength - 1);
  if (compareKeys(fertileStart, periodEnd) <= 0) fertileStart = addDaysKey(periodEnd, 1);
  if (compareKeys(fertileEnd, fertileStart) < 0) fertileEnd = fertileStart;
  const lastFertile = addDaysKey(nextPeriodStart, -1);
  if (compareKeys(fertileEnd, lastFertile) > 0) fertileEnd = lastFertile;

  const reliabilityNotes: string[] = [];
  if (v.count === 0) {
    reliabilityNotes.push(
      'Based only on your usual cycle length. Log at least 3 periods for personalised estimates.'
    );
  } else if (v.count < 3) {
    reliabilityNotes.push('Only a few cycles recorded so far — estimates will improve as you log more.');
  }
  if (isIrregular) {
    reliabilityNotes.push(
      'Your recorded cycles vary a lot, so dates are less reliable and the fertile estimate is wider.'
    );
  }
  if (cycles.some((c) => c.isDataError)) {
    reliabilityNotes.push(
      'Some gaps between periods look like missed logs, so they were left out of the calculation.'
    );
  }
  if (cycles.some((c) => c.isOutlier)) {
    reliabilityNotes.push('One or more unusual cycles were recorded but not used for the average.');
  }

  return {
    estimated: true,
    algorithmVersion: ALGORITHM_VERSION,
    basedOnCycleStart: latest.startDate,
    baselineLength: baseline.cycleLength,
    adaptiveLength: adaptive.length,
    predictedCycleLength,
    nextPeriodStart,
    periodLength,
    predictedPeriodEnd: addDaysKey(nextPeriodStart, periodLength - 1),
    ovulationDate,
    fertileStart,
    fertileEnd,
    confidence,
    isIrregular,
    cyclesUsed: adaptive.used,
    variability: v,
    baselineShift: baseline.shift,
    reliabilityNotes,
  };
}

function minKey(a: string, b: string): string {
  return compareKeys(a, b) <= 0 ? a : b;
}
function maxKey(a: string, b: string): string {
  return compareKeys(a, b) >= 0 ? a : b;
}

// ---------------------------------------------------------------------------
// Phase + delay
// ---------------------------------------------------------------------------

export function phaseForDate(
  prediction: CyclePrediction,
  date: string,
  recordedPeriodEnd?: string | null
): PhaseInfo | null {
  const start = prediction.basedOnCycleStart;
  if (compareKeys(date, start) < 0) return null;
  const cycleDay = diffDays(start, date) + 1;
  const daysUntilNextPeriod = diffDays(date, prediction.nextPeriodStart);
  const isLate = daysUntilNextPeriod < 0;
  const periodEnd =
    recordedPeriodEnd ?? addDaysKey(start, prediction.periodLength - 1);

  let phase: CyclePhase | null;
  if (isLate) {
    phase = null;
  } else if (compareKeys(date, periodEnd) <= 0) {
    phase = 'menstrual';
  } else if (Math.abs(diffDays(prediction.ovulationDate, date)) <= 1) {
    phase = 'ovulatory';
  } else if (compareKeys(date, prediction.ovulationDate) < 0) {
    phase = 'follicular';
  } else {
    phase = 'luteal';
  }

  return {
    estimated: true,
    cycleDay,
    phase,
    isLate,
    daysLate: isLate ? -daysUntilNextPeriod : 0,
    daysUntilNextPeriod: Math.max(0, daysUntilNextPeriod),
    daysSinceLastPeriodStart: cycleDay - 1,
  };
}

export function delayStatus(prediction: CyclePrediction, today: string): DelayStatus {
  const daysSince = diffDays(prediction.basedOnCycleStart, today);
  const daysLate = Math.max(0, diffDays(prediction.nextPeriodStart, today));
  const spread = prediction.variability.max != null
    ? prediction.variability.max - prediction.predictedCycleLength
    : 0;
  const withinPersonalVariation = daysLate > 0 && daysLate <= Math.max(0, spread);

  let tier: DelayTier = 'none';
  if (daysSince >= 90) tier = 'absent_90';
  else if (daysLate >= 7) tier = 'late';
  else if (daysLate >= 1) tier = 'slightly_late';
  else if (daysSince >= 0 && diffDays(today, prediction.nextPeriodStart) === 0) tier = 'due_today';

  return { tier, daysLate, daysSinceLastPeriodStart: daysSince, withinPersonalVariation };
}

// ---------------------------------------------------------------------------
// Calendar projection
// ---------------------------------------------------------------------------

export type CalendarDayKind =
  | 'period_recorded'
  | 'period_estimated'
  | 'fertile_estimated'
  | 'ovulation_estimated';

export type CalendarDay = {
  kind: CalendarDayKind;
  recorded: boolean;
};

const KIND_PRIORITY: Record<CalendarDayKind, number> = {
  period_recorded: 4,
  period_estimated: 3,
  ovulation_estimated: 2,
  fertile_estimated: 1,
};

export function buildCalendar(
  periods: PeriodRecord[],
  prediction: CyclePrediction | null,
  options: { cyclesAhead?: number } = {}
): Map<string, CalendarDay> {
  const map = new Map<string, CalendarDay>();
  const put = (date: string, kind: CalendarDayKind) => {
    const existing = map.get(date);
    if (!existing || KIND_PRIORITY[kind] > KIND_PRIORITY[existing.kind]) {
      map.set(date, { kind, recorded: kind === 'period_recorded' });
    }
  };

  const sorted = normalisePeriods(periods);
  const fallbackLength = prediction?.periodLength ?? DEFAULT_PERIOD_LENGTH;
  sorted.forEach((p, idx) => {
    if (p.endDate) {
      for (let d = 0; d <= diffDays(p.startDate, p.endDate); d += 1) {
        put(addDaysKey(p.startDate, d), 'period_recorded');
      }
      return;
    }
    // Open period: the start is recorded; the remaining days are estimated.
    put(p.startDate, 'period_recorded');
    const isLatest = idx === sorted.length - 1;
    const len = isLatest ? fallbackLength : Math.min(fallbackLength, 7);
    for (let d = 1; d < len; d += 1) {
      put(addDaysKey(p.startDate, d), 'period_estimated');
    }
  });

  if (!prediction) return map;

  const cyclesAhead = clamp(options.cyclesAhead ?? 3, 1, 12);
  // Current cycle's fertile estimate.
  for (let d = 0; d <= diffDays(prediction.fertileStart, prediction.fertileEnd); d += 1) {
    put(addDaysKey(prediction.fertileStart, d), 'fertile_estimated');
  }
  put(prediction.ovulationDate, 'ovulation_estimated');

  for (let i = 0; i < cyclesAhead; i += 1) {
    const start = addDaysKey(prediction.nextPeriodStart, i * prediction.predictedCycleLength);
    for (let d = 0; d < prediction.periodLength; d += 1) {
      put(addDaysKey(start, d), 'period_estimated');
    }
    if (i < cyclesAhead - 1) {
      const nextStart = addDaysKey(start, prediction.predictedCycleLength);
      const ov = addDaysKey(nextStart, -LUTEAL_DAYS);
      const fStart = addDaysKey(ov, -FERTILE_DAYS_BEFORE_OVULATION);
      const fEnd = addDaysKey(ov, FERTILE_DAYS_AFTER_OVULATION);
      for (let d = 0; d <= diffDays(fStart, fEnd); d += 1) {
        put(addDaysKey(fStart, d), 'fertile_estimated');
      }
      put(ov, 'ovulation_estimated');
    }
  }
  return map;
}

export function calendarKindLabel(kind: CalendarDayKind): string {
  switch (kind) {
    case 'period_recorded':
      return 'Period (recorded)';
    case 'period_estimated':
      return 'Period (estimated)';
    case 'fertile_estimated':
      return 'Fertile window (estimated)';
    case 'ovulation_estimated':
      return 'Ovulation (estimated)';
  }
}

export function calendarKindExplanation(kind: CalendarDayKind): string {
  switch (kind) {
    case 'period_recorded':
      return 'You recorded bleeding on this day.';
    case 'period_estimated':
      return 'An estimate from your recorded history. Update your dates when your period actually starts.';
    case 'fertile_estimated':
      return 'Days when pregnancy is more likely, estimated from the calendar. Ovulation can shift, so this is not a reliable way to avoid or plan pregnancy on its own.';
    case 'ovulation_estimated':
      return 'Calendar estimate only — ovulation is not confirmed. Pregnancy is possible on other days too.';
  }
}

/** Serialise a prediction for `record_cycle_prediction`. */
export function predictionToRow(p: CyclePrediction) {
  return {
    algorithm_version: p.algorithmVersion,
    based_on_cycle_start: p.basedOnCycleStart,
    baseline_length: p.baselineLength,
    adaptive_length: p.adaptiveLength,
    next_period_start: p.nextPeriodStart,
    period_length: p.periodLength,
    ovulation_date: p.ovulationDate,
    fertile_start: p.fertileStart,
    fertile_end: p.fertileEnd,
    confidence: p.confidence,
    is_irregular: p.isIrregular,
    cycles_used: p.cyclesUsed,
  };
}

/** True when the stored prediction differs from a freshly computed one. */
export function predictionChanged(
  stored: { next_period_start: string; based_on_cycle_start: string | null; algorithm_version: string; period_length: number; fertile_start: string | null; fertile_end: string | null; confidence: string } | null,
  fresh: CyclePrediction
): boolean {
  if (!stored) return true;
  return (
    stored.next_period_start !== fresh.nextPeriodStart ||
    stored.based_on_cycle_start !== fresh.basedOnCycleStart ||
    stored.algorithm_version !== fresh.algorithmVersion ||
    stored.period_length !== fresh.periodLength ||
    stored.fertile_start !== fresh.fertileStart ||
    stored.fertile_end !== fresh.fertileEnd ||
    stored.confidence !== fresh.confidence
  );
}
