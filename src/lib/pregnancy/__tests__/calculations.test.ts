import { addDays, format } from 'date-fns';

import {
  computePregnancySnapshot,
  formatGestationalAge,
  formatPregnancyWeekDay,
  pregnancyWeekDayDisplay,
} from '@/lib/pregnancy/calculations';

const NOW = new Date(2026, 11, 25, 12, 0, 0);
const ymd = (d: Date) => format(d, 'yyyy-MM-dd');
/** Due date that puts NOW at exactly `weeks` + `days` of gestation. */
const eddAt = (weeks: number, days = 0) => ymd(addDays(NOW, 280 - (weeks * 7 + days)));

describe('computePregnancySnapshot', () => {
  it('counts completed weeks and remainder days from the due date', () => {
    const snapshot = computePregnancySnapshot(eddAt(22, 0), NOW);
    expect(snapshot.gestationalAgeDays).toBe(154);
    expect(snapshot.gestationalAgeWeeks).toBe(22);
    expect(snapshot.gestationalAgeWeekRemainderDays).toBe(0);
  });

  it('advances remainder days through the week', () => {
    const snapshot = computePregnancySnapshot(eddAt(22, 3), NOW);
    expect(snapshot.gestationalAgeWeeks).toBe(22);
    expect(snapshot.gestationalAgeWeekRemainderDays).toBe(3);
  });
});

describe('pregnancy week/day display', () => {
  it('shows Day 1 on the first day of a completed week instead of Day 0', () => {
    expect(pregnancyWeekDayDisplay(22, 0)).toEqual({ week: 22, day: 1 });
    expect(formatPregnancyWeekDay(22, 0)).toBe('Week 22, Day 1');
    expect(formatGestationalAge(22, 0)).toBe('22 weeks 1 day');
  });

  it('shows Day 7 on the last day of the week', () => {
    expect(pregnancyWeekDayDisplay(22, 6)).toEqual({ week: 22, day: 7 });
    expect(formatPregnancyWeekDay(22, 6)).toBe('Week 22, Day 7');
  });

  it('never labels the opening week as Week 0', () => {
    expect(formatPregnancyWeekDay(0, 0)).toBe('Week 1, Day 1');
  });
});
