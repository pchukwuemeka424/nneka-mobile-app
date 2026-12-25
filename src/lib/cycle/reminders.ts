/**
 * Pure planner for on-device cycle reminders (used when server push is not
 * registered for this device). Rebuilt from scratch on every prediction change
 * so corrected dates always cancel obsolete reminders.
 *
 * Mirrors `public.plan_cycle_notifications` on the server: same templates,
 * anchors, filters and one-per-day rule.
 */

import {
  CYCLE_NOTIFICATION_TEMPLATES,
  DAILY_LOG_NUDGE,
  DAILY_TIP_PRIVATE_BODY,
  DAILY_TIP_TITLE,
  PRIVATE_TITLE,
  fillTemplate,
  type NotificationAnchor,
  type NotificationCategory,
} from '@/content/cycle/notificationTemplates';

import { buildDailyCycleSummary, isFreeCycleDay } from './dailySummary';
import { addDaysKey, compareKeys, zonedTimeToUtc } from './dates';
import type { CyclePrediction } from './engine';

/** Anchored templates that still take the morning slot in daily_summary mode. */
const SUMMARY_MODE_TEMPLATES: ReadonlySet<string> = new Set([
  'period_approaching_2d',
  'ovulation_approaching_1d',
  'period_end_check',
  'pms_preparation_5d',
]);
const SUMMARY_DAYS = 14;

export type ReminderCategory = NotificationCategory;

export const IMPORTANT_CATEGORIES: ReadonlySet<ReminderCategory> = new Set([
  'period_approaching',
  'period_started',
  'period_logging',
  'delayed_period',
  'health_alerts',
  'pregnancy_awareness',
]);

export const REMINDER_CATEGORY_LABELS: Record<ReminderCategory, string> = {
  period_approaching: 'Period approaching',
  period_started: 'Period started',
  period_logging: 'Period logging reminders',
  hygiene: 'Menstrual hygiene tips',
  pms_preparation: 'PMS preparation',
  pms_management: 'PMS symptom management',
  follicular: 'Follicular phase education',
  ovulation: 'Ovulation education',
  fertility_awareness: 'Fertility awareness',
  nutrition: 'Nutrition and hydration',
  exercise: 'Exercise and fitness',
  sleep_wellbeing: 'Sleep and emotional wellbeing',
  sexual_health: 'Sexual health education',
  pregnancy_awareness: 'Pregnancy awareness',
  delayed_period: 'Delayed period guidance',
  health_alerts: 'Menstrual health alerts',
};

export type ReminderPrefs = {
  enabled: boolean;
  mode: 'daily_summary' | 'daily_tips' | 'phase_based' | 'important_only';
  categories: string[];
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
  pausedUntil: string | null;
  sendTime: string;
  showSensitivePreviews: boolean;
  timezone: string;
};

export type PlannedReminder = {
  key: string;
  category: ReminderCategory;
  date: string;
  fireAt: Date;
  title: string;
  body: string;
  href: string;
};

type Candidate = {
  key: string;
  category: ReminderCategory;
  date: string;
  title: string;
  body: string;
  privateBody: string;
  href: string;
  educational: boolean;
  /** Daily summaries are opted into by the mode itself, not by category. */
  summary?: boolean;
};

function timeToMinutes(t: string): number {
  const [h = '0', m = '0'] = t.split(':');
  return Number(h) * 60 + Number(m);
}

function minutesToTime(min: number): string {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Shift a send time out of quiet hours (supports windows that cross midnight). */
export function adjustForQuietHours(sendTime: string, start: string | null, end: string | null): string {
  if (!start || !end) return sendTime;
  const t = timeToMinutes(sendTime);
  const s = timeToMinutes(start);
  const e = timeToMinutes(end);
  if (s === e) return sendTime;
  const inQuiet = s < e ? t >= s && t < e : t >= s || t < e;
  return inQuiet ? minutesToTime(e) : sendTime;
}

function anchorDate(
  anchor: NotificationAnchor,
  p: CyclePrediction,
  periodInProgressSince: string | null | undefined
): string | null {
  switch (anchor) {
    case 'next_period_start':
      return p.nextPeriodStart;
    case 'cycle_start':
      return p.basedOnCycleStart;
    case 'fertile_start':
      return p.fertileStart;
    case 'ovulation':
      return p.ovulationDate;
    case 'estimated_period_end':
      return addDaysKey(p.basedOnCycleStart, p.periodLength - 1);
    case 'open_period_estimated_end':
      return periodInProgressSince ? addDaysKey(periodInProgressSince, p.periodLength - 1) : null;
  }
}

export function planCycleReminders(input: {
  prediction: CyclePrediction | null;
  today: string;
  prefs: ReminderPrefs;
  periodInProgressSince?: string | null;
  recurringPmsLabels?: string[];
  /** Daily tip for a date (daily_tips mode only). */
  dailyTip?: (date: string) => { category: ReminderCategory; body: string } | null;
  /** Dates that already have a daily log (no evening nudge). */
  loggedDates?: ReadonlySet<string>;
  /** Recorded end of the current period, for the daily summary. */
  latestPeriodEnd?: string | null;
  now?: Date;
  horizonDays?: number;
}): PlannedReminder[] {
  const { prediction, prefs } = input;
  if (!prefs.enabled || !prediction) return [];
  const now = input.now ?? new Date();
  const horizonEnd = addDaysKey(input.today, input.horizonDays ?? 45);
  const enabledCategories = new Set(prefs.categories);
  const pmsLabels = input.recurringPmsLabels ?? [];
  const symptoms = pmsLabels.slice(0, 3).join(', ').toLowerCase();
  const summaryMode = prefs.mode === 'daily_summary';

  const candidates: Candidate[] = [];
  for (const t of CYCLE_NOTIFICATION_TEMPLATES) {
    if (summaryMode && !SUMMARY_MODE_TEMPLATES.has(t.key)) continue;
    if (t.requiresPmsHistory && pmsLabels.length === 0) continue;
    const base = anchorDate(t.anchor, prediction, input.periodInProgressSince);
    if (!base) continue;
    candidates.push({
      key: t.key,
      category: t.category,
      date: addDaysKey(base, t.offsetDays),
      title: t.title,
      body: fillTemplate(t.body, { nextPeriod: prediction.nextPeriodStart, symptoms }),
      privateBody: t.privateBody,
      href: t.href,
      educational: t.educational,
    });
  }

  if (prefs.mode === 'daily_tips' && input.dailyTip) {
    const days = Math.min(input.horizonDays ?? 45, 14);
    for (let i = 0; i < days; i++) {
      const date = addDaysKey(input.today, i);
      const tip = input.dailyTip(date);
      if (!tip) continue;
      candidates.push({
        key: 'daily_tip',
        category: tip.category,
        date,
        title: DAILY_TIP_TITLE,
        body: tip.body,
        privateBody: DAILY_TIP_PRIVATE_BODY,
        href: '/cycle/body-week',
        educational: true,
      });
    }
  }

  if (summaryMode) {
    for (let i = 0; i < SUMMARY_DAYS; i++) {
      const date = addDaysKey(input.today, i);
      if (isFreeCycleDay({ prediction, date, latestPeriodEnd: input.latestPeriodEnd })) continue;
      const s = buildDailyCycleSummary({ prediction, date, latestPeriodEnd: input.latestPeriodEnd });
      if (!s) continue;
      candidates.push({
        key: 'daily_summary',
        category: s.category,
        date,
        title: s.title,
        body: s.body,
        privateBody: s.privateBody,
        href: s.href,
        educational: false,
        summary: true,
      });
    }
  }

  const sendTime = adjustForQuietHours(prefs.sendTime, prefs.quietHoursStart, prefs.quietHoursEnd);
  const pausedUntil = prefs.pausedUntil ? new Date(prefs.pausedUntil) : null;
  const planned: PlannedReminder[] = [];
  const isAllowedAt = (fireAt: Date) =>
    fireAt.getTime() > now.getTime() && !(pausedUntil && fireAt.getTime() < pausedUntil.getTime());

  for (const c of candidates) {
    if (!c.summary && !enabledCategories.has(c.category)) continue;
    if (c.educational && prefs.mode === 'important_only') continue;
    if (compareKeys(c.date, input.today) < 0 || compareKeys(c.date, horizonEnd) > 0) continue;
    const fireAt = zonedTimeToUtc(c.date, sendTime, prefs.timezone);
    if (!isAllowedAt(fireAt)) continue;
    planned.push({
      key: `${c.key}:${c.date}`,
      category: c.category,
      date: c.date,
      fireAt,
      title: prefs.showSensitivePreviews ? c.title : PRIVATE_TITLE,
      body: prefs.showSensitivePreviews ? c.body : c.privateBody,
      href: c.href,
    });
  }

  // One morning notification per day at most. Important categories win, the
  // stable sort keeps template order, and daily summaries only fill free days.
  const priority = (r: PlannedReminder) =>
    r.key.startsWith('daily_summary:') ? 2 : IMPORTANT_CATEGORIES.has(r.category) ? 0 : 1;
  const byDay = new Map<string, PlannedReminder>();
  for (const r of planned.sort((a, b) => priority(a) - priority(b))) {
    if (!byDay.has(r.date)) byDay.set(r.date, r);
  }
  const result = Array.from(byDay.values());

  // Evening nudge to fill in the daily log, skipped when the slot is in quiet hours.
  const nudgeTime = DAILY_LOG_NUDGE.time;
  const nudgeAllowed =
    summaryMode &&
    adjustForQuietHours(nudgeTime, prefs.quietHoursStart, prefs.quietHoursEnd) === nudgeTime;
  if (nudgeAllowed) {
    for (let i = 0; i < SUMMARY_DAYS; i++) {
      const date = addDaysKey(input.today, i);
      if (isFreeCycleDay({ prediction, date, latestPeriodEnd: input.latestPeriodEnd })) continue;
      if (input.loggedDates?.has(date)) continue;
      const fireAt = zonedTimeToUtc(date, nudgeTime, prefs.timezone);
      if (!isAllowedAt(fireAt)) continue;
      result.push({
        key: `daily_log_nudge:${date}`,
        category: 'period_logging',
        date,
        fireAt,
        title: prefs.showSensitivePreviews ? DAILY_LOG_NUDGE.title : PRIVATE_TITLE,
        body: prefs.showSensitivePreviews ? DAILY_LOG_NUDGE.body : DAILY_LOG_NUDGE.privateBody,
        href: `/cycle/day/${date}`,
      });
    }
  }

  return result.sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime());
}
