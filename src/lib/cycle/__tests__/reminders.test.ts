import { computePrediction } from '../engine';
import {
  REMINDER_CATEGORY_LABELS,
  adjustForQuietHours,
  planCycleReminders,
  type ReminderCategory,
  type ReminderPrefs,
} from '../reminders';

const ALL = Object.keys(REMINDER_CATEGORY_LABELS) as ReminderCategory[];

const prefs = (over: Partial<ReminderPrefs> = {}): ReminderPrefs => ({
  enabled: true,
  mode: 'phase_based',
  categories: ALL,
  quietHoursStart: null,
  quietHoursEnd: null,
  pausedUntil: null,
  sendTime: '08:00',
  showSensitivePreviews: false,
  timezone: 'Africa/Lagos',
  ...over,
});

// Current cycle starts 2026-03-26; next period 2026-04-23.
const prediction = computePrediction({
  periods: [{ startDate: '2026-01-01' }, { startDate: '2026-01-29' }, { startDate: '2026-02-26' }, { startDate: '2026-03-26' }],
  baseline: { cycleLength: 28, periodLength: 5, source: 'user' },
})!;
const NOW = new Date('2026-03-26T00:00:00Z');

describe('quiet hours', () => {
  it('moves a send time out of an overnight quiet window', () => {
    expect(adjustForQuietHours('06:00', '22:00', '07:00')).toBe('07:00');
    expect(adjustForQuietHours('23:00', '22:00', '07:00')).toBe('07:00');
    expect(adjustForQuietHours('08:00', '22:00', '07:00')).toBe('08:00');
    expect(adjustForQuietHours('13:00', '12:00', '14:00')).toBe('14:00');
    expect(adjustForQuietHours('08:00', null, null)).toBe('08:00');
  });
});

describe('planCycleReminders', () => {
  const base = { prediction, today: '2026-03-26', now: NOW };

  it('plans period reminders anchored to the prediction', () => {
    const r = planCycleReminders({ ...base, prefs: prefs({ mode: 'important_only' }) });
    const byCat = new Map(r.map((x) => [x.category + x.date, x]));
    expect(byCat.has('period_approaching2026-04-21')).toBe(true);
    expect(byCat.has('period_logging2026-04-23')).toBe(true);
    expect(byCat.has('delayed_period2026-04-26')).toBe(true);
  });

  it('hides sensitive text on the lock screen by default', () => {
    const r = planCycleReminders({ ...base, prefs: prefs() });
    expect(r.length).toBeGreaterThan(0);
    for (const x of r) {
      expect(x.title).toBe('Nneka');
      expect(x.body).not.toMatch(/period|ovulat|fertile|pregnan|sex/i);
    }
  });

  it('shows details when the user allows previews', () => {
    const r = planCycleReminders({ ...base, prefs: prefs({ showSensitivePreviews: true }) });
    expect(r.some((x) => /period/i.test(x.title))).toBe(true);
  });

  it('skips educational reminders in important-only mode', () => {
    const r = planCycleReminders({ ...base, prefs: prefs({ mode: 'important_only' }) });
    expect(
      r.every((x) =>
        ['period_approaching', 'period_logging', 'delayed_period', 'pms_preparation', 'ovulation'].includes(x.category)
      )
    ).toBe(true);
  });

  it('respects disabled categories, pause and the master switch', () => {
    const noDelay = planCycleReminders({ ...base, prefs: prefs({ categories: ALL.filter((c) => c !== 'delayed_period') }) });
    expect(noDelay.some((x) => x.category === 'delayed_period')).toBe(false);

    const paused = planCycleReminders({ ...base, prefs: prefs({ pausedUntil: '2026-04-22T00:00:00Z' }) });
    expect(paused.every((x) => x.fireAt.getTime() >= Date.parse('2026-04-22T00:00:00Z'))).toBe(true);

    expect(planCycleReminders({ ...base, prefs: prefs({ enabled: false }) })).toEqual([]);
    expect(planCycleReminders({ ...base, prediction: null, prefs: prefs() })).toEqual([]);
  });

  it('sends at most one reminder per day, at the user local time outside quiet hours', () => {
    const r = planCycleReminders({
      ...base,
      prefs: prefs({ mode: 'daily_tips', sendTime: '06:30', quietHoursStart: '22:00', quietHoursEnd: '07:00' }),
      dailyTip: () => ({ category: 'nutrition', body: 'Drink water.' }),
    });
    const days = r.map((x) => x.date);
    expect(new Set(days).size).toBe(days.length);
    // 07:00 Lagos = 06:00 UTC
    expect(r.every((x) => x.fireAt.getUTCHours() === 6 && x.fireAt.getUTCMinutes() === 0)).toBe(true);
  });

  it('prefers important reminders over tips on the same day', () => {
    const r = planCycleReminders({
      ...base,
      prefs: prefs({ mode: 'daily_tips', showSensitivePreviews: true }),
      dailyTip: () => ({ category: 'nutrition', body: 'Tip' }),
    });
    expect(r.find((x) => x.date === '2026-04-23')?.category).toBe('period_logging');
  });

  it('adds a personalised PMS reminder when symptoms recur', () => {
    const r = planCycleReminders({ ...base, prefs: prefs({ showSensitivePreviews: true }), recurringPmsLabels: ['Bloating', 'Headache'] });
    const pms = r.find((x) => x.category === 'pms_preparation');
    expect(pms?.body).toMatch(/bloating, headache/);
  });

  describe('daily_summary mode', () => {
    const morning = (r: ReturnType<typeof planCycleReminders>) => r.filter((x) => !x.key.startsWith('daily_log_nudge:'));
    const nudges = (r: ReturnType<typeof planCycleReminders>) => r.filter((x) => x.key.startsWith('daily_log_nudge:'));

    it('sends morning updates for period days, 1 day before ovulation, ovulation day, and 2 days before next period while excluding free days', () => {
      const r = planCycleReminders({ ...base, prefs: prefs({ mode: 'daily_summary', showSensitivePreviews: true }) });
      const m = morning(r);
      const dates = m.map((x) => x.date);
      // Period days 2026-03-26..30 (5 days) + 1 day before ovulation (2026-04-08) + ovulation (2026-04-09) + 2 days before next period (2026-04-21)
      expect(dates).toContain('2026-03-26');
      expect(dates).toContain('2026-03-27');
      expect(dates).toContain('2026-03-30');
      expect(dates).toContain('2026-04-08');
      expect(dates).toContain('2026-04-21');
      // Free follicular & mid-luteal days are excluded
      expect(dates).not.toContain('2026-04-01');
      expect(dates).not.toContain('2026-04-05');
      expect(dates).not.toContain('2026-04-15');
      // 08:00 Lagos = 07:00 UTC
      expect(m.every((x) => x.fireAt.getUTCHours() === 7)).toBe(true);
      expect(m.find((x) => x.date === '2026-03-27')?.title).toBe('Period day 2');
      expect(m.find((x) => x.date === '2026-04-08')?.title).toBe('Ovulation expected tomorrow');
      expect(m.find((x) => x.date === '2026-04-21')?.title).toBe('Your period may start soon');
    });

    it('lets the period-end check and PMS preparation take their day', () => {
      const r = planCycleReminders({
        ...base,
        today: '2026-04-14',
        now: new Date('2026-04-14T00:00:00Z'),
        prefs: prefs({ mode: 'daily_summary', showSensitivePreviews: true }),
        recurringPmsLabels: ['Bloating'],
      });
      expect(morning(r).find((x) => x.date === '2026-04-18')?.category).toBe('pms_preparation');
      expect(morning(r).find((x) => x.date === '2026-04-21')?.category).toBe('period_approaching');
      expect(morning(r).some((x) => x.category === 'fertility_awareness' && x.key.startsWith('fertility_awareness_pre'))).toBe(false);
    });

    it('adds an evening nudge only on active (non-free) days without a daily log', () => {
      const r = planCycleReminders({
        ...base,
        prefs: prefs({ mode: 'daily_summary' }),
        loggedDates: new Set(['2026-03-26', '2026-03-28']),
      });
      const n = nudges(r);
      // Active days in 2026-03-26..2026-04-08: 5 period days (26..30) + 1 day before ovulation (04-08) = 6, minus 2 logged = 4
      expect(n).toHaveLength(4);
      expect(n.some((x) => x.date === '2026-03-26' || x.date === '2026-03-28')).toBe(false);
      expect(n.some((x) => x.date === '2026-04-01')).toBe(false);
      // 19:00 Lagos = 18:00 UTC
      expect(n.every((x) => x.fireAt.getUTCHours() === 18)).toBe(true);
      expect(n[0]?.href).toBe(`/cycle/day/${n[0]?.date}`);
    });

    it('drops nudges that fall in quiet hours and keeps lock-screen copy private', () => {
      const quiet = planCycleReminders({
        ...base,
        prefs: prefs({ mode: 'daily_summary', quietHoursStart: '18:00', quietHoursEnd: '08:00' }),
      });
      expect(nudges(quiet)).toHaveLength(0);

      const r = planCycleReminders({ ...base, prefs: prefs({ mode: 'daily_summary' }) });
      for (const x of r) {
        expect(x.title).toBe('Nneka');
        expect(x.body).not.toMatch(/period|ovulat|fertile|pregnan|sex/i);
      }
    });

    it('ignores category toggles for the summary itself while still excluding free days', () => {
      const r = planCycleReminders({ ...base, prefs: prefs({ mode: 'daily_summary', categories: [] }) });
      // 5 period days + 1 day before ovulation (2026-04-08) in the 14-day window
      expect(morning(r)).toHaveLength(6);
    });
  });

  it('never schedules in the past and rebuilds from a corrected prediction', () => {
    const later = new Date('2026-04-22T12:00:00Z');
    const r = planCycleReminders({ ...base, today: '2026-04-22', now: later, prefs: prefs() });
    expect(r.every((x) => x.fireAt.getTime() > later.getTime())).toBe(true);

    const corrected = computePrediction({
      periods: [{ startDate: '2026-01-01' }, { startDate: '2026-01-29' }, { startDate: '2026-02-26' }, { startDate: '2026-03-30' }],
      baseline: { cycleLength: 28, periodLength: 5, source: 'user' },
    })!;
    const r2 = planCycleReminders({ ...base, prediction: corrected, prefs: prefs({ mode: 'important_only' }) });
    expect(r2.some((x) => x.category === 'period_logging' && x.date === corrected.nextPeriodStart)).toBe(true);
    expect(r2.some((x) => x.date === '2026-04-23' && x.category === 'period_logging')).toBe(false);
  });
});
