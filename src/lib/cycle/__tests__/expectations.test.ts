import { computePrediction, delayStatus, phaseForDate } from '../engine';
import { buildExpectations, typicalCrampDays, type ExpectationInput, type ExpectationLog } from '../expectations';
import type { PmsInsights } from '../pms';
import type { PregnancyAwareness } from '../pregnancyAwareness';

const periods = [
  { startDate: '2026-02-26', endDate: '2026-03-02' },
  { startDate: '2026-03-26', endDate: '2026-03-30' },
];
const prediction = computePrediction({
  periods,
  baseline: { cycleLength: 28, periodLength: 5, source: 'user' },
  regularity: 'regular',
})!;

const noPms: PmsInsights = { recurring: [], completedCyclesWithLogs: 0, flags: [] };

const log = (date: string, over: Partial<ExpectationLog> = {}): ExpectationLog => ({
  log_date: date,
  flow: null,
  pain_level: null,
  mood: null,
  energy: null,
  ...over,
});

const awareness = (over: Partial<PregnancyAwareness> = {}): PregnancyAwareness => ({
  activeSinceLastPeriod: false,
  unprotectedSinceLastPeriod: false,
  latestUnprotectedDate: null,
  daysSinceUnprotected: null,
  suggestedTestDate: null,
  withinEmergencyContraceptionWindow: false,
  ...over,
});

function input(today: string, over: Partial<ExpectationInput> = {}): ExpectationInput {
  return {
    today,
    prediction,
    phase: phaseForDate(prediction, today, '2026-03-30'),
    delay: delayStatus(prediction, today),
    periodInProgress: false,
    periodStarts: periods.map((p) => p.startDate),
    logs: [],
    pms: noPms,
    awareness: null,
    ...over,
  };
}

const ids = (i: ExpectationInput) => buildExpectations(i).map((c) => c.id);

describe('buildExpectations', () => {
  it('uses the expected fixture dates', () => {
    expect(prediction.nextPeriodStart).toBe('2026-04-23');
    expect(prediction.fertileStart).toBe('2026-04-04');
  });

  it('suggests a pregnancy test first when late after unprotected sex', () => {
    const cards = buildExpectations(
      input('2026-04-30', {
        awareness: awareness({
          activeSinceLastPeriod: true,
          unprotectedSinceLastPeriod: true,
          latestUnprotectedDate: '2026-04-08',
          suggestedTestDate: '2026-04-23',
        }),
      })
    );
    expect(cards[0]!.id).toBe('late_unprotected');
    expect(cards.map((c) => c.id)).not.toContain('late');
  });

  it('shows a plain late card when no risk is logged', () => {
    expect(ids(input('2026-04-27'))[0]).toBe('late');
  });

  it('puts a positive test above everything and hides late/period cards', () => {
    const result = ids(
      input('2026-04-30', { logs: [log('2026-04-28', { pregnancy_test: 'positive' })] })
    );
    expect(result[0]).toBe('positive_test');
    expect(result).not.toContain('late');
    expect(result).not.toContain('period_soon');
  });

  it('suggests retesting after a negative test while still late', () => {
    expect(
      ids(input('2026-04-30', { logs: [log('2026-04-29', { pregnancy_test: 'negative' })] }))
    ).toContain('negative_test_late');
  });

  it('flags the fertile window and strengthens it with ovulation signs', () => {
    expect(ids(input('2026-04-06'))).toContain('fertile_now');
    const withSigns = ids(input('2026-04-06', { logs: [log('2026-04-06', { discharge: 'egg_white' })] }));
    expect(withSigns).toContain('ovulation_signs');
    expect(withSigns).not.toContain('fertile_now');
  });

  it('gives a PMS heads-up before the next period', () => {
    const pms: PmsInsights = {
      recurring: [
        { code: 'bloating', label: 'Bloating', cyclesWithSymptom: 2, cyclesConsidered: 2, averageSeverity: 2, maxSeverity: 2 },
      ],
      completedCyclesWithLogs: 2,
      flags: [],
    };
    const result = ids(input('2026-04-21', { pms }));
    expect(result).toContain('pms_heads_up');
    expect(result).toContain('period_soon');
  });

  it('advises seeing a doctor after 90 days without a period', () => {
    expect(ids(input('2026-06-25'))[0]).toBe('absent_90');
  });

  it('learns typical cramp days from past period logs', () => {
    const logs = [
      log('2026-02-26', { pain_level: 7 }),
      log('2026-02-27', { pain_level: 5 }),
      log('2026-03-26', { pain_level: 8 }),
      log('2026-03-27', { pain_level: 4 }),
    ];
    const i = input('2026-04-22', { logs });
    expect(typicalCrampDays(i)).toEqual([1]);
    expect(ids(i)).toContain('cramp_pattern');
  });

  it('prompts a log when today has none', () => {
    expect(ids(input('2026-04-12'))).toContain('log_today');
    expect(ids(input('2026-04-12', { logs: [log('2026-04-12')] }))).not.toContain('log_today');
  });
});
