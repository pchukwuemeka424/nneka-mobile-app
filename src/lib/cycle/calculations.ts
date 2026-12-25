/**
 * Legacy cycle helpers kept for compatibility.
 * Predictions now live in `engine.ts`; "safe day" estimates were removed because
 * calendar methods cannot reliably identify days without pregnancy risk.
 *
 * CLINICAL REVIEW REQUIRED — not contraception, not a diagnostic tool.
 */

import { format, isValid, parseISO, startOfDay } from 'date-fns';

import { LUTEAL_DAYS } from './engine';

export const CYCLE_LENGTH_MIN = 21;
export const CYCLE_LENGTH_MAX = 45;
export const PERIOD_LENGTH_MIN = 2;
export const PERIOD_LENGTH_MAX = 10;

const DEFAULT_CYCLE_LENGTH = 28;
const DEFAULT_PERIOD_LENGTH = 5;

export function parseCycleDate(value: string | Date): Date | null {
  if (value instanceof Date) {
    return isValid(value) ? startOfDay(value) : null;
  }
  const parsed = parseISO(value);
  return isValid(parsed) ? startOfDay(parsed) : null;
}

export function toDateKey(value: string | Date): string | null {
  const date = parseCycleDate(value);
  return date ? format(date, 'yyyy-MM-dd') : null;
}

export function clampCycleLength(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_CYCLE_LENGTH;
  return Math.min(CYCLE_LENGTH_MAX, Math.max(CYCLE_LENGTH_MIN, Math.round(value)));
}

export function clampPeriodLength(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_PERIOD_LENGTH;
  return Math.min(PERIOD_LENGTH_MAX, Math.max(PERIOD_LENGTH_MIN, Math.round(value)));
}

/** Day-of-cycle (1-based) for estimated ovulation. */
export function ovulationDayOfCycle(cycleLength: number): number {
  return clampCycleLength(cycleLength) - LUTEAL_DAYS;
}
