/**
 * Morning cycle summary for one day: phase, countdowns, delay status, a
 * self-care tip and a log reminder. Pure; mirrored by the server planner.
 * CLINICAL REVIEW REQUIRED. Every date is an estimate.
 */

import { BODY_THIS_WEEK, LATE_PERIOD_WEEK, dailyTipFor } from '@/content/cycle/bodyThisWeek';
import {
  DAILY_SUMMARY_COPY as T,
  dayCount,
  periodDayExpectation,
  shortDate,
  type NotificationCategory,
} from '@/content/cycle/notificationTemplates';

import { addDaysKey, compareKeys, diffDays } from './dates';
import { phaseForDate, type CyclePrediction } from './engine';

/**
 * True for non-event ("free") calendar days that should be excluded from
 * scheduled push notifications: days outside the period, ovulation window
 * (1 day before & ovulation day), 2-days-before-next-period alert, and
 * period-due/late days.
 */
export function isFreeCycleDay(input: {
  prediction: CyclePrediction;
  date: string;
  latestPeriodEnd?: string | null;
}): boolean {
  const p = input.prediction;
  const info = phaseForDate(p, input.date, input.latestPeriodEnd ?? null);
  if (!info) return true;
  if (info.isLate || info.daysUntilNextPeriod === 0 || info.daysUntilNextPeriod === 2) return false;
  if (info.phase === 'menstrual') return false;
  const dayBeforeOvulation = addDaysKey(p.ovulationDate, -1);
  if (input.date === dayBeforeOvulation || input.date === p.ovulationDate) return false;
  return true;
}

export type DailySummary = {
  title: string;
  body: string;
  privateBody: string;
  category: NotificationCategory;
  href: string;
};

function fill(text: string, values: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
}

export function buildDailyCycleSummary(input: {
  prediction: CyclePrediction;
  date: string;
  /** Recorded end of the current period, when logged. */
  latestPeriodEnd?: string | null;
}): DailySummary | null {
  const p = input.prediction;
  const date = input.date;
  const info = phaseForDate(p, date, input.latestPeriodEnd ?? null);
  if (!info) return null;

  const periodEnd = input.latestPeriodEnd ?? addDaysKey(p.basedOnCycleStart, p.periodLength - 1);
  const values: Record<string, string> = {
    n: dayCount(info.daysLate),
    cycle_day: String(info.cycleDay),
    next_period: shortDate(p.nextPeriodStart),
    period_end: shortDate(periodEnd),
    next_in: dayCount(info.daysUntilNextPeriod),
    fertile_in: dayCount(Math.max(0, diffDays(date, p.fertileStart))),
    ovulation_in: dayCount(Math.max(0, diffDays(date, p.ovulationDate))),
  };

  let tip = info.isLate || !info.phase
    ? dailyTipFor(LATE_PERIOD_WEEK, info.cycleDay)
    : dailyTipFor(BODY_THIS_WEEK[info.phase], info.cycleDay);

  let title: string;
  let lead: string;
  let action: string = T.logFeeling;
  let category: NotificationCategory;

  if (info.isLate) {
    title = fill(T.lateTitle, values);
    lead = fill(T.lateBody, values);
    action = T.logLate;
    category = 'delayed_period';
  } else if (info.daysUntilNextPeriod === 0) {
    title = T.dueTitle;
    lead = T.dueBody;
    action = '';
    category = 'period_logging';
  } else if (info.phase === 'menstrual') {
    const dayInfo = periodDayExpectation(info.cycleDay);
    title = fill(T.menstrualTitle, values);
    lead = dayInfo.expect;
    tip = dayInfo.tip;
    action = T.logFlow;
    category = 'hygiene';
  } else if (compareKeys(date, p.fertileStart) < 0) {
    title = fill(T.beforeFertileTitle, values);
    lead = fill(T.beforeFertileBody, values);
    category = 'follicular';
  } else if (compareKeys(date, p.fertileEnd) <= 0 || info.phase === 'ovulatory') {
    title = date === p.ovulationDate ? T.ovulationTitle : T.fertileTitle;
    const ovulationAhead = compareKeys(date, p.ovulationDate) < 0;
    lead = `${ovulationAhead ? `${fill(T.ovulationIn, values)} ` : ''}${fill(T.fertileBody, values)}`;
    category = 'fertility_awareness';
  } else {
    title = fill(T.lutealTitle, values);
    lead = fill(T.lutealBody, values);
    category = info.daysUntilNextPeriod <= 3 ? 'period_approaching' : 'sleep_wellbeing';
  }

  const body = [lead, `Tip: ${tip}`, action].filter(Boolean).join(' ');
  return { title, body, privateBody: T.privateBody, category, href: '/cycle' };
}
