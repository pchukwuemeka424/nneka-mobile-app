/**
 * "What to expect" — turns predictions plus the user's own daily logs into
 * ranked, personalised cards. Pure and on-device (works offline).
 * CLINICAL REVIEW REQUIRED — educational only; copy lives in content/cycle/expectations.
 */

import { format } from 'date-fns';

import { EXPECT_COPY } from '@/content/cycle/expectations';
import { PHASE_META } from '@/content/cycle/phases';

import { addDaysKey, compareKeys, diffDays, keyToDisplayDate } from './dates';
import { LUTEAL_DAYS, type CyclePhase, type CyclePrediction, type DelayStatus, type PhaseInfo } from './engine';
import { upcomingPmsMessage, type PmsInsights } from './pms';
import type { PregnancyAwareness } from './pregnancyAwareness';

export type ExpectationTone = 'pregnancy' | 'alert' | 'period' | 'fertile' | 'care' | 'info';

export type ExpectationCard = {
  id: string;
  tone: ExpectationTone;
  title: string;
  body: string;
  priority: number;
  cta?: { label: string; href: string };
};

/** The subset of a daily log the engine reads. */
export type ExpectationLog = {
  log_date: string;
  flow: string | null;
  pain_level: number | null;
  mood: number | null;
  energy: number | null;
  discharge?: string | null;
  pregnancy_test?: string | null;
  ovulation_test?: string | null;
  sleep_hours?: number | null;
  water_glasses?: number | null;
};

export type ExpectationInput = {
  today: string;
  prediction: CyclePrediction | null;
  phase: PhaseInfo | null;
  delay: DelayStatus | null;
  periodInProgress: boolean;
  /** Recorded period start dates (any order). */
  periodStarts: string[];
  logs: ExpectationLog[];
  pms: PmsInsights;
  awareness: PregnancyAwareness | null;
};

const MIN_PATTERN_SAMPLES = 3;

const label = (key: string) => format(keyToDisplayDate(key), 'EEE d MMM');

function latestStartOnOrBefore(starts: string[], date: string): string | null {
  let best: string | null = null;
  for (const s of starts) {
    if (compareKeys(s, date) <= 0 && (!best || compareKeys(s, best) > 0)) best = s;
  }
  return best;
}

function nextStartAfter(starts: string[], date: string): string | null {
  let best: string | null = null;
  for (const s of starts) {
    if (compareKeys(s, date) > 0 && (!best || compareKeys(s, best) < 0)) best = s;
  }
  return best;
}

/** Phase for a past log date, using recorded period starts and the current cycle estimates. */
export function phaseOnDate(
  date: string,
  starts: string[],
  prediction: CyclePrediction
): { phase: CyclePhase; cycleDay: number } | null {
  const start = latestStartOnOrBefore(starts, date);
  if (!start) return null;
  const cycleDay = diffDays(start, date) + 1;
  const next = nextStartAfter(starts, date) ?? addDaysKey(start, prediction.predictedCycleLength);
  const cycleLength = diffDays(start, next);
  if (cycleDay > cycleLength) return null;
  const ovulationDay = cycleLength - LUTEAL_DAYS + 1;
  let phase: CyclePhase;
  if (cycleDay <= prediction.periodLength) phase = 'menstrual';
  else if (Math.abs(cycleDay - ovulationDay) <= 1) phase = 'ovulatory';
  else if (cycleDay < ovulationDay) phase = 'follicular';
  else phase = 'luteal';
  return { phase, cycleDay };
}

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

function sinceKey(input: ExpectationInput): string {
  return latestStartOnOrBefore(input.periodStarts, input.today) ?? addDaysKey(input.today, -45);
}

function testCards(input: ExpectationInput, cards: ExpectationCard[]) {
  const since = sinceKey(input);
  const tests = input.logs
    .filter((l) => l.pregnancy_test && l.pregnancy_test !== 'not_taken' && compareKeys(l.log_date, since) >= 0)
    .sort((a, b) => compareKeys(b.log_date, a.log_date));
  const latest = tests[0];
  if (!latest) return { positive: false };
  if (latest.pregnancy_test === 'positive' || latest.pregnancy_test === 'faint_line') {
    cards.push({
      id: 'positive_test',
      tone: 'pregnancy',
      priority: 100,
      ...EXPECT_COPY.positiveTest(label(latest.log_date)),
      cta: { label: 'Start pregnancy journey', href: '/pregnancy' },
    });
    return { positive: true };
  }
  if (latest.pregnancy_test === 'negative' && input.phase?.isLate) {
    const retest = addDaysKey(latest.log_date, 3);
    cards.push({
      id: 'negative_test_late',
      tone: 'alert',
      priority: 88,
      ...EXPECT_COPY.negativeTestStillLate(compareKeys(retest, input.today) <= 0 ? 'today' : label(retest)),
      cta: { label: 'Late period guide', href: '/cycle/delayed' },
    });
  }
  return { positive: false };
}

function lateCards(input: ExpectationInput, cards: ExpectationCard[], positiveTest: boolean) {
  const { phase, delay, awareness } = input;
  if (delay?.tier === 'absent_90') {
    cards.push({
      id: 'absent_90',
      tone: 'alert',
      priority: 95,
      ...EXPECT_COPY.absent90,
      cta: { label: 'Late period guide', href: '/cycle/delayed' },
    });
    return;
  }
  if (!phase?.isLate || positiveTest) return;
  if (awareness?.unprotectedSinceLastPeriod) {
    cards.push({
      id: 'late_unprotected',
      tone: 'alert',
      priority: 90,
      ...EXPECT_COPY.lateAfterUnprotected(phase.daysLate),
      cta: { label: 'What to do next', href: '/cycle/delayed' },
    });
    return;
  }
  cards.push({
    id: 'late',
    tone: 'alert',
    priority: 85,
    ...EXPECT_COPY.late(phase.daysLate, !!delay?.withinPersonalVariation),
    cta: { label: 'Late period guide', href: '/cycle/delayed' },
  });
}

function awarenessCards(input: ExpectationInput, cards: ExpectationCard[], positiveTest: boolean) {
  const a = input.awareness;
  if (!a || positiveTest) return;
  if (a.withinEmergencyContraceptionWindow) {
    cards.push({ id: 'ec_window', tone: 'alert', priority: 92, ...EXPECT_COPY.emergencyContraception });
  }
  if (a.suggestedTestDate && !input.phase?.isLate) {
    if (compareKeys(a.suggestedTestDate, input.today) <= 0) {
      cards.push({ id: 'test_now', tone: 'pregnancy', priority: 80, ...EXPECT_COPY.testNow });
    } else {
      cards.push({
        id: 'test_from',
        tone: 'info',
        priority: 60,
        ...EXPECT_COPY.testFrom(label(a.suggestedTestDate)),
        cta: { label: 'View calendar', href: '/cycle/calendar' },
      });
    }
  }
}

function periodCards(input: ExpectationInput, cards: ExpectationCard[]) {
  const { phase, prediction } = input;
  if (!phase || !prediction || phase.isLate) return;
  if (input.periodInProgress) {
    const start = latestStartOnOrBefore(input.periodStarts, input.today) ?? prediction.basedOnCycleStart;
    const day = diffDays(start, input.today) + 1;
    cards.push({
      id: 'period_in_progress',
      tone: 'period',
      priority: 70,
      ...EXPECT_COPY.periodInProgress(day, label(addDaysKey(start, prediction.periodLength - 1))),
    });
    return;
  }
  const days = phase.daysUntilNextPeriod;
  if (days === 0) {
    cards.push({ id: 'period_today', tone: 'period', priority: 75, ...EXPECT_COPY.periodToday });
  } else if (days <= 3) {
    cards.push({
      id: 'period_soon',
      tone: 'period',
      priority: 72,
      ...EXPECT_COPY.periodSoon(days, label(prediction.nextPeriodStart)),
    });
  }
}

/** Period days (1-based) where the user's logged pain has averaged highest. */
export function typicalCrampDays(input: ExpectationInput): number[] {
  if (!input.prediction) return [];
  const byDay = new Map<number, number[]>();
  for (const l of input.logs) {
    if (l.pain_level == null) continue;
    const info = phaseOnDate(l.log_date, input.periodStarts, input.prediction);
    if (!info || info.phase !== 'menstrual') continue;
    const list = byDay.get(info.cycleDay) ?? [];
    list.push(l.pain_level);
    byDay.set(info.cycleDay, list);
  }
  const samples = [...byDay.values()].reduce((n, l) => n + l.length, 0);
  if (samples < MIN_PATTERN_SAMPLES) return [];
  const averages = [...byDay.entries()].map(([day, xs]) => ({ day, mean: avg(xs) }));
  const peak = Math.max(...averages.map((a) => a.mean));
  if (peak < 4) return [];
  return averages
    .filter((a) => a.mean >= peak - 0.5)
    .map((a) => a.day)
    .sort((a, b) => a - b)
    .slice(0, 2);
}

function crampCards(input: ExpectationInput, cards: ExpectationCard[]) {
  const { phase } = input;
  if (!phase || phase.isLate) return;
  const relevant = input.periodInProgress || (phase.daysUntilNextPeriod >= 0 && phase.daysUntilNextPeriod <= 2);
  if (!relevant) return;
  const days = typicalCrampDays(input);
  if (!days.length) return;
  const dayList = days.map((d) => `day ${d}`).join(' and ');
  cards.push({ id: 'cramp_pattern', tone: 'care', priority: 45, ...EXPECT_COPY.crampPattern(dayList) });
}

function fertileCards(input: ExpectationInput, cards: ExpectationCard[]) {
  const { prediction, today, phase } = input;
  if (!prediction || !phase || phase.isLate || input.periodInProgress) return;
  const recent = input.logs.filter((l) => {
    const d = diffDays(l.log_date, today);
    return d >= 0 && d <= 2;
  });
  const signs = recent.some((l) => l.ovulation_test === 'positive' || l.discharge === 'egg_white');
  if (signs) {
    cards.push({ id: 'ovulation_signs', tone: 'fertile', priority: 66, ...EXPECT_COPY.ovulationSigns });
    return;
  }
  const inWindow =
    compareKeys(today, prediction.fertileStart) >= 0 && compareKeys(today, prediction.fertileEnd) <= 0;
  if (inWindow) {
    cards.push({ id: 'fertile_now', tone: 'fertile', priority: 65, ...EXPECT_COPY.fertileNow });
    return;
  }
  const until = diffDays(today, prediction.fertileStart);
  if (until >= 1 && until <= 3) {
    cards.push({ id: 'fertile_soon', tone: 'fertile', priority: 50, ...EXPECT_COPY.fertileSoon(until) });
  }
}

function dischargeCards(input: ExpectationInput, cards: ExpectationCard[]) {
  const recent = input.logs.filter((l) => {
    const d = diffDays(l.log_date, input.today);
    return d >= 0 && d <= 3;
  });
  if (recent.some((l) => l.discharge === 'unusual')) {
    cards.push({ id: 'unusual_discharge', tone: 'alert', priority: 68, ...EXPECT_COPY.unusualDischarge });
  }
  const spotting = recent.some(
    (l) => (l.flow === 'spotting' || l.discharge === 'spotting') && !input.periodInProgress
  );
  if (spotting && input.phase && !input.phase.isLate && input.phase.phase !== 'menstrual') {
    cards.push({ id: 'spotting', tone: 'care', priority: 48, ...EXPECT_COPY.spottingOutsidePeriod });
  }
}

function pmsCards(input: ExpectationInput, cards: ExpectationCard[]) {
  const phase = input.phase;
  const msg = upcomingPmsMessage(input.pms, phase && !phase.isLate ? phase.daysUntilNextPeriod : null);
  if (msg) {
    cards.push({
      id: 'pms_heads_up',
      tone: 'care',
      priority: 55,
      title: msg.title,
      body: msg.body,
      cta: { label: 'Manage symptoms', href: '/cycle/symptoms' },
    });
  }
}

/** Average mood/energy in a phase vs overall, from the user's own logs. */
export function phaseWellbeing(input: ExpectationInput, phase: CyclePhase) {
  if (!input.prediction) return null;
  const mood: { all: number[]; phase: number[] } = { all: [], phase: [] };
  const energy: { all: number[]; phase: number[] } = { all: [], phase: [] };
  for (const l of input.logs) {
    const info = phaseOnDate(l.log_date, input.periodStarts, input.prediction);
    if (!info) continue;
    if (l.mood != null) {
      mood.all.push(l.mood);
      if (info.phase === phase) mood.phase.push(l.mood);
    }
    if (l.energy != null) {
      energy.all.push(l.energy);
      if (info.phase === phase) energy.phase.push(l.energy);
    }
  }
  const diff = (x: { all: number[]; phase: number[] }) =>
    x.phase.length >= MIN_PATTERN_SAMPLES && x.all.length > x.phase.length ? avg(x.phase) - avg(x.all) : null;
  return { moodDiff: diff(mood), energyDiff: diff(energy) };
}

function wellbeingCards(input: ExpectationInput, cards: ExpectationCard[]) {
  const p = input.phase?.phase;
  if (!p || input.phase?.isLate) return;
  const w = phaseWellbeing(input, p);
  const name = PHASE_META[p].name.replace(' (estimated)', '');
  if (w?.moodDiff != null && w.moodDiff <= -0.7) {
    cards.push({ id: 'mood_dip', tone: 'care', priority: 40, ...EXPECT_COPY.moodDip(name) });
  } else if (w?.energyDiff != null && w.energyDiff <= -0.7) {
    cards.push({ id: 'energy_dip', tone: 'care', priority: 38, ...EXPECT_COPY.energyDip(name) });
  }
}

function lifestyleCards(input: ExpectationInput, cards: ExpectationCard[]) {
  const recent = input.logs
    .filter((l) => {
      const d = diffDays(l.log_date, input.today);
      return d >= 0 && d <= 3;
    })
    .sort((a, b) => compareKeys(b.log_date, a.log_date));
  const sleep = recent.map((l) => l.sleep_hours).filter((h): h is number => h != null);
  if (sleep.length && avg(sleep) < 6) {
    cards.push({ id: 'low_sleep', tone: 'care', priority: 30, ...EXPECT_COPY.lowSleep(avg(sleep).toFixed(1)) });
  }
  const water = recent[0]?.water_glasses;
  if (water != null && water < 4) {
    cards.push({ id: 'low_water', tone: 'care', priority: 25, ...EXPECT_COPY.lowWater });
  }
}

export function buildExpectations(input: ExpectationInput): ExpectationCard[] {
  const cards: ExpectationCard[] = [];
  const { positive } = testCards(input, cards);
  lateCards(input, cards, positive);
  awarenessCards(input, cards, positive);
  if (!positive) {
    periodCards(input, cards);
    fertileCards(input, cards);
  }
  crampCards(input, cards);
  dischargeCards(input, cards);
  pmsCards(input, cards);
  wellbeingCards(input, cards);
  lifestyleCards(input, cards);

  if (input.prediction?.isIrregular) {
    cards.push({ id: 'irregular', tone: 'info', priority: 35, ...EXPECT_COPY.irregular });
  } else if (input.prediction && input.prediction.cyclesUsed < 2) {
    cards.push({ id: 'learning', tone: 'info', priority: 10, ...EXPECT_COPY.learning });
  }

  if (!input.logs.some((l) => l.log_date === input.today)) {
    cards.push({
      id: 'log_today',
      tone: 'info',
      priority: 20,
      ...EXPECT_COPY.logToday,
      cta: { label: 'Log today', href: `/cycle/day/${input.today}` },
    });
  }

  return cards.sort((a, b) => b.priority - a.priority);
}
