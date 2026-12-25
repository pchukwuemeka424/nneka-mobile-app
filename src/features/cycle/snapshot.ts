/**
 * Pure assembly of everything the Cycle screens need from raw rows.
 * Kept free of network/React so it can be unit-tested.
 */

import {
  BODY_THIS_WEEK,
  LATE_PERIOD_WEEK,
  dailyTipFor,
  type BodyThisWeek,
} from '@/content/cycle/bodyThisWeek';
import { addDaysKey, diffDays, todayInTimeZone } from '@/lib/cycle/dates';
import {
  buildCalendar,
  computePrediction,
  delayStatus,
  deriveCycles,
  phaseForDate,
  type CalendarDay,
  type CyclePrediction,
  type DelayStatus,
  type PeriodRecord,
  type PhaseInfo,
  type Regularity,
} from '@/lib/cycle/engine';
import { analysePms, upcomingPmsMessage, type PmsInsights } from '@/lib/cycle/pms';
import { evaluateCycleSafety, type SafetyResult } from '@/lib/cycle/safety';
import type {
  CycleRegion,
  MenstrualProfile,
  NotificationPreferences,
  PeriodLog,
  SymptomHistoryRow,
} from '@/types/database';
import type { DayLogWithSymptoms } from './api';

export type BaselineHistoryEntry = {
  from: number;
  to: number;
  reason: string;
  basedOnCycleStart: string;
  at: string;
};

export type CycleSnapshot = {
  today: string;
  timezone: string;
  region: CycleRegion;
  needsSetup: boolean;
  profile: MenstrualProfile | null;
  periods: PeriodLog[];
  latestPeriod: PeriodLog | null;
  /** Latest period has no end date and started within the last 10 days. */
  periodInProgress: boolean;
  prediction: CyclePrediction | null;
  phase: PhaseInfo | null;
  delay: DelayStatus | null;
  calendar: Map<string, CalendarDay>;
  pms: PmsInsights;
  pmsHeadsUp: { title: string; body: string; codes: string[] } | null;
  body: BodyThisWeek | null;
  dailyTip: string | null;
  safety: SafetyResult;
  recentDayLogs: DayLogWithSymptoms[];
  prefs: NotificationPreferences | null;
};

export function periodRecordsFrom(periods: PeriodLog[]): PeriodRecord[] {
  return periods
    .filter((p) => !p.is_deleted)
    .map((p) => ({ id: p.id, startDate: p.start_date, endDate: p.end_date }));
}

export function lastBaselineShiftStart(profile: MenstrualProfile | null): string | null {
  const history = Array.isArray(profile?.baseline_history)
    ? (profile!.baseline_history as unknown as BaselineHistoryEntry[])
    : [];
  return history.length ? history[history.length - 1]!.basedOnCycleStart : null;
}

export function predictionFor(profile: MenstrualProfile | null, periods: PeriodLog[]): CyclePrediction | null {
  return computePrediction({
    periods: periodRecordsFrom(periods),
    baseline: {
      cycleLength: profile?.baseline_cycle_length ?? 28,
      periodLength: profile?.baseline_period_length ?? 5,
      source: profile?.baseline_source ?? 'default',
      lastShiftCycleStart: lastBaselineShiftStart(profile),
    },
    regularity: (profile?.regularity ?? 'unsure') as Regularity,
    lastMenstrualPeriod: profile?.last_menstrual_period ?? null,
  });
}

export function buildSnapshot(input: {
  profile: MenstrualProfile | null;
  periods: PeriodLog[];
  symptomHistory: SymptomHistoryRow[];
  recentDayLogs: DayLogWithSymptoms[];
  prefs: NotificationPreferences | null;
  possiblePregnancy?: boolean;
  now?: Date;
}): CycleSnapshot {
  const timezone = input.profile?.timezone ?? input.prefs?.timezone ?? 'Africa/Lagos';
  const region = input.profile?.region ?? 'NG';
  const today = todayInTimeZone(timezone, input.now);
  const periods = input.periods.filter((p) => !p.is_deleted);
  const latestPeriod =
    [...periods].sort((a, b) => b.start_date.localeCompare(a.start_date))[0] ?? null;

  const prediction = predictionFor(input.profile, periods);
  const phase = prediction
    ? phaseForDate(prediction, today, latestPeriod?.end_date ?? null)
    : null;
  const delay = prediction ? delayStatus(prediction, today) : null;
  const calendar = buildCalendar(periodRecordsFrom(periods), prediction, { cyclesAhead: 4 });

  const periodInProgress =
    !!latestPeriod &&
    !latestPeriod.end_date &&
    diffDays(latestPeriod.start_date, today) >= 0 &&
    diffDays(latestPeriod.start_date, today) < 10;

  const pms = analysePms(input.symptomHistory);
  const pmsHeadsUp = upcomingPmsMessage(pms, phase && !phase.isLate ? phase.daysUntilNextPeriod : null);

  let body: BodyThisWeek | null = null;
  if (phase?.isLate) body = LATE_PERIOD_WEEK;
  else if (phase?.phase) body = BODY_THIS_WEEK[phase.phase];
  const dailyTip = body && phase ? dailyTipFor(body, phase.cycleDay) : null;

  // Safety: recent red-flag symptoms (last 3 days) + cycle-level signals.
  const since = addDaysKey(today, -3);
  const recent = input.recentDayLogs.filter((d) => d.log_date >= since);
  const recentSymptoms = recent.flatMap((d) => d.symptoms.map((s) => s.symptom_code));
  const maxPain = recent.reduce((m, d) => Math.max(m, d.pain_level ?? 0), 0);
  const heaviestFlow = recent.find((d) => d.flow === 'heavy')?.flow ?? recent[0]?.flow ?? null;
  const cycles = deriveCycles(periodRecordsFrom(periods));
  const irregularCount = cycles.filter((c) => c.isAtypical).length;

  const safety = evaluateCycleSafety({
    region,
    symptoms: recentSymptoms,
    flow: heaviestFlow,
    painLevel: maxPain,
    possiblePregnancy: input.possiblePregnancy ?? false,
    daysSinceLastPeriodStart: delay?.daysSinceLastPeriodStart ?? null,
    isIrregular: prediction?.isIrregular ?? false,
    irregularCycleCount: irregularCount,
  });

  return {
    today,
    timezone,
    region,
    needsSetup: !input.profile?.setup_completed_at && periods.length === 0,
    profile: input.profile,
    periods,
    latestPeriod,
    periodInProgress,
    prediction,
    phase,
    delay,
    calendar,
    pms,
    pmsHeadsUp,
    body,
    dailyTip,
    safety,
    recentDayLogs: input.recentDayLogs,
    prefs: input.prefs,
  };
}
