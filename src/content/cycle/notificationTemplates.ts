/**
 * Cycle notification templates — single source for on-device reminders and
 * the server `notification_content` table (seeded by
 * scripts/generate-cycle-content-seed.mjs).
 * CLINICAL REVIEW REQUIRED. Every date is an estimate from recorded cycle data.
 *
 * Placeholders: {next_period} (short date), {symptoms} (recurring Premenstrual Syndrome symptoms).
 * `privateBody` is the neutral lock-screen copy used unless the user allows
 * sensitive previews.
 */

import type { CyclePhase } from '@/lib/cycle/engine';

export type NotificationAnchor =
  | 'next_period_start'
  | 'cycle_start'
  | 'fertile_start'
  | 'ovulation'
  /** Current cycle start + estimated period length − 1. */
  | 'estimated_period_end'
  /** Same, but only while a period is in progress with no end date logged. */
  | 'open_period_estimated_end';

export type NotificationCategory =
  | 'period_approaching'
  | 'period_started'
  | 'period_logging'
  | 'hygiene'
  | 'pms_preparation'
  | 'pms_management'
  | 'follicular'
  | 'ovulation'
  | 'fertility_awareness'
  | 'nutrition'
  | 'exercise'
  | 'sleep_wellbeing'
  | 'sexual_health'
  | 'pregnancy_awareness'
  | 'delayed_period'
  | 'health_alerts';

export type NotificationTemplate = {
  key: string;
  category: NotificationCategory;
  anchor: NotificationAnchor;
  offsetDays: number;
  title: string;
  body: string;
  privateBody: string;
  href: string;
  /** Educational templates are skipped in "important only" mode. */
  educational: boolean;
  requiresPmsHistory?: boolean;
};

export const PRIVATE_TITLE = 'Nneka';

export const CYCLE_NOTIFICATION_TEMPLATES: NotificationTemplate[] = [
  {
    key: 'period_approaching_2d',
    category: 'period_approaching',
    anchor: 'next_period_start',
    offsetDays: -2,
    title: 'Your period may start soon',
    body: 'Your next period is estimated around {next_period}. Keep pads or your usual products handy. Dates are estimates.',
    privateBody: 'You have a cycle reminder in Nneka.',
    href: '/cycle',
    educational: false,
  },
  {
    key: 'period_logging_due',
    category: 'period_logging',
    anchor: 'next_period_start',
    offsetDays: 0,
    title: 'Has your period started?',
    body: 'Update your period date so your predictions stay accurate.',
    privateBody: 'Tap to update your Nneka calendar.',
    href: '/cycle/log-period',
    educational: false,
  },
  {
    key: 'delayed_period_3d',
    category: 'delayed_period',
    anchor: 'next_period_start',
    offsetDays: 3,
    title: 'Period not logged yet',
    body: 'Cycles can vary. If your period has not started, see guidance on late periods and when to consider a pregnancy test.',
    privateBody: 'You have a cycle update in Nneka.',
    href: '/cycle/delayed',
    educational: false,
  },
  {
    key: 'period_end_check',
    category: 'period_logging',
    anchor: 'open_period_estimated_end',
    offsetDays: 2,
    title: 'Has your period ended?',
    body: 'Log the end date to improve your period-length estimate.',
    privateBody: 'Tap to update your Nneka calendar.',
    href: '/cycle/log-period',
    educational: false,
  },
  {
    key: 'pms_preparation_5d',
    category: 'pms_preparation',
    anchor: 'next_period_start',
    offsetDays: -5,
    title: 'Preparing for possible Premenstrual Syndrome',
    body: 'You previously experienced {symptoms} before recent periods. Your next period may be approaching — here are ways to manage these symptoms.',
    privateBody: 'Your personalised wellbeing tips are ready.',
    href: '/cycle/symptoms',
    educational: false,
    requiresPmsHistory: true,
  },
  {
    key: 'hygiene_day2',
    category: 'hygiene',
    anchor: 'cycle_start',
    offsetDays: 1,
    title: 'Managing cramps and hygiene',
    body: 'Warmth, gentle movement and regular product changes can help. Open for tips.',
    privateBody: 'Your daily health tip is ready.',
    href: '/cycle/body-week',
    educational: true,
  },
  {
    key: 'nutrition_day4',
    category: 'nutrition',
    anchor: 'cycle_start',
    offsetDays: 3,
    title: 'Recovery and nutrition',
    body: 'Beans, ugu and fish help replace iron after your period.',
    privateBody: 'Your daily health tip is ready.',
    href: '/cycle/body-week',
    educational: true,
  },
  {
    key: 'follicular_start',
    category: 'follicular',
    anchor: 'estimated_period_end',
    offsetDays: 2,
    title: 'Energy and hormones this week',
    body: 'Oestrogen is rising — many people feel more energetic. See what is happening in your body.',
    privateBody: 'Your weekly body insights are ready.',
    href: '/cycle/body-week',
    educational: true,
  },
  {
    key: 'fertility_awareness_pre',
    category: 'fertility_awareness',
    anchor: 'fertile_start',
    offsetDays: -1,
    title: 'Fertility awareness',
    body: 'Your estimated fertile window is approaching. Calendar estimates are not contraception.',
    privateBody: 'Your weekly body insights are ready.',
    href: '/cycle/learn/fertility-awareness',
    educational: true,
  },
  {
    key: 'ovulation_approaching_1d',
    category: 'ovulation',
    anchor: 'ovulation',
    offsetDays: -1,
    title: 'Ovulation expected tomorrow',
    body: 'Your estimated ovulation day is tomorrow. You may notice clearer, stretchy discharge. Calendar estimates are not contraception.',
    privateBody: 'You have a cycle update in Nneka.',
    href: '/cycle/learn/ovulation-cervical-mucus',
    educational: false,
  },
  {
    key: 'ovulation_day',
    category: 'ovulation',
    anchor: 'ovulation',
    offsetDays: 0,
    title: 'Understanding ovulation',
    body: 'Ovulation may be happening around now (estimate). Learn about cervical mucus changes.',
    privateBody: 'Your weekly body insights are ready.',
    href: '/cycle/learn/ovulation-cervical-mucus',
    educational: true,
  },
  {
    key: 'luteal_wellbeing',
    category: 'sleep_wellbeing',
    anchor: 'ovulation',
    offsetDays: 3,
    title: 'Progesterone and wellbeing',
    body: 'Progesterone is rising. Protect your sleep and notice how you feel.',
    privateBody: 'Your daily health tip is ready.',
    href: '/cycle/body-week',
    educational: true,
  },
  {
    key: 'pms_management_3d',
    category: 'pms_management',
    anchor: 'next_period_start',
    offsetDays: -3,
    title: 'Mood, sleep and symptoms',
    body: 'Late luteal phase tips for bloating, mood and sleep.',
    privateBody: 'Your daily health tip is ready.',
    href: '/cycle/symptoms',
    educational: true,
  },
  {
    key: 'period_products_1d',
    category: 'period_approaching',
    anchor: 'next_period_start',
    offsetDays: -1,
    title: 'Prepare your menstrual products',
    body: 'Your period is estimated soon. Pack a pad or your usual products.',
    privateBody: 'You have a cycle reminder in Nneka.',
    href: '/cycle',
    educational: true,
  },
];

/** Category used for daily tips in each phase. */
export const DAILY_TIP_CATEGORY: Record<CyclePhase, NotificationCategory> = {
  menstrual: 'hygiene',
  follicular: 'follicular',
  ovulatory: 'fertility_awareness',
  luteal: 'sleep_wellbeing',
};

export const DAILY_TIP_TITLE = 'Your daily cycle tip';
export const DAILY_TIP_PRIVATE_BODY = 'Your daily health tip is ready.';

/**
 * Day-by-day "what to expect" and self-care tip for each day of a period.
 * Mirrored in public.plan_cycle_notifications — change both together.
 * CLINICAL REVIEW REQUIRED.
 */
export const PERIOD_DAY_EXPECTATIONS: readonly { expect: string; tip: string }[] = [
  {
    expect: 'Flow may start light or heavy with lower belly cramps or fatigue.',
    tip: 'Use warmth on your lower belly, drink water and change pads regularly.',
  },
  {
    expect: 'Flow and cramps are often at their heaviest today.',
    tip: 'Rest when you can, stay hydrated and eat iron-rich foods like beans or leafy greens.',
  },
  {
    expect: 'Flow often begins to ease and cramps may feel milder.',
    tip: 'Gentle stretching or a short walk can ease stiffness and lift your mood.',
  },
  {
    expect: 'Flow is usually lighter and energy may start returning.',
    tip: 'Pair iron-rich meals with vitamin C like orange or lime to support recovery.',
  },
  {
    expect: 'Flow is typically tapering off to light bleeding or spotting.',
    tip: 'Keep up hydration and log when your bleeding stops to refine predictions.',
  },
  {
    expect: 'Light spotting or the final day of your period is common.',
    tip: 'Wear breathable cotton underwear and log your end date once bleeding finishes.',
  },
  {
    expect: 'Your period is usually wrapping up; check in if bleeding stays heavy.',
    tip: 'If bleeding lasts beyond 7 days or feels unusually heavy, consider speaking with a clinician.',
  },
];

export function periodDayExpectation(cycleDay: number): { expect: string; tip: string } {
  const index = Math.max(0, Math.min(cycleDay - 1, PERIOD_DAY_EXPECTATIONS.length - 1));
  return PERIOD_DAY_EXPECTATIONS[index]!;
}

/**
 * Daily summary copy ("daily_summary" mode). Mirrored word-for-word in
 * public.plan_cycle_notifications — change both together.
 * CLINICAL REVIEW REQUIRED.
 */
export const DAILY_SUMMARY_COPY = {
  privateBody: 'Your daily cycle update is ready.',
  lateTitle: 'Period {n} late',
  lateBody:
    'It was expected on {next_period}. Cycles vary; if you have had unprotected sex, a pregnancy test can tell you more.',
  dueTitle: 'Period expected today',
  dueBody: 'Has it started? Log it so your calendar stays accurate.',
  menstrualTitle: 'Period day {cycle_day}',
  menstrualBody: 'Expected to end around {period_end}. Next period around {next_period}.',
  ovulationTitle: 'Ovulation day (estimate)',
  fertileTitle: 'Fertile window (estimate)',
  fertileBody: 'Next period in {next_in} ({next_period}). Calendar estimates are not contraception.',
  ovulationIn: 'Ovulation in {ovulation_in}.',
  beforeFertileTitle: 'Cycle day {cycle_day}',
  beforeFertileBody:
    'Fertile window in {fertile_in}, ovulation in {ovulation_in}, next period in {next_in} ({next_period}).',
  lutealTitle: 'Next period in {next_in}',
  lutealBody: 'Around {next_period}.',
  logFlow: 'Log your flow today.',
  logFeeling: 'Log how you feel today.',
  logLate: 'Tap to log today.',
} as const;

export const DAILY_LOG_NUDGE = {
  title: 'How are you feeling today?',
  body: 'Take a minute to log your flow, mood and symptoms.',
  privateBody: 'Tap to update your Nneka log.',
  time: '19:00',
} as const;

/** "1 day" / "3 days". */
export function dayCount(n: number): string {
  return `${n} day${n === 1 ? '' : 's'}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-04-23" → "23 Apr" (matches the server's to_char(d, 'FMDD Mon')). */
export function shortDate(key: string): string {
  const [, m, d] = key.split('-');
  return `${Number(d)} ${MONTHS[Number(m) - 1] ?? ''}`;
}

export function fillTemplate(text: string, values: { nextPeriod?: string; symptoms?: string }): string {
  return text
    .replace('{next_period}', values.nextPeriod ? shortDate(values.nextPeriod) : 'soon')
    .replace('{symptoms}', values.symptoms || 'some symptoms');
}
