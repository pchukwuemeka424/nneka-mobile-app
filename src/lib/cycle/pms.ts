/**
 * PMS intelligence — finds symptoms that recur before periods across cycles.
 * Rule-based and educational. Never diagnoses PMS or PMDD.
 * CLINICAL REVIEW REQUIRED.
 */

import { SYMPTOM_BY_CODE, symptomLabel } from '@/content/cycle/symptoms';

export const PREMENSTRUAL_WINDOW_DAYS = 7;
const CYCLES_CONSIDERED = 3;
const RECURRENCE_REQUIRED = 2;

export type SymptomHistoryEntry = {
  symptom_code: string;
  severity: number;
  log_date: string;
  cycle_start_date: string | null;
  next_start_date: string | null;
  days_before_next_period: number | null;
};

export type RecurringSymptom = {
  code: string;
  label: string;
  cyclesWithSymptom: number;
  cyclesConsidered: number;
  averageSeverity: number;
  maxSeverity: number;
};

export type PmsAssessmentFlag = {
  code: 'severe_premenstrual_mood' | 'severe_recurring_pain' | 'many_recurring_symptoms';
  title: string;
  message: string;
};

export type PmsInsights = {
  recurring: RecurringSymptom[];
  completedCyclesWithLogs: number;
  flags: PmsAssessmentFlag[];
};

const SEVERE_MOOD_CODES = new Set(['sadness', 'anxiety', 'irritability', 'mood_swings']);

export function analysePms(history: SymptomHistoryEntry[]): PmsInsights {
  // Completed cycles only (next start known), most recent first.
  const premenstrual = history.filter(
    (h) =>
      h.cycle_start_date != null &&
      h.next_start_date != null &&
      h.days_before_next_period != null &&
      h.days_before_next_period >= 1 &&
      h.days_before_next_period <= PREMENSTRUAL_WINDOW_DAYS &&
      SYMPTOM_BY_CODE.get(h.symptom_code)?.pms !== false
  );

  const cycleStarts = Array.from(
    new Set(
      history
        .filter((h) => h.cycle_start_date != null && h.next_start_date != null)
        .map((h) => h.cycle_start_date!)
    )
  )
    .sort()
    .reverse()
    .slice(0, CYCLES_CONSIDERED);
  const considered = new Set(cycleStarts);

  const bySymptom = new Map<string, { cycles: Set<string>; severities: number[] }>();
  for (const h of premenstrual) {
    if (!considered.has(h.cycle_start_date!)) continue;
    const entry = bySymptom.get(h.symptom_code) ?? { cycles: new Set(), severities: [] };
    entry.cycles.add(h.cycle_start_date!);
    entry.severities.push(h.severity);
    bySymptom.set(h.symptom_code, entry);
  }

  const recurring: RecurringSymptom[] = [];
  for (const [code, entry] of bySymptom) {
    if (entry.cycles.size >= RECURRENCE_REQUIRED) {
      recurring.push({
        code,
        label: symptomLabel(code),
        cyclesWithSymptom: entry.cycles.size,
        cyclesConsidered: considered.size,
        averageSeverity:
          Math.round((entry.severities.reduce((a, b) => a + b, 0) / entry.severities.length) * 10) / 10,
        maxSeverity: Math.max(...entry.severities),
      });
    }
  }
  recurring.sort((a, b) => b.cyclesWithSymptom - a.cyclesWithSymptom || b.averageSeverity - a.averageSeverity);

  const flags: PmsAssessmentFlag[] = [];
  const severeMoodCycles = new Set(
    premenstrual
      .filter((h) => SEVERE_MOOD_CODES.has(h.symptom_code) && h.severity >= 3 && considered.has(h.cycle_start_date!))
      .map((h) => h.cycle_start_date!)
  );
  if (severeMoodCycles.size >= RECURRENCE_REQUIRED) {
    flags.push({
      code: 'severe_premenstrual_mood',
      title: 'Strong mood symptoms before your periods',
      message:
        'You have recorded severe mood symptoms before more than one period. Some people have a condition called PMDD, which a clinician can assess and treat. This app cannot diagnose it — please consider speaking to a doctor, especially if these feelings affect work, relationships or daily life.',
    });
  }
  const severePainCycles = new Set(
    history
      .filter((h) => (h.symptom_code === 'cramps' || h.symptom_code === 'back_pain') && h.severity >= 3 && h.cycle_start_date)
      .map((h) => h.cycle_start_date!)
  );
  if (severePainCycles.size >= RECURRENCE_REQUIRED) {
    flags.push({
      code: 'severe_recurring_pain',
      title: 'Severe period pain in more than one cycle',
      message:
        'Period pain that is severe or stops you doing normal activities is worth discussing with a doctor. There are treatments that can help, and some causes need assessment.',
    });
  }
  if (recurring.length >= 5) {
    flags.push({
      code: 'many_recurring_symptoms',
      title: 'Several symptoms come back each cycle',
      message:
        'If premenstrual symptoms are affecting your daily life, a clinician can talk through options with you.',
    });
  }

  return { recurring, completedCyclesWithLogs: considered.size, flags };
}

export function joinLabels(labels: string[]): string {
  const lower = labels.map((l) => l.toLowerCase());
  if (lower.length <= 1) return lower[0] ?? '';
  return `${lower.slice(0, -1).join(', ')} and ${lower[lower.length - 1]}`;
}

/**
 * Personalised heads-up before an estimated period, e.g.
 * "You previously experienced bloating and headaches before your last two periods…"
 */
export function upcomingPmsMessage(
  insights: PmsInsights,
  daysUntilNextPeriod: number | null
): { title: string; body: string; codes: string[] } | null {
  if (daysUntilNextPeriod == null || daysUntilNextPeriod < 1 || daysUntilNextPeriod > PREMENSTRUAL_WINDOW_DAYS) {
    return null;
  }
  const top = insights.recurring.slice(0, 3);
  if (top.length === 0) return null;
  const count = Math.max(...top.map((t) => t.cyclesWithSymptom));
  const countWord = count === 2 ? 'two' : count === 3 ? 'three' : String(count);
  return {
    title: 'Your next period may be approaching',
    body: `You previously experienced ${joinLabels(top.map((t) => t.label))} before your last ${countWord} periods. Your next period may be approaching — here are some ways to manage these symptoms.`,
    codes: top.map((t) => t.code),
  };
}
