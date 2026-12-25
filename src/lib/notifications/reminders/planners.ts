/**
 * Pure reminder planners. Each returns the notifications that should be pending
 * on the device right now; the caller cancels and reschedules per kind.
 * CLINICAL REVIEW REQUIRED — reminder copy and timings are educational nudges,
 * not clinical orders, and must be reviewed before release.
 */

import { addDays, differenceInCalendarDays, format, setHours, setMinutes, startOfDay } from 'date-fns';

import type { ChecklistItem } from '@/content/birthPrepDefaults';
import { getDailyExpectation } from '@/content/dailyPregnancyExpectations';
import { getOmugwoDayContent, OMUGWO_TOTAL_DAYS } from '@/content/omugwoDays';
import { getWarmPregnancyMessage } from '@/content/warmPregnancyMessages';
import { computePregnancySnapshot } from '@/lib/pregnancy/calculations';

import type { PlannedNotification } from './types';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Local send time (fractional hours) for each reminder slot. Kinds get distinct
 * slots so a mother never receives a burst of notifications at once.
 */
export const SLOT_HOURS = {
  babyCareToday: 7.5,
  pregnancyDaily: 8,
  pregnancyWeekly: 8,
  omugwo: 8.5,
  anc: 9,
  babyWeekly: 9.5,
  birthPrep: 10,
  pregnancyTimeline: 11,
  babyCareSoon: 12.5,
  warmMessage: 13.5,
  kickCount: 15,
  labourPrep: 16,
  postpartumMood: 18,
  babyCareTomorrow: 18.5,
  checkIn: 19,
} as const;

function at(day: Date, hour: number): Date {
  return setMinutes(setHours(startOfDay(day), Math.floor(hour)), Math.round((hour % 1) * 60));
}

const dayKey = (day: Date) => format(day, 'yyyy-MM-dd');

/** Date-only strings (YYYY-MM-DD) are read at local noon so time zones never shift the day. */
function parseDay(value: string): Date {
  return startOfDay(new Date(value.length === 10 ? `${value}T12:00:00` : value));
}

function future(items: PlannedNotification[], now: Date): PlannedNotification[] {
  return items
    .filter((n) => n.fireAt.getTime() > now.getTime())
    .sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime());
}

/** Day of pregnancy (0-based gestational age in days) → calendar date. */
function gestationalDayToDate(estimatedDueDate: string, gestationalDay: number, now: Date): Date {
  const snapshot = computePregnancySnapshot(estimatedDueDate, now);
  return addDays(startOfDay(now), gestationalDay - snapshot.gestationalAgeDays);
}

// ---------------------------------------------------------------------------

export type AppointmentInput = {
  id: string;
  title: string;
  scheduled_at: string;
  status: string;
  reminder_hours_before: number[];
};

export function planAppointments(input: {
  appointments: AppointmentInput[];
  now: Date;
}): PlannedNotification[] {
  const out: PlannedNotification[] = [];
  for (const appt of input.appointments) {
    if (appt.status !== 'scheduled') continue;
    const visitAt = new Date(appt.scheduled_at).getTime();
    if (!Number.isFinite(visitAt)) continue;
    const when = format(new Date(visitAt), "EEE d MMM 'at' h:mm a");
    for (const hours of appt.reminder_hours_before) {
      out.push({
        key: `appointment:${appt.id}:${hours}`,
        kind: 'appointment',
        fireAt: new Date(visitAt - hours * 60 * 60 * 1000),
        title: 'Antenatal reminder',
        body: `${appt.title} in ${hours} hour${hours === 1 ? '' : 's'}`,
        href: '/care',
        urgent: true,
      });
    }
    out.push(
      {
        key: `appointment:${appt.id}:30m`,
        kind: 'appointment',
        fireAt: new Date(visitAt - 30 * 60 * 1000),
        title: 'Visit in 30 minutes',
        body: `${appt.title} on ${when}`,
        href: '/(tabs)/care',
        urgent: true,
      },
      {
        key: `appointment:${appt.id}:10m`,
        kind: 'appointment',
        fireAt: new Date(visitAt - 10 * 60 * 1000),
        title: 'Appointment in 10 minutes',
        body: `${appt.title} on ${when}`,
        href: '/(tabs)/care',
        urgent: true,
      }
    );
  }
  return future(out, input.now);
}

// ---------------------------------------------------------------------------

export type BabyCareItemInput = {
  id: string;
  label: string;
  due_date: string;
  status: string;
};

export function planBabyCare(input: {
  immunizations: BabyCareItemInput[];
  visits: BabyCareItemInput[];
  now: Date;
}): PlannedNotification[] {
  const out: PlannedNotification[] = [];
  const add = (item: BabyCareItemInput, kind: 'immunization' | 'visit') => {
    if (item.status !== 'upcoming') return;
    const due = parseDay(item.due_date);
    const href = kind === 'immunization' ? '/baby-care/immunizations' : '/baby-care/visits';
    const title = kind === 'immunization' ? 'Immunisation reminder' : 'Clinic visit reminder';
    for (const [lead, when, fireAt] of [
      ['in-3-days', 'in 3 days', at(addDays(due, -3), SLOT_HOURS.babyCareSoon)],
      ['tomorrow', 'tomorrow', at(addDays(due, -1), SLOT_HOURS.babyCareTomorrow)],
      ['today', 'today', at(due, SLOT_HOURS.babyCareToday)],
    ] as const) {
      out.push({
        key: `baby-care:${item.id}:${lead}`,
        kind: 'baby-care',
        fireAt,
        title,
        body: `${item.label} is due ${when}. Confirm with your clinic — reminder, not a medical order.`,
        href,
        urgent: true,
      });
    }
  };
  input.immunizations.forEach((i) => add(i, 'immunization'));
  input.visits.forEach((v) => add(v, 'visit'));
  return future(out, input.now);
}

// ---------------------------------------------------------------------------

export function planPregnancyWeekly(input: {
  estimatedDueDate: string;
  now: Date;
  weeksAhead?: number;
}): PlannedNotification[] {
  const snapshot = computePregnancySnapshot(input.estimatedDueDate, input.now);
  if (!snapshot.isValid) return [];
  const out: PlannedNotification[] = [];
  const weeksAhead = input.weeksAhead ?? 4;
  for (let i = 1; i <= weeksAhead; i += 1) {
    const week = snapshot.gestationalAgeWeeks + i;
    if (week > 42) break;
    const day = gestationalDayToDate(input.estimatedDueDate, week * 7, input.now);
    out.push({
      key: `pregnancy-weekly:${week}`,
      kind: 'pregnancy-weekly',
      fireAt: at(day, SLOT_HOURS.pregnancyWeekly),
      title: `Welcome to week ${week}`,
      body: 'Open Nneka for this week’s pregnancy guidance.',
      href: `/pregnancy/week/${week}`,
    });
  }
  return future(out, input.now);
}

/** Last gestational day reminders are planned for (42 weeks). */
const MAX_GESTATIONAL_DAY = 42 * 7;

/**
 * Daily "what to expect" from the same content as the My Journey daily strip.
 * The first day of each week carries the "Welcome to week N" message, so it
 * replaces the weekly notification rather than doubling up with it.
 */
export function planPregnancyDaily(input: {
  estimatedDueDate: string;
  now: Date;
  daysAhead?: number;
}): PlannedNotification[] {
  const snapshot = computePregnancySnapshot(input.estimatedDueDate, input.now);
  if (!snapshot.isValid) return [];
  const today = startOfDay(input.now);
  const out: PlannedNotification[] = [];
  for (let i = 0; i < (input.daysAhead ?? 7); i += 1) {
    const gestationalDay = snapshot.gestationalAgeDays + i;
    if (gestationalDay > MAX_GESTATIONAL_DAY) break;
    const content = getDailyExpectation(gestationalDay);
    const weekStart = gestationalDay > 0 && gestationalDay % 7 === 0;
    out.push({
      key: `pregnancy-daily:${gestationalDay}`,
      kind: 'pregnancy-daily',
      fireAt: at(addDays(today, i), SLOT_HOURS.pregnancyDaily),
      title: weekStart ? `Welcome to week ${gestationalDay / 7}` : content.headline,
      body: content.expectToday,
      href: `/pregnancy/week/${content.weekNumber}`,
    });
  }
  return future(out, input.now);
}

// ---------------------------------------------------------------------------

/** Kick-count reminders start in the third trimester. CLINICAL REVIEW REQUIRED. */
export const KICK_COUNT_FROM_WEEK = 28;

export function planKickCount(input: {
  estimatedDueDate: string;
  lastKickSessionAt: string | null;
  now: Date;
  daysAhead?: number;
}): PlannedNotification[] {
  const snapshot = computePregnancySnapshot(input.estimatedDueDate, input.now);
  if (!snapshot.isValid) return [];
  const today = startOfDay(input.now);
  const countedToday =
    !!input.lastKickSessionAt &&
    differenceInCalendarDays(new Date(input.lastKickSessionAt), today) === 0;
  const out: PlannedNotification[] = [];
  for (let i = countedToday ? 1 : 0; i < (input.daysAhead ?? 7); i += 1) {
    const gestationalDay = snapshot.gestationalAgeDays + i;
    if (gestationalDay > MAX_GESTATIONAL_DAY) break;
    if (gestationalDay < KICK_COUNT_FROM_WEEK * 7) continue;
    const day = addDays(today, i);
    out.push({
      key: `kick-count:${dayKey(day)}`,
      kind: 'kick-count',
      fireAt: at(day, SLOT_HOURS.kickCount),
      title: 'Time for a kick count',
      body:
        'Find a quiet moment to notice your baby’s movements and log them. If movements slow down or change, contact your midwife or use SOS.',
      href: '/journey/kicks',
    });
  }
  return future(out, input.now);
}

// ---------------------------------------------------------------------------

export const LABOUR_PREP_FROM_WEEK = 36;
const LABOUR_PREP_INTERVAL_DAYS = 3;

/** CLINICAL REVIEW REQUIRED — educational labour awareness, not clinical instructions. */
const LABOUR_PREP_MESSAGES: readonly { title: string; body: string }[] = [
  {
    title: 'Practice or real contractions?',
    body: 'Practice tightenings are often irregular and ease with rest. Labour contractions usually get longer, stronger and closer together. Time them in Nneka.',
  },
  {
    title: 'When to start timing',
    body: 'If tightenings start coming regularly, open the contraction timer and note how long they last and how far apart they are. Share this with your midwife.',
  },
  {
    title: 'Know when to go in',
    body: 'Follow the plan your midwife gave you for when to go to hospital. If your waters break, you bleed, or baby moves less, contact your clinic or use SOS.',
  },
  {
    title: 'Is your escort on standby?',
    body: 'Keep your hospital bag, antenatal card and transport ready, and make sure someone can reach you quickly.',
  },
];

export function planLabourPrep(input: {
  estimatedDueDate: string;
  now: Date;
  daysAhead?: number;
}): PlannedNotification[] {
  const snapshot = computePregnancySnapshot(input.estimatedDueDate, input.now);
  if (!snapshot.isValid) return [];
  const today = startOfDay(input.now);
  const fromDay = LABOUR_PREP_FROM_WEEK * 7;
  const out: PlannedNotification[] = [];
  for (let i = 0; i < (input.daysAhead ?? 14); i += 1) {
    const gestationalDay = snapshot.gestationalAgeDays + i;
    if (gestationalDay > MAX_GESTATIONAL_DAY) break;
    const offset = gestationalDay - fromDay;
    if (offset < 0 || offset % LABOUR_PREP_INTERVAL_DAYS !== 0) continue;
    const message =
      LABOUR_PREP_MESSAGES[(offset / LABOUR_PREP_INTERVAL_DAYS) % LABOUR_PREP_MESSAGES.length]!;
    const day = addDays(today, i);
    out.push({
      key: `labour-prep:${gestationalDay}`,
      kind: 'labour-prep',
      fireAt: at(day, SLOT_HOURS.labourPrep),
      title: message.title,
      body: message.body,
      href: '/journey/contractions',
    });
  }
  return future(out, input.now);
}

// ---------------------------------------------------------------------------

/**
 * Antenatal contact weeks, following the WHO 2016 eight-contact model.
 * CLINICAL REVIEW REQUIRED — facilities set their own schedules.
 */
export const ANC_CONTACTS: readonly { week: number; packId: string }[] = [
  { week: 12, packId: 'booking' },
  { week: 20, packId: 'followup-2' },
  { week: 26, packId: 'followup-2' },
  { week: 30, packId: 'third-trimester' },
  { week: 34, packId: 'third-trimester' },
  { week: 36, packId: 'third-trimester' },
  { week: 38, packId: 'third-trimester' },
  { week: 40, packId: 'third-trimester' },
];

/** Nudge this many days before each contact week so there is time to book. */
const ANC_LEAD_DAYS = 3;

export function planAncVisits(input: {
  estimatedDueDate: string;
  now: Date;
}): PlannedNotification[] {
  const snapshot = computePregnancySnapshot(input.estimatedDueDate, input.now);
  if (!snapshot.isValid) return [];
  const out: PlannedNotification[] = [];
  for (const contact of ANC_CONTACTS) {
    const day = gestationalDayToDate(
      input.estimatedDueDate,
      contact.week * 7 - ANC_LEAD_DAYS,
      input.now
    );
    out.push({
      key: `anc:${contact.week}`,
      kind: 'anc',
      fireAt: at(day, SLOT_HOURS.anc),
      title: 'Prepare for your antenatal visit',
      body:
        contact.packId === 'booking'
          ? 'If you have not had your first antenatal visit yet, now is a good time to book it. Open your visit pack.'
          : `Many clinics schedule a visit around week ${contact.week}. Open your visit pack and follow your clinic’s schedule.`,
      href: `/anc/${contact.packId}`,
    });
  }
  return future(out, input.now).filter(
    (n) => n.fireAt.getTime() - input.now.getTime() <= 60 * DAY_MS
  );
}

// ---------------------------------------------------------------------------

export function birthPrepIncomplete(input: {
  hasPlan: boolean;
  bag: ChecklistItem[];
  docs: ChecklistItem[];
  moneyReady: boolean;
}): boolean {
  if (!input.hasPlan) return true;
  return !input.moneyReady || [...input.bag, ...input.docs].some((item) => !item.done);
}

const BIRTH_PREP_FROM_WEEK = 32;

export function planBirthPrep(input: {
  estimatedDueDate: string;
  incomplete: boolean;
  now: Date;
  weeksAhead?: number;
}): PlannedNotification[] {
  if (!input.incomplete) return [];
  const snapshot = computePregnancySnapshot(input.estimatedDueDate, input.now);
  if (!snapshot.isValid) return [];
  const startDay = gestationalDayToDate(input.estimatedDueDate, BIRTH_PREP_FROM_WEEK * 7, input.now);
  const dueDay = startOfDay(snapshot.estimatedDueDate);
  const first = startDay > startOfDay(input.now) ? startDay : addDays(startOfDay(input.now), 1);
  const out: PlannedNotification[] = [];
  for (let i = 0; i < (input.weeksAhead ?? 4); i += 1) {
    const day = addDays(first, i * 7);
    if (day > dueDay) break;
    out.push({
      key: `birth-prep:${dayKey(day)}`,
      kind: 'birth-prep',
      fireAt: at(day, SLOT_HOURS.birthPrep),
      title: 'Is your birth plan ready?',
      body: 'Check your hospital bag, documents, transport and money so you are ready when labour starts.',
      href: '/birth-prep',
    });
  }
  return future(out, input.now);
}

// ---------------------------------------------------------------------------

const CHECK_IN_HOUR = SLOT_HOURS.checkIn;

export function planCheckIn(input: {
  lastCheckInAt: string | null;
  now: Date;
  daysAhead?: number;
}): PlannedNotification[] {
  const today = startOfDay(input.now);
  const checkedInToday =
    !!input.lastCheckInAt && differenceInCalendarDays(new Date(input.lastCheckInAt), today) === 0;
  const out: PlannedNotification[] = [];
  for (let i = checkedInToday ? 1 : 0; i < (input.daysAhead ?? 7); i += 1) {
    const day = addDays(today, i);
    out.push({
      key: `check-in:${dayKey(day)}`,
      kind: 'check-in',
      fireAt: at(day, CHECK_IN_HOUR),
      title: 'How are you feeling today?',
      body: 'Take a minute for your daily check-in — mood, symptoms and blood pressure if you have it.',
      href: '/check-in',
    });
  }
  return future(out, input.now);
}

// ---------------------------------------------------------------------------

export function planOmugwo(input: {
  startDate: string;
  completedDays: number[];
  now: Date;
  daysAhead?: number;
}): PlannedNotification[] {
  const start = parseDay(input.startDate);
  const today = startOfDay(input.now);
  const done = new Set(input.completedDays);
  const out: PlannedNotification[] = [];
  for (let i = 0; i < (input.daysAhead ?? 7); i += 1) {
    const day = addDays(today, i);
    const omugwoDay = differenceInCalendarDays(day, start) + 1;
    if (omugwoDay < 1 || omugwoDay > OMUGWO_TOTAL_DAYS || done.has(omugwoDay)) continue;
    const content = getOmugwoDayContent(omugwoDay);
    // Non-highlight days borrow the nearest highlight's text, including its PNC reminder.
    const highlight = content.title !== `Omugwo day ${omugwoDay}`;
    out.push({
      key: `omugwo:${omugwoDay}`,
      kind: 'omugwo',
      fireAt: at(day, SLOT_HOURS.omugwo),
      title: highlight ? `Omugwo day ${omugwoDay}: ${content.title}` : content.title,
      body:
        highlight && content.pncReminder
          ? `${content.motherRecovery} ${content.pncReminder}`
          : content.motherRecovery,
      href: '/omugwo',
    });
  }
  return future(out, input.now);
}

// ---------------------------------------------------------------------------

export const POSTPARTUM_MOOD_WINDOW_DAYS = 56;
const MOOD_INTERVAL_DAYS = 3;
const MOOD_HOUR = SLOT_HOURS.postpartumMood;

export function planPostpartumMood(input: {
  birthDate: string;
  lastLogAt: string | null;
  now: Date;
  daysAhead?: number;
}): PlannedNotification[] {
  const birth = parseDay(input.birthDate);
  const windowEnd = addDays(birth, POSTPARTUM_MOOD_WINDOW_DAYS);
  const today = startOfDay(input.now);
  const horizon = addDays(today, input.daysAhead ?? 14);
  const anchor = input.lastLogAt ? startOfDay(new Date(input.lastLogAt)) : birth;

  let day = addDays(anchor, MOOD_INTERVAL_DAYS);
  if (at(day, MOOD_HOUR) <= input.now) {
    day = at(today, MOOD_HOUR) > input.now ? today : addDays(today, 1);
  }

  const out: PlannedNotification[] = [];
  while (day <= horizon && day <= windowEnd) {
    out.push({
      key: `postpartum-mood:${dayKey(day)}`,
      kind: 'postpartum-mood',
      fireAt: at(day, MOOD_HOUR),
      title: 'How are you doing, mama?',
      body: 'A quick mood check helps you notice how you are feeling after birth. You can reach help anytime.',
      href: '/omugwo',
    });
    day = addDays(day, MOOD_INTERVAL_DAYS);
  }
  return future(out, input.now);
}

// ---------------------------------------------------------------------------

/** Warm encouraging messages for pregnant mothers (14-day horizon). */
export function planWarmMessages(input: {
  estimatedDueDate: string;
  now: Date;
  daysAhead?: number;
}): PlannedNotification[] {
  const snapshot = computePregnancySnapshot(input.estimatedDueDate, input.now);
  if (!snapshot.isValid) return [];
  const today = startOfDay(input.now);
  const dueDay = startOfDay(snapshot.estimatedDueDate);
  const out: PlannedNotification[] = [];
  for (let i = 0; i < (input.daysAhead ?? 14); i += 1) {
    const day = addDays(today, i);
    if (day > dueDay) break;
    const gestationalDay = snapshot.gestationalAgeDays + i;
    if (gestationalDay < 0 || gestationalDay > 42 * 7) continue;
    const msg = getWarmPregnancyMessage(gestationalDay);
    out.push({
      key: `warm-message:${dayKey(day)}`,
      kind: 'warm-message',
      fireAt: at(day, SLOT_HOURS.warmMessage),
      title: msg.title,
      body: msg.body,
      href: '/(tabs)/pregnancy',
    });
  }
  return future(out, input.now);
}

// ---------------------------------------------------------------------------

const TIMELINE_MILESTONES: readonly { week: number; title: string; body: string }[] = [
  {
    week: 12,
    title: 'Approaching the second trimester',
    body: 'Week 12 is a big milestone on your pregnancy timeline. Explore what changes next.',
  },
  {
    week: 20,
    title: 'Halfway through pregnancy!',
    body: 'You have reached week 20. Open your pregnancy timeline to see how far you and baby have come.',
  },
  {
    week: 28,
    title: 'Welcome to the third trimester',
    body: 'Week 28 marks the final stretch. Check your timeline for third-trimester milestones and care tips.',
  },
  {
    week: 36,
    title: 'Almost full term — week 36',
    body: 'Your baby is getting ready to meet you. Review your pregnancy timeline and birth plan.',
  },
  {
    week: 37,
    title: 'Early term reached — week 37',
    body: 'Your baby is now considered early term. Keep your hospital bag and clinic contacts close.',
  },
  {
    week: 40,
    title: 'Your estimated due week is here',
    body: 'Week 40 on your timeline! Stay in touch with your care team and rest whenever you can.',
  },
];

/** Key pregnancy timeline and trimester milestone reminders. */
export function planPregnancyTimeline(input: {
  estimatedDueDate: string;
  now: Date;
}): PlannedNotification[] {
  const snapshot = computePregnancySnapshot(input.estimatedDueDate, input.now);
  if (!snapshot.isValid) return [];
  const out: PlannedNotification[] = [];
  for (const m of TIMELINE_MILESTONES) {
    const day = gestationalDayToDate(input.estimatedDueDate, m.week * 7, input.now);
    out.push({
      key: `pregnancy-timeline:${m.week}`,
      kind: 'pregnancy-timeline',
      fireAt: at(day, SLOT_HOURS.pregnancyTimeline),
      title: m.title,
      body: m.body,
      href: '/pregnancy/weeks',
    });
  }
  return future(out, input.now);
}

// ---------------------------------------------------------------------------

/** Weekly baby development reminders (weeks 1-52) based on baby's birth date. */
export function planBabyWeekly(input: {
  birthDate: string;
  now: Date;
  weeksAhead?: number;
}): PlannedNotification[] {
  const birth = parseDay(input.birthDate);
  const today = startOfDay(input.now);
  const ageDays = differenceInCalendarDays(today, birth);
  if (!Number.isFinite(ageDays) || ageDays < 0) return [];
  const currentWeek = Math.floor(ageDays / 7) + 1;
  const out: PlannedNotification[] = [];
  for (let i = 0; i < (input.weeksAhead ?? 4); i += 1) {
    const week = currentWeek + i;
    if (week < 1 || week > 52) break;
    const day = addDays(birth, (week - 1) * 7);
    out.push({
      key: `baby-weekly:${week}`,
      kind: 'baby-weekly',
      fireAt: at(day, SLOT_HOURS.babyWeekly),
      title: `Baby is ${week} week${week === 1 ? '' : 's'} old`,
      body: `Open Nneka for week ${week} baby care, feeding, sleep, and milestone guidance.`,
      href: `/baby-care/week/${week}`,
    });
  }
  return future(out, input.now);
}
