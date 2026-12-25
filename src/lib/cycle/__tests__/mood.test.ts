import { addDaysKey } from '../dates';
import { computePrediction, type PeriodRecord } from '../engine';
import { historicalPhase, moodByPhase, moodPatternNote, recentLowMoodDays, type MoodLog } from '../mood';

const periods: PeriodRecord[] = [
  { startDate: '2026-10-01', endDate: '2026-10-05' },
  { startDate: '2026-10-29', endDate: '2026-11-02' },
  { startDate: '2026-11-26', endDate: '2026-11-30' },
];
const prediction = computePrediction({ periods, baseline: { cycleLength: 28, periodLength: 5, source: 'user' } });

describe('historicalPhase', () => {
  it('uses recorded next starts for completed cycles', () => {
    expect(historicalPhase(periods, '2026-10-03', prediction)).toBe('menstrual');
    expect(historicalPhase(periods, '2026-10-08', prediction)).toBe('follicular');
    expect(historicalPhase(periods, '2026-10-15', prediction)).toBe('ovulatory'); // 29 Oct − 14
    expect(historicalPhase(periods, '2026-10-22', prediction)).toBe('luteal');
  });

  it('uses the prediction for the current cycle and returns null when late or before history', () => {
    expect(historicalPhase(periods, '2026-12-20', prediction)).toBe('luteal');
    expect(historicalPhase(periods, '2027-01-02', prediction)).toBeNull();
    expect(historicalPhase(periods, '2026-09-01', prediction)).toBeNull();
  });
});

describe('moodByPhase', () => {
  const logs: MoodLog[] = [];
  for (const start of ['2026-10-01', '2026-10-29']) {
    for (let i = 0; i < 3; i += 1) logs.push({ log_date: addDaysKey(start, i + 6), mood: 4, energy: 4 }); // follicular
    for (let i = 0; i < 3; i += 1) logs.push({ log_date: addDaysKey(start, i + 20), mood: 2, energy: 3 }); // luteal
  }

  it('averages mood and energy per phase', () => {
    const r = moodByPhase(logs, periods, prediction);
    expect(r.find((p) => p.phase === 'follicular')).toMatchObject({ days: 6, mood: 4, energy: 4 });
    expect(r.find((p) => p.phase === 'luteal')).toMatchObject({ days: 6, mood: 2, energy: 3 });
    expect(r.find((p) => p.phase === 'ovulatory')?.mood).toBeNull();
  });

  it('describes a clear pattern without diagnosing', () => {
    const note = moodPatternNote(moodByPhase(logs, periods, prediction));
    expect(note).toMatch(/lower in the week or two before your period/);
    expect(note).not.toMatch(/PMDD|depress/i);
  });

  it('stays quiet without a clear difference', () => {
    const flat = logs.map((l) => ({ ...l, mood: 3 }));
    expect(moodPatternNote(moodByPhase(flat, periods, prediction))).toBeNull();
  });
});

describe('recentLowMoodDays', () => {
  it('counts low days within the window only', () => {
    const logs: MoodLog[] = [
      { log_date: '2026-12-23', mood: 1, energy: null },
      { log_date: '2026-12-15', mood: 2, energy: null },
      { log_date: '2026-12-01', mood: 1, energy: null },
      { log_date: '2026-12-20', mood: 4, energy: null },
    ];
    expect(recentLowMoodDays(logs, '2026-12-23')).toBe(2);
  });
});
