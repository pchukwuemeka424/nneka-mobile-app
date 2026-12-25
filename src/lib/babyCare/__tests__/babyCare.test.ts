import { assessIllness } from '@/content/babyIllness';
import { feedingStageForAge } from '@/content/babyFeeding';
import { MILESTONE_BANDS, milestoneBandForAge } from '@/content/babyMilestones';
import { ageInMonths, ageLabel, friendlyAge } from '@/lib/babyCare/age';
import {
  bmiOf,
  feedsInLast24h,
  growthSeries,
  latestWithChange,
  metricValue,
  parseMeasurement,
  timeSince,
} from '@/lib/babyCare/tracking';

const today = new Date(2026, 11, 23, 12);

describe('age helpers', () => {
  it('labels the first days, weeks, months and years', () => {
    expect(friendlyAge('2026-12-23', today)).toBe('Born today');
    expect(friendlyAge('2026-12-20', today)).toBe('3 days old');
    expect(friendlyAge('2026-11-11', today)).toBe('6 weeks old');
    expect(friendlyAge('2026-06-20', today)).toBe('6 months old');
    expect(friendlyAge('2024-09-10', today)).toBe('2 years 3 months old');
  });

  it('does not cap age past 24 months', () => {
    expect(ageInMonths('2022-12-23', today)).toBe(48);
    expect(ageLabel('2022-12-23', today)).toBe('4 years');
  });
});

describe('content lookups', () => {
  it('picks the milestone band the child is working towards', () => {
    expect(milestoneBandForAge(0).months).toBe(2);
    expect(milestoneBandForAge(5).months).toBe(6);
    expect(milestoneBandForAge(60).months).toBe(60);
    expect(milestoneBandForAge(70).months).toBe(60);
  });

  it('gives every milestone a unique key', () => {
    const keys = MILESTONE_BANDS.flatMap((b) => b.milestones.map((m) => m.key));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('switches feeding stage at 6 months', () => {
    expect(feedingStageForAge(5).id).toBe('0-6m');
    expect(feedingStageForAge(6).id).toBe('6-9m');
    expect(feedingStageForAge(30).id).toBe('2-5y');
  });
});

describe('assessIllness', () => {
  it('flags any danger symptom as urgent', () => {
    expect(assessIllness({ ageMonths: 20, temperatureC: null, symptoms: ['convulsion'] }).level).toBe('urgent');
  });

  it('treats fever under 3 months as urgent', () => {
    expect(assessIllness({ ageMonths: 1, temperatureC: 38.2, symptoms: [] }).level).toBe('urgent');
    expect(assessIllness({ ageMonths: 10, temperatureC: 38.2, symptoms: [] }).level).toBe('see_clinic');
  });

  it('treats low temperature as urgent', () => {
    expect(assessIllness({ ageMonths: 10, temperatureC: 35, symptoms: [] }).level).toBe('urgent');
  });

  it('monitors mild symptoms', () => {
    expect(assessIllness({ ageMonths: 10, temperatureC: 37, symptoms: ['runny_nose'] }).level).toBe('monitor');
  });
});

describe('tracking helpers', () => {
  it('merges birth measurements with logs and reports change', () => {
    const series = growthSeries({ date: '2026-10-01', weightKg: 3.2, lengthCm: 50 }, [
      { measured_on: '2026-12-01', weight_kg: 5.1, length_cm: null, head_cm: 39 },
      { measured_on: '2026-11-01', weight_kg: 4.3, length_cm: 54, head_cm: null },
    ]);
    expect(series.map((p) => p.date)).toEqual(['2026-10-01', '2026-11-01', '2026-12-01']);
    expect(latestWithChange(series, 'weightKg')).toEqual({ value: 5.1, date: '2026-12-01', change: 0.8 });
    expect(latestWithChange(series, 'lengthCm')).toEqual({ value: 54, date: '2026-11-01', change: 4 });
    expect(latestWithChange(series, 'headCm')?.change).toBeNull();
  });

  it('parses optional measurements', () => {
    expect(parseMeasurement('', 0.3, 8)).toBeNull();
    expect(parseMeasurement('3,2', 0.3, 8)).toBe(3.2);
    expect(parseMeasurement('12', 0.3, 8)).toBeUndefined();
    expect(parseMeasurement('abc', 0.3, 8)).toBeUndefined();
  });

  it('counts feeds in the last 24 hours and formats time since', () => {
    const now = new Date('2026-12-23T12:00:00Z');
    const logs = [{ fed_at: '2026-12-23T10:30:00Z' }, { fed_at: '2026-12-22T11:00:00Z' }];
    expect(feedsInLast24h(logs, now)).toHaveLength(1);
    expect(timeSince('2026-12-23T10:30:00Z', now)).toBe('1 h 30 min ago');
    expect(timeSince('2026-12-23T11:50:00Z', now)).toBe('10 min ago');
  });

  it('computes BMI only when weight and length are both present', () => {
    expect(bmiOf({ date: '2026-12-23', weightKg: 6.2, lengthCm: 62.5, headCm: null })).toBe(15.9);
    expect(metricValue({ date: '2026-12-23', weightKg: 6.2, lengthCm: null, headCm: null }, 'bmi')).toBeNull();
    expect(metricValue({ date: '2026-12-23', weightKg: 6.2, lengthCm: null, headCm: null }, 'weightKg')).toBe(6.2);
  });
});
