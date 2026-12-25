/**
 * Pregnancy dating helpers.
 * Uses Naegele-style dating from LMP (EDD = LMP + 280 days)
 * or a clinician/user-provided estimated due date.
 *
 * Educational / operational utility — not a diagnostic tool.
 */

import {
  addDays,
  differenceInCalendarDays,
  format,
  isValid,
  parseISO,
  startOfDay,
} from 'date-fns';

export type DatingMethod = 'lmp' | 'edd' | 'ultrasound';

export type PregnancySnapshot = {
  gestationalAgeDays: number;
  gestationalAgeWeeks: number;
  gestationalAgeWeekRemainderDays: number;
  trimester: 1 | 2 | 3;
  estimatedDueDate: Date;
  daysRemaining: number;
  progress: number;
  label: string;
  isPostTerm: boolean;
  isValid: boolean;
};

const FULL_TERM_DAYS = 280;
const POST_TERM_DAYS = 294;

export function parseDateInput(value: string | Date): Date | null {
  if (value instanceof Date) {
    return isValid(value) ? startOfDay(value) : null;
  }
  const parsed = parseISO(value);
  return isValid(parsed) ? startOfDay(parsed) : null;
}

/** EDD from LMP using Naegele's rule (LMP + 280 days). */
export function eddFromLmp(lmp: string | Date): Date | null {
  const date = parseDateInput(lmp);
  if (!date) return null;
  return addDays(date, FULL_TERM_DAYS);
}

/** Conception-style LMP estimate from a known EDD. */
export function lmpFromEdd(edd: string | Date): Date | null {
  const date = parseDateInput(edd);
  if (!date) return null;
  return addDays(date, -FULL_TERM_DAYS);
}

export function resolveEstimatedDueDate(input: {
  datingMethod: DatingMethod;
  lastMenstrualPeriod?: string | Date | null;
  estimatedDueDate?: string | Date | null;
}): Date | null {
  if (input.datingMethod === 'lmp') {
    if (!input.lastMenstrualPeriod) return null;
    return eddFromLmp(input.lastMenstrualPeriod);
  }
  if (!input.estimatedDueDate) return null;
  return parseDateInput(input.estimatedDueDate);
}

export function trimesterFromWeeks(weeks: number): 1 | 2 | 3 {
  if (weeks < 14) return 1;
  if (weeks < 28) return 2;
  return 3;
}

export function computePregnancySnapshot(
  estimatedDueDate: string | Date,
  now: Date = new Date()
): PregnancySnapshot {
  const edd = parseDateInput(estimatedDueDate);
  const today = startOfDay(now);

  if (!edd) {
    return {
      gestationalAgeDays: 0,
      gestationalAgeWeeks: 0,
      gestationalAgeWeekRemainderDays: 0,
      trimester: 1,
      estimatedDueDate: today,
      daysRemaining: 0,
      progress: 0,
      label: 'Unavailable',
      isPostTerm: false,
      isValid: false,
    };
  }

  const gestationalAgeDays = Math.max(
    0,
    FULL_TERM_DAYS - differenceInCalendarDays(edd, today)
  );
  const gestationalAgeWeeks = Math.floor(gestationalAgeDays / 7);
  const gestationalAgeWeekRemainderDays = gestationalAgeDays % 7;
  const daysRemaining = differenceInCalendarDays(edd, today);
  const progress = Math.min(1, Math.max(0, gestationalAgeDays / FULL_TERM_DAYS));

  return {
    gestationalAgeDays,
    gestationalAgeWeeks,
    gestationalAgeWeekRemainderDays,
    trimester: trimesterFromWeeks(gestationalAgeWeeks),
    estimatedDueDate: edd,
    daysRemaining,
    progress,
    label: formatGestationalAge(gestationalAgeWeeks, gestationalAgeWeekRemainderDays),
    isPostTerm: gestationalAgeDays >= POST_TERM_DAYS,
    isValid: true,
  };
}

export function formatDueDate(date: string | Date): string {
  const parsed = parseDateInput(date);
  if (!parsed) return '—';
  return format(parsed, 'd MMM yyyy');
}

export function clampPregnancyWeek(week: number): number {
  return Math.min(42, Math.max(1, Math.round(week)));
}

/**
 * User-facing week and day of week.
 * Gestational remainder is 0–6 (completed extra days). Screens that say
 * "Week X, Day Y" count the current day of that week as 1–7, so 22+0 shows
 * as Week 22, Day 1 rather than Day 0.
 */
export function pregnancyWeekDayDisplay(
  weeks: number,
  remainderDays: number
): { week: number; day: number } {
  const safeRemainder = ((Math.round(remainderDays) % 7) + 7) % 7;
  return {
    week: Math.max(1, Math.round(weeks)),
    day: safeRemainder + 1,
  };
}

export function formatPregnancyWeekDay(weeks: number, remainderDays: number): string {
  const { week, day } = pregnancyWeekDayDisplay(weeks, remainderDays);
  return `Week ${week}, Day ${day}`;
}

export function formatGestationalAge(weeks: number, remainderDays: number): string {
  const { week, day } = pregnancyWeekDayDisplay(weeks, remainderDays);
  return `${week} ${week === 1 ? 'week' : 'weeks'} ${day} ${day === 1 ? 'day' : 'days'}`;
}
