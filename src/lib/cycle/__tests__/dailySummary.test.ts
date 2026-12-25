import { buildDailyCycleSummary, isFreeCycleDay } from '../dailySummary';
import { addDaysKey } from '../dates';
import { computePrediction } from '../engine';

// Current cycle starts 2026-03-26; next period 2026-04-23.
const prediction = computePrediction({
  periods: [{ startDate: '2026-01-01' }, { startDate: '2026-01-29' }, { startDate: '2026-02-26' }, { startDate: '2026-03-26' }],
  baseline: { cycleLength: 28, periodLength: 5, source: 'user' },
})!;

const at = (date: string, latestPeriodEnd?: string | null) =>
  buildDailyCycleSummary({ prediction, date, latestPeriodEnd })!;

describe('buildDailyCycleSummary', () => {
  it('describes period days with day-specific expectations, tips and a flow reminder', () => {
    const day1 = at('2026-03-26');
    expect(day1.title).toBe('Period day 1');
    expect(day1.body).toMatch(/cramps or fatigue/);
    expect(day1.body).toMatch(/Tip: .+ Log your flow today\.$/);
    expect(day1.category).toBe('hygiene');

    const day2 = at('2026-03-27');
    expect(day2.title).toBe('Period day 2');
    expect(day2.body).toMatch(/heaviest today/);
    expect(day2.body).toMatch(/Tip: .+ Log your flow today\.$/);
    expect(day2.category).toBe('hygiene');
  });

  it('uses the recorded period end when one is logged', () => {
    expect(at('2026-03-28', '2026-03-28').title).toBe('Period day 3');
    expect(at('2026-03-29', '2026-03-28').title).toBe('Cycle day 4');
  });

  it('identifies free calendar days outside period, ovulation and 2-days-before-period', () => {
    // Period days (2026-03-26..30) are not free
    expect(isFreeCycleDay({ prediction, date: '2026-03-26' })).toBe(false);
    expect(isFreeCycleDay({ prediction, date: '2026-03-30' })).toBe(false);
    // Follicular free day after period
    expect(isFreeCycleDay({ prediction, date: '2026-04-01' })).toBe(true);
    // 1 day before ovulation & ovulation day are not free
    expect(isFreeCycleDay({ prediction, date: addDaysKey(prediction.ovulationDate, -1) })).toBe(false);
    expect(isFreeCycleDay({ prediction, date: prediction.ovulationDate })).toBe(false);
    // Mid-luteal free day
    expect(isFreeCycleDay({ prediction, date: '2026-04-15' })).toBe(true);
    // 2 days before next period (2026-04-21) and period due (2026-04-23) are not free
    expect(isFreeCycleDay({ prediction, date: '2026-04-21' })).toBe(false);
    expect(isFreeCycleDay({ prediction, date: '2026-04-22' })).toBe(true);
    expect(isFreeCycleDay({ prediction, date: '2026-04-23' })).toBe(false);
  });

  it('counts down to the fertile window, ovulation and next period', () => {
    const date = addDaysKey(prediction.fertileStart, -3);
    const s = at(date);
    expect(s.title).toMatch(/^Cycle day \d+$/);
    expect(s.body).toMatch(/^Fertile window in 3 days, ovulation in \d+ days, next period in \d+ days \(23 Apr\)\./);
    expect(s.category).toBe('follicular');
  });

  it('flags the fertile window and ovulation day as estimates, not contraception', () => {
    const before = at(addDaysKey(prediction.ovulationDate, -2));
    expect(before.title).toBe('Fertile window (estimate)');
    expect(before.body).toMatch(/^Ovulation in 2 days\. Next period in/);
    expect(before.body).toMatch(/not contraception/);

    const day = at(prediction.ovulationDate);
    expect(day.title).toBe('Ovulation day (estimate)');
    expect(day.body).not.toMatch(/^Ovulation in/);
  });

  it('counts down to the next period in the luteal phase', () => {
    const s = at('2026-04-20');
    expect(s.title).toBe('Next period in 3 days');
    expect(s.body).toMatch(/^Around 23 Apr\./);
    expect(s.category).toBe('period_approaching');
    expect(at('2026-04-22').title).toBe('Next period in 1 day');
  });

  it('asks whether the period started on the due date', () => {
    const s = at('2026-04-23');
    expect(s.title).toBe('Period expected today');
    expect(s.category).toBe('period_logging');
  });

  it('reports a delay with pregnancy-test guidance', () => {
    const s = at('2026-04-26');
    expect(s.title).toBe('Period 3 days late');
    expect(s.body).toMatch(/expected on 23 Apr/);
    expect(s.body).toMatch(/pregnancy test/);
    expect(s.body).toMatch(/Tap to log today\.$/);
    expect(s.category).toBe('delayed_period');
  });

  it('keeps every body within the server limit and private copy neutral', () => {
    for (let i = 0; i < 45; i++) {
      const s = at(addDaysKey('2026-03-26', i));
      expect(s.body.length).toBeLessThanOrEqual(400);
      expect(s.title.length).toBeLessThanOrEqual(120);
      expect(s.privateBody).not.toMatch(/period|ovulat|fertile|pregnan|sex/i);
    }
  });

  it('returns null before the current cycle', () => {
    expect(buildDailyCycleSummary({ prediction, date: '2026-03-20' })).toBeNull();
  });
});
