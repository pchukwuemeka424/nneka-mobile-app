import { addDaysKey } from '../dates';
import { computePrediction, type PeriodRecord } from '../engine';
import { buildCycleReport, reportToText, type ReportDayLog } from '../report';

function periodsFrom(first: string, lengths: number[], bleed = 5): PeriodRecord[] {
  const out: PeriodRecord[] = [{ startDate: first, endDate: addDaysKey(first, bleed - 1) }];
  let start = first;
  for (const len of lengths) {
    start = addDaysKey(start, len);
    out.push({ startDate: start, endDate: addDaysKey(start, bleed - 1) });
  }
  return out;
}

const log = (date: string, extra: Partial<ReportDayLog> = {}): ReportDayLog => ({
  log_date: date,
  flow: null,
  pain_level: null,
  mood: null,
  energy: null,
  mood_tags: [],
  symptoms: [],
  ...extra,
});

describe('buildCycleReport', () => {
  const today = '2026-12-23';
  // Starts: 2026-06-01, then 28-day cycles → last start 2026-12-14
  const periods = periodsFrom('2026-06-01', [28, 28, 28, 28, 28, 28, 28]);
  const prediction = computePrediction({
    periods,
    baseline: { cycleLength: 28, periodLength: 5, source: 'user' },
  });

  it('summarises only cycles that start inside the range', () => {
    const r = buildCycleReport({ months: 3, today, periods, dayLogs: [], prediction });
    expect(r.rangeStart).toBe('2026-09-24');
    expect(r.periodsLogged).toBe(3);
    expect(r.cycles.count).toBe(2);
    expect(r.cycles.average).toBe(28);
    expect(r.periodDuration.average).toBe(5);
    expect(r.observations).toEqual([]);
    expect(r.currentEstimate?.nextPeriodStart).toBe('2027-01-11');
  });

  it('covers a longer window for 6 months', () => {
    const r = buildCycleReport({ months: 6, today, periods, dayLogs: [], prediction });
    expect(r.periodsLogged).toBe(7);
    expect(r.cycles.count).toBe(6);
  });

  it('reports atypical and variable cycles and long periods without diagnosing', () => {
    const irregular = periodsFrom('2026-07-01', [24, 40, 30], 9);
    const r = buildCycleReport({ months: 6, today, periods: irregular, dayLogs: [], prediction: null });
    const codes = r.observations.map((o) => o.code);
    expect(codes).toEqual(expect.arrayContaining(['cycle_outside_typical', 'variable_cycles', 'long_periods']));
    expect(r.observations.map((o) => o.text).join(' ')).not.toMatch(/PCOS|endometriosis|diagnos/i);
    expect(r.currentEstimate).toBeNull();
  });

  it('flags bleeding outside recorded periods, severe pain and frequent low mood', () => {
    const logs: ReportDayLog[] = [
      log('2026-12-05', { flow: 'spotting' }),
      log('2026-12-14', { flow: 'heavy', pain_level: 8 }),
      log('2026-12-15', { flow: 'heavy', pain_level: 7 }),
      log('2026-12-16', { pain_level: 9 }),
      ...Array.from({ length: 7 }, (_, i) =>
        log(addDaysKey('2026-11-01', i), { mood: 2, energy: 2, mood_tags: ['low', 'tired'] })
      ),
      log('2026-11-20', { symptoms: [{ symptom_code: 'bloating', severity: 2 }] }),
      log('2026-11-21', { symptoms: [{ symptom_code: 'bloating', severity: 3 }] }),
    ];
    const r = buildCycleReport({ months: 3, today, periods, dayLogs: logs, prediction });
    expect(r.flow).toEqual({ heavyDays: 2, bleedingOutsidePeriodDays: 1 });
    expect(r.pain).toMatchObject({ daysLogged: 3, max: 9, severeDays: 3 });
    expect(r.mood.lowMoodDays).toBe(7);
    expect(r.mood.topTags[0]).toEqual({ tag: 'low', count: 7 });
    expect(r.topSymptoms[0]).toMatchObject({ code: 'bloating', days: 2, averageSeverity: 2.5 });
    expect(r.observations.map((o) => o.code)).toEqual(
      expect.arrayContaining(['severe_pain', 'bleeding_between_periods', 'low_mood'])
    );
  });

  it('notes when no period has been recorded for 90+ days', () => {
    const old = periodsFrom('2026-07-01', [28]);
    const r = buildCycleReport({ months: 6, today, periods: old, dayLogs: [], prediction: null });
    expect(r.observations.map((o) => o.code)).toContain('no_recent_period');
  });

  it('never includes intimate activity and renders a shareable text summary', () => {
    const r = buildCycleReport({ months: 3, today, periods, dayLogs: [], prediction });
    expect(Object.keys(r)).not.toContain('sexual_activity');
    const text = reportToText(r);
    expect(text).toMatch(/last 3 months/);
    expect(text).toMatch(/Intimate activity records are never included/);
  });

  it('handles an empty history', () => {
    const r = buildCycleReport({ months: 3, today, periods: [], dayLogs: [], prediction: null });
    expect(r.periodsLogged).toBe(0);
    expect(r.cycles.average).toBeNull();
    expect(reportToText(r)).toMatch(/not enough data/);
  });
});
