/**
 * Pregnancy awareness from the private sexual-activity log.
 * Educational: suggests when a pregnancy test is most informative. Never
 * diagnoses pregnancy and never labels any day as "safe".
 * CLINICAL REVIEW REQUIRED.
 */

import { addDaysKey, compareKeys, diffDays } from './dates';
import type { CyclePrediction } from './engine';

export type SexualActivityDetails = {
  protection?: 'protected' | 'unprotected' | 'unsure';
  condom_used?: boolean;
  contraception_method?: string | null;
  emergency_contraception?: boolean;
  pregnancy_intention?: 'trying' | 'avoiding' | 'unsure' | 'prefer_not_to_say' | null;
  notes?: string | null;
};

export type SexualActivityEntry = {
  id: string;
  activity_date: string;
  details: SexualActivityDetails;
};

export type PregnancyAwareness = {
  /** Any intercourse since the last period start (any protection level). */
  activeSinceLastPeriod: boolean;
  /** Unprotected or unsure-protection intercourse since the last period. */
  unprotectedSinceLastPeriod: boolean;
  latestUnprotectedDate: string | null;
  daysSinceUnprotected: number | null;
  /** Earliest date a home test is likely to be informative. */
  suggestedTestDate: string | null;
  /** Unprotected sex within the last 5 days (emergency contraception information). */
  withinEmergencyContraceptionWindow: boolean;
};

export function assessPregnancyAwareness(input: {
  entries: SexualActivityEntry[];
  lastPeriodStart: string | null;
  prediction: CyclePrediction | null;
  today: string;
}): PregnancyAwareness {
  const since = input.lastPeriodStart;
  const relevant = input.entries.filter(
    (e) => !since || compareKeys(e.activity_date, since) >= 0
  );
  const unprotected = relevant
    .filter((e) => e.details.protection !== 'protected')
    .sort((a, b) => compareKeys(b.activity_date, a.activity_date));

  const latestUnprotectedDate = unprotected[0]?.activity_date ?? null;
  const daysSinceUnprotected = latestUnprotectedDate
    ? diffDays(latestUnprotectedDate, input.today)
    : null;

  let suggestedTestDate: string | null = null;
  if (latestUnprotectedDate) {
    const threeWeeksAfter = addDaysKey(latestUnprotectedDate, 21);
    const due = input.prediction?.nextPeriodStart ?? threeWeeksAfter;
    // Whichever comes first is when a test becomes informative.
    suggestedTestDate = compareKeys(due, threeWeeksAfter) <= 0 ? due : threeWeeksAfter;
  }

  return {
    activeSinceLastPeriod: relevant.length > 0,
    unprotectedSinceLastPeriod: unprotected.length > 0,
    latestUnprotectedDate,
    daysSinceUnprotected,
    suggestedTestDate,
    withinEmergencyContraceptionWindow:
      daysSinceUnprotected != null && daysSinceUnprotected >= 0 && daysSinceUnprotected <= 5,
  };
}

export type SexualRiskSeverity = 'danger' | 'warning' | 'info';

export type SexualRiskItem = {
  code:
    | 'fertile_window_unprotected'
    | 'emergency_contraception_window'
    | 'delayed_period_pregnancy_test'
    | 'unprotected_pregnancy_chance'
    | 'sti_barrier_note';
  severity: SexualRiskSeverity;
  title: string;
  body: string;
};

export type SexualActivityRiskResult = {
  items: SexualRiskItem[];
  suggestedTestDate: string | null;
  hasDanger: boolean;
};

/**
 * Educational risk/awareness notices for a single day's sexual activity log.
 * CLINICAL REVIEW REQUIRED — informational only; never diagnoses pregnancy or STIs.
 */
export function assessSexualActivityRisks(input: {
  date: string;
  today: string;
  protection: NonNullable<SexualActivityDetails['protection']>;
  method: string | null;
  emergencyContraception: boolean;
  calendarKind?: 'period_recorded' | 'period_estimated' | 'fertile_estimated' | 'ovulation_estimated' | null;
  isPeriodDelayed: boolean;
  prediction: CyclePrediction | null;
}): SexualActivityRiskResult {
  const items: SexualRiskItem[] = [];
  const unprotectedOrUnsure = input.protection !== 'protected';
  const daysSince = diffDays(input.date, input.today);
  const inFertileOrOvulation =
    input.calendarKind === 'fertile_estimated' || input.calendarKind === 'ovulation_estimated';

  let suggestedTestDate: string | null = null;
  if (unprotectedOrUnsure) {
    const threeWeeksAfter = addDaysKey(input.date, 21);
    const due = input.prediction?.nextPeriodStart ?? threeWeeksAfter;
    suggestedTestDate = compareKeys(due, threeWeeksAfter) <= 0 ? due : threeWeeksAfter;
  }

  if (unprotectedOrUnsure && input.isPeriodDelayed) {
    items.push({
      code: 'delayed_period_pregnancy_test',
      severity: 'danger',
      title: 'Delayed period after unprotected sex',
      body: 'Because your period is delayed and protection was not used or unsure, consider taking a home pregnancy test and speaking with a healthcare provider if you have pain or unusual bleeding.',
    });
  }

  if (unprotectedOrUnsure && inFertileOrOvulation) {
    items.push({
      code: 'fertile_window_unprotected',
      severity: 'danger',
      title: 'Higher pregnancy chance (estimated fertile days)',
      body: 'This day falls within your estimated fertile window or ovulation day. Unprotected sex during this window carries a higher chance of pregnancy.',
    });
  } else if (unprotectedOrUnsure) {
    items.push({
      code: 'unprotected_pregnancy_chance',
      severity: 'warning',
      title: 'Possible pregnancy chance',
      body: 'Unprotected or unsure-protection sex can still lead to pregnancy on any day of a cycle, because ovulation timing can shift.',
    });
  }

  if (unprotectedOrUnsure && !input.emergencyContraception && daysSince >= 0 && daysSince <= 5) {
    items.push({
      code: 'emergency_contraception_window',
      severity: 'danger',
      title: 'Emergency contraception window',
      body: 'Emergency contraception is most effective the sooner it is taken (typically within 3 to 5 days after unprotected sex). Speak with a pharmacist or clinician promptly if you want to avoid pregnancy.',
    });
  }

  if (input.method !== 'Condom') {
    items.push({
      code: 'sti_barrier_note',
      severity: 'info',
      title: 'STI protection reminder',
      body: 'Only barrier methods like condoms help reduce the risk of sexually transmitted infections (STIs). Seek care if you notice unusual discharge, pelvic pain, sores, or fever.',
    });
  }

  return {
    items,
    suggestedTestDate,
    hasDanger: items.some((i) => i.severity === 'danger'),
  };
}
