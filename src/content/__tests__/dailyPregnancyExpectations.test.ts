import { getDailyExpectation } from '@/content/dailyPregnancyExpectations';

describe('getDailyExpectation', () => {
  it('treats gestational age as 0-based days and starts each week on Day 1', () => {
    expect(getDailyExpectation(154)).toMatchObject({
      weekNumber: 22,
      dayOfWeek: 1,
      weekLabel: 'Week 22 · Day 1',
    });
    expect(getDailyExpectation(155)).toMatchObject({
      weekNumber: 22,
      dayOfWeek: 2,
      weekLabel: 'Week 22 · Day 2',
    });
    expect(getDailyExpectation(160)).toMatchObject({
      weekNumber: 22,
      dayOfWeek: 7,
    });
  });

  it('keeps week milestones on the completed-week day', () => {
    const halfway = getDailyExpectation(140);
    expect(halfway.weekNumber).toBe(20);
    expect(halfway.dayOfWeek).toBe(1);
    expect(halfway.headline).toBe('Halfway there · Week 20');
  });
});
