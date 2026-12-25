/**
 * Cycle health reports (3 or 6 months) built from the user's own logs.
 * Observations describe what was recorded; they are never diagnoses.
 * The private sexual-activity log is never an input.
 * CLINICAL REVIEW REQUIRED for observation wording and thresholds.
 */

import { symptomLabel } from '@/content/cycle/symptoms';
import { addDaysKey, compareKeys, diffDays } from './dates';
import {
  TYPICAL_CYCLE_MAX,
  TYPICAL_CYCLE_MIN,
  deriveCycles,
  variability,
  type CyclePrediction,
  type PeriodRecord,
} from './engine';

export type ReportMonths = 3 | 6;

export const REPORT_RANGE_DAYS: Record<ReportMonths, number> = { 3: 91, 6: 182 };

export type ReportDayLog = {
  log_date: string;
  flow: 'none' | 'spotting' | 'light' | 'moderate' | 'heavy' | null;
  pain_level: number | null;
  mood: number | null;
  energy: number | null;
  mood_tags?: string[] | null;
  symptoms: { symptom_code: string; severity: number }[];
};

export type ReportObservationCode =
  | 'cycle_outside_typical'
  | 'variable_cycles'
  | 'long_periods'
  | 'severe_pain'
  | 'bleeding_between_periods'
  | 'low_mood'
  | 'no_recent_period';

export type CycleReportSummary = {
  version: 1;
  months: ReportMonths;
  rangeStart: string;
  rangeEnd: string;
  generatedOn: string;
  periodsLogged: number;
  cycles: {
    count: number;
    lengths: { start: string; length: number; atypical: boolean }[];
    average: number | null;
    shortest: number | null;
    longest: number | null;
    variation: number | null;
  };
  periodDuration: { count: number; average: number | null; longest: number | null };
  currentEstimate: {
    baselineLength: number;
    nextPeriodStart: string;
    confidence: 'low' | 'medium' | 'high';
    isIrregular: boolean;
  } | null;
  daysLogged: number;
  flow: { heavyDays: number; bleedingOutsidePeriodDays: number };
  pain: { daysLogged: number; average: number | null; max: number | null; severeDays: number };
  mood: {
    daysLogged: number;
    averageMood: number | null;
    averageEnergy: number | null;
    lowMoodDays: number;
    topTags: { tag: string; count: number }[];
  };
  topSymptoms: { code: string; label: string; days: number; averageSeverity: number }[];
  observations: { code: ReportObservationCode; text: string }[];
};

export type BuildReportInput = {
  months: ReportMonths;
  today: string;
  periods: PeriodRecord[];
  dayLogs: ReportDayLog[];
  prediction: CyclePrediction | null;
};

const avg = (values: number[]) =>
  values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10 : null;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function buildCycleReport(input: BuildReportInput): CycleReportSummary {
  const { months, today, prediction } = input;
  const rangeEnd = today;
  const rangeStart = addDaysKey(today, -(REPORT_RANGE_DAYS[months] - 1));
  const inRange = (key: string) => compareKeys(key, rangeStart) >= 0 && compareKeys(key, rangeEnd) <= 0;

  const allCycles = deriveCycles(input.periods, prediction?.baselineLength);
  const rangeCycles = allCycles.filter((c) => inRange(c.startDate));

  const completed = rangeCycles.filter((c) => c.length != null && !c.isDataError);
  const lengths = completed.map((c) => ({ start: c.startDate, length: c.length!, atypical: c.isAtypical }));
  const v = variability(lengths.map((l) => l.length));

  const durations = rangeCycles.filter((c) => c.periodLength != null).map((c) => c.periodLength!);

  const periodRanges = allCycles.map((c) => ({
    start: c.startDate,
    end: c.endDate ?? addDaysKey(c.startDate, (prediction?.periodLength ?? 5) - 1),
  }));
  const inAnyPeriod = (key: string) =>
    periodRanges.some((p) => compareKeys(key, p.start) >= 0 && compareKeys(key, p.end) <= 0);

  const logs = input.dayLogs.filter((d) => inRange(d.log_date));
  const heavyDays = logs.filter((d) => d.flow === 'heavy').length;
  const bleedingOutsidePeriodDays = logs.filter(
    (d) => d.flow != null && d.flow !== 'none' && !inAnyPeriod(d.log_date)
  ).length;

  const pains = logs.filter((d) => d.pain_level != null).map((d) => d.pain_level!);
  const moods = logs.filter((d) => d.mood != null).map((d) => d.mood!);
  const energies = logs.filter((d) => d.energy != null).map((d) => d.energy!);

  const tagCounts = new Map<string, number>();
  for (const d of logs) for (const t of d.mood_tags ?? []) tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);
  const topTags = Array.from(tagCounts, ([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
    .slice(0, 5);

  const symptomDays = new Map<string, { days: number; severity: number }>();
  for (const d of logs) {
    for (const s of d.symptoms) {
      const cur = symptomDays.get(s.symptom_code) ?? { days: 0, severity: 0 };
      symptomDays.set(s.symptom_code, { days: cur.days + 1, severity: cur.severity + s.severity });
    }
  }
  const topSymptoms = Array.from(symptomDays, ([code, x]) => ({
    code,
    label: symptomLabel(code),
    days: x.days,
    averageSeverity: Math.round((x.severity / x.days) * 10) / 10,
  }))
    .sort((a, b) => b.days - a.days || a.code.localeCompare(b.code))
    .slice(0, 8);

  const severeDays = pains.filter((p) => p >= 7).length;
  const lowMoodDays = moods.filter((m) => m <= 2).length;

  const observations: CycleReportSummary['observations'] = [];
  const atypical = lengths.filter((l) => l.atypical).length;
  if (atypical > 0) {
    observations.push({
      code: 'cycle_outside_typical',
      text: `${plural(atypical, 'cycle')} were outside the typical ${TYPICAL_CYCLE_MIN}–${TYPICAL_CYCLE_MAX} day range.`,
    });
  }
  if (v.range != null && v.count >= 2 && v.range > 7) {
    observations.push({ code: 'variable_cycles', text: `Cycle lengths varied by ${v.range} days.` });
  }
  const longPeriods = durations.filter((d) => d > 7).length;
  if (longPeriods > 0) {
    observations.push({ code: 'long_periods', text: `${plural(longPeriods, 'period')} lasted longer than 7 days.` });
  }
  if (severeDays >= 3) {
    observations.push({ code: 'severe_pain', text: `Pain of 7/10 or more was logged on ${severeDays} days.` });
  }
  if (bleedingOutsidePeriodDays > 0) {
    observations.push({
      code: 'bleeding_between_periods',
      text: `Bleeding or spotting was logged on ${plural(bleedingOutsidePeriodDays, 'day')} outside a recorded period.`,
    });
  }
  if (lowMoodDays >= 7) {
    observations.push({ code: 'low_mood', text: `Low mood was logged on ${lowMoodDays} days.` });
  }
  const latestStart = allCycles.length ? allCycles[allCycles.length - 1]!.startDate : null;
  if (latestStart && diffDays(latestStart, today) >= 90) {
    observations.push({
      code: 'no_recent_period',
      text: `No period has been recorded for ${diffDays(latestStart, today)} days.`,
    });
  }

  return {
    version: 1,
    months,
    rangeStart,
    rangeEnd,
    generatedOn: today,
    periodsLogged: rangeCycles.length,
    cycles: {
      count: lengths.length,
      lengths,
      average: v.mean,
      shortest: v.min,
      longest: v.max,
      variation: v.range,
    },
    periodDuration: {
      count: durations.length,
      average: avg(durations),
      longest: durations.length ? Math.max(...durations) : null,
    },
    currentEstimate: prediction
      ? {
          baselineLength: prediction.baselineLength,
          nextPeriodStart: prediction.nextPeriodStart,
          confidence: prediction.confidence,
          isIrregular: prediction.isIrregular,
        }
      : null,
    daysLogged: logs.length,
    flow: { heavyDays, bleedingOutsidePeriodDays },
    pain: { daysLogged: pains.length, average: avg(pains), max: pains.length ? Math.max(...pains) : null, severeDays },
    mood: { daysLogged: moods.length, averageMood: avg(moods), averageEnergy: avg(energies), lowMoodDays, topTags },
    topSymptoms,
    observations,
  };
}

export const REPORT_DISCLAIMER =
  'This summary is generated from self-reported logs in the Nneka app. Dates and estimates are not a diagnosis. Intimate activity records are never included.';

/** Plain-text version for sharing with a clinician outside the app. */
export function reportToText(r: CycleReportSummary, moodTagLabel: (tag: string) => string = (t) => t): string {
  const lines: string[] = [];
  const n = (v: number | null, unit = '') => (v == null ? 'not enough data' : `${v}${unit}`);
  lines.push(`Nneka cycle summary — last ${r.months} months (${r.rangeStart} to ${r.rangeEnd})`);
  lines.push('');
  lines.push(`Periods recorded: ${r.periodsLogged}`);
  lines.push(
    `Cycle length: average ${n(r.cycles.average, ' days')}, shortest ${n(r.cycles.shortest)}, longest ${n(r.cycles.longest)} (${r.cycles.count} complete cycles)`
  );
  if (r.cycles.lengths.length) {
    lines.push(`Cycles: ${r.cycles.lengths.map((c) => `${c.start} (${c.length}d)`).join(', ')}`);
  }
  lines.push(`Period duration: average ${n(r.periodDuration.average, ' days')}, longest ${n(r.periodDuration.longest, ' days')}`);
  if (r.currentEstimate) {
    lines.push(
      `Current estimate: usual cycle ${r.currentEstimate.baselineLength} days, next period around ${r.currentEstimate.nextPeriodStart} (${r.currentEstimate.confidence} confidence${r.currentEstimate.isIrregular ? ', irregular pattern' : ''})`
    );
  }
  lines.push(`Days logged: ${r.daysLogged}; heavy-flow days: ${r.flow.heavyDays}`);
  lines.push(`Pain: ${r.pain.daysLogged} days logged, average ${n(r.pain.average, '/10')}, highest ${n(r.pain.max, '/10')}`);
  lines.push(
    `Mood: average ${n(r.mood.averageMood, '/5')}, energy ${n(r.mood.averageEnergy, '/5')}, low-mood days ${r.mood.lowMoodDays}`
  );
  if (r.mood.topTags.length) {
    lines.push(`Common feelings: ${r.mood.topTags.map((t) => `${moodTagLabel(t.tag)} (${t.count})`).join(', ')}`);
  }
  if (r.topSymptoms.length) {
    lines.push(`Most logged symptoms: ${r.topSymptoms.map((s) => `${s.label} (${s.days} days)`).join(', ')}`);
  }
  if (r.observations.length) {
    lines.push('');
    lines.push('Things to discuss:');
    for (const o of r.observations) lines.push(`• ${o.text}`);
  }
  lines.push('');
  lines.push(REPORT_DISCLAIMER);
  return lines.join('\n');
}
