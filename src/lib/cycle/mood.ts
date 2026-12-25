/**
 * Mood diary insights: average mood/energy per estimated phase across past
 * cycles. Phases for completed cycles use the recorded next start
 * (ovulation ≈ next start − 14); the current cycle uses the prediction.
 * Estimates only — patterns, not diagnoses.
 */

import { addDaysKey, compareKeys, diffDays } from './dates';
import { LUTEAL_DAYS, deriveCycles, type CyclePhase, type CyclePrediction, type PeriodRecord } from './engine';

export function historicalPhase(
  periods: PeriodRecord[],
  date: string,
  prediction: CyclePrediction | null,
  defaultPeriodLength = 5
): CyclePhase | null {
  const cycles = deriveCycles(periods);
  let cycle = null as (typeof cycles)[number] | null;
  for (const c of cycles) {
    if (compareKeys(c.startDate, date) <= 0) cycle = c;
    else break;
  }
  if (!cycle || cycle.isDataError) return null;
  const nextStart = cycle.nextStartDate ?? (prediction?.basedOnCycleStart === cycle.startDate ? prediction.nextPeriodStart : null);
  if (!nextStart || compareKeys(date, nextStart) >= 0) return null;
  const periodEnd = cycle.endDate ?? addDaysKey(cycle.startDate, (prediction?.periodLength ?? defaultPeriodLength) - 1);
  if (compareKeys(date, periodEnd) <= 0) return 'menstrual';
  const ovulation = addDaysKey(nextStart, -LUTEAL_DAYS);
  const offset = diffDays(ovulation, date);
  if (Math.abs(offset) <= 1) return 'ovulatory';
  return offset < 0 ? 'follicular' : 'luteal';
}

export type MoodLog = { log_date: string; mood: number | null; energy: number | null };

export type PhaseMood = { phase: CyclePhase; days: number; mood: number | null; energy: number | null };

const PHASES: CyclePhase[] = ['menstrual', 'follicular', 'ovulatory', 'luteal'];

export function moodByPhase(
  logs: MoodLog[],
  periods: PeriodRecord[],
  prediction: CyclePrediction | null
): PhaseMood[] {
  const acc = new Map<CyclePhase, { m: number[]; e: number[] }>(PHASES.map((p) => [p, { m: [], e: [] }]));
  for (const l of logs) {
    if (l.mood == null && l.energy == null) continue;
    const phase = historicalPhase(periods, l.log_date, prediction);
    if (!phase) continue;
    const a = acc.get(phase)!;
    if (l.mood != null) a.m.push(l.mood);
    if (l.energy != null) a.e.push(l.energy);
  }
  const mean = (v: number[]) => (v.length ? Math.round((v.reduce((x, y) => x + y, 0) / v.length) * 10) / 10 : null);
  return PHASES.map((phase) => {
    const a = acc.get(phase)!;
    return { phase, days: Math.max(a.m.length, a.e.length), mood: mean(a.m), energy: mean(a.e) };
  });
}

/** A gentle pattern note when one phase is clearly lower, with enough data. */
export function moodPatternNote(byPhase: PhaseMood[]): string | null {
  const usable = byPhase.filter((p) => p.mood != null && p.days >= 3);
  if (usable.length < 2) return null;
  const sorted = [...usable].sort((a, b) => a.mood! - b.mood!);
  const lowest = sorted[0]!;
  const highest = sorted[sorted.length - 1]!;
  if (highest.mood! - lowest.mood! < 0.8) return null;
  const name: Record<CyclePhase, string> = {
    menstrual: 'during your period',
    follicular: 'in the days after your period',
    ovulatory: 'around your estimated ovulation',
    luteal: 'in the week or two before your period',
  };
  return `Your logged mood tends to be lower ${name[lowest.phase]} and higher ${name[highest.phase]}.`;
}

/** Count of low-mood days (mood ≤ 2) in the most recent `days` days up to `today`. */
export function recentLowMoodDays(logs: MoodLog[], today: string, days = 14): number {
  const from = addDaysKey(today, -(days - 1));
  return logs.filter(
    (l) => l.mood != null && l.mood <= 2 && compareKeys(l.log_date, from) >= 0 && compareKeys(l.log_date, today) <= 0
  ).length;
}
