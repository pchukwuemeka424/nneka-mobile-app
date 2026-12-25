import type { MenstrualProfile, PeriodLog } from '@/types/database';

import { buildSnapshot, lastBaselineShiftStart } from '../snapshot';

const profile = (over: Partial<MenstrualProfile> = {}): MenstrualProfile => ({
  user_id: 'u1',
  baseline_cycle_length: 28,
  baseline_period_length: 5,
  baseline_source: 'user',
  regularity: 'regular',
  last_menstrual_period: '2026-03-26',
  typical_symptoms: [],
  health_history: {},
  pregnancy_intention: null,
  region: 'UK',
  timezone: 'Europe/London',
  ai_context_consent: false,
  sexual_log_enabled: false,
  baseline_history: [],
  setup_completed_at: '2026-01-01T00:00:00Z',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  ...over,
});

const period = (id: string, start: string, end: string | null = null, deleted = false): PeriodLog => ({
  id,
  user_id: 'u1',
  start_date: start,
  end_date: end,
  notes: null,
  source: 'recorded',
  is_deleted: deleted,
  deleted_at: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
});

const base = {
  symptomHistory: [],
  recentDayLogs: [],
  prefs: null,
};

describe('buildSnapshot', () => {
  it('requires setup for a brand-new user', () => {
    const s = buildSnapshot({ ...base, profile: null, periods: [], now: new Date('2026-04-01T09:00:00Z') });
    expect(s.needsSetup).toBe(true);
    expect(s.prediction).toBeNull();
    expect(s.safety.level).toBe('none');
  });

  it('builds phase, calendar and content from recorded periods', () => {
    const s = buildSnapshot({
      ...base,
      profile: profile(),
      periods: [period('a', '2026-02-26', '2026-03-02'), period('b', '2026-03-26', '2026-03-30')],
      now: new Date('2026-04-02T09:00:00Z'),
    });
    expect(s.today).toBe('2026-04-02');
    expect(s.prediction?.nextPeriodStart).toBe('2026-04-23');
    expect(s.phase?.phase).toBe('follicular');
    expect(s.body).not.toBeNull();
    expect(s.dailyTip).toBeTruthy();
    expect(s.calendar.get('2026-03-26')?.recorded).toBe(true);
    expect(s.periodInProgress).toBe(false);
  });

  it('ignores soft-deleted periods', () => {
    const s = buildSnapshot({
      ...base,
      profile: profile(),
      periods: [period('a', '2026-02-26'), period('b', '2026-03-26', null, true)],
      now: new Date('2026-03-27T09:00:00Z'),
    });
    expect(s.latestPeriod?.id).toBe('a');
    expect(s.periods).toHaveLength(1);
  });

  it('detects a period in progress and late periods', () => {
    const inProgress = buildSnapshot({
      ...base,
      profile: profile(),
      periods: [period('a', '2026-03-26')],
      now: new Date('2026-03-28T09:00:00Z'),
    });
    expect(inProgress.periodInProgress).toBe(true);

    const late = buildSnapshot({
      ...base,
      profile: profile(),
      periods: [period('a', '2026-02-26', '2026-03-01'), period('b', '2026-03-26', '2026-03-30')],
      now: new Date('2026-05-02T09:00:00Z'),
    });
    expect(late.phase?.isLate).toBe(true);
    expect(late.delay?.tier).toBe('late');
  });

  it('raises safety from recent red-flag logs using the profile region', () => {
    const s = buildSnapshot({
      ...base,
      profile: profile({ region: 'NG' }),
      periods: [period('a', '2026-03-26')],
      recentDayLogs: [
        {
          id: 'd1',
          user_id: 'u1',
          log_date: '2026-03-27',
          flow: 'heavy',
          pain_level: 4,
          mood: null,
          energy: null,
          notes: null,
          mood_tags: [],
          mood_note: null,
          discharge: null,
          pregnancy_test: null,
          ovulation_test: null,
          sex_drive: null,
          sleep_hours: null,
          water_glasses: null,
          weight_kg: null,
          bbt_celsius: null,
          created_at: '',
          updated_at: '',
          symptoms: [
            { id: 's1', user_id: 'u1', day_log_id: 'd1', symptom_code: 'dizziness_fainting', category: 'physical', severity: 3, created_at: '' },
          ],
        },
      ],
      now: new Date('2026-03-28T09:00:00Z'),
    });
    expect(s.safety.level).toBe('emergency');
    expect(s.safety.actions[0]).toMatchObject({ number: '112' });
  });

  it('reads the last baseline shift from history', () => {
    expect(lastBaselineShiftStart(profile())).toBeNull();
    expect(
      lastBaselineShiftStart(
        profile({ baseline_history: [{ from: 28, to: 30, reason: 'x', basedOnCycleStart: '2026-02-01', at: '' }] })
      )
    ).toBe('2026-02-01');
  });
});
