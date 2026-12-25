import { evaluateDelayedPeriod } from '../delayed';
import { addDaysKey } from '../dates';
import { computePrediction } from '../engine';
import { analysePms, upcomingPmsMessage, type SymptomHistoryEntry } from '../pms';
import { assessPregnancyAwareness } from '../pregnancyAwareness';
import { evaluateCycleSafety, regionActions } from '../safety';

function pmsEntry(code: string, cycleStart: string, nextStart: string, daysBefore: number, severity = 2): SymptomHistoryEntry {
  return {
    symptom_code: code,
    severity,
    log_date: addDaysKey(nextStart, -daysBefore),
    cycle_start_date: cycleStart,
    next_start_date: nextStart,
    days_before_next_period: daysBefore,
  };
}

const C1 = ['2026-01-01', '2026-01-29'] as const;
const C2 = ['2026-01-29', '2026-02-26'] as const;
const C3 = ['2026-02-26', '2026-03-26'] as const;

describe('PMS intelligence', () => {
  it('finds symptoms recurring before at least 2 of the last 3 periods', () => {
    const insights = analysePms([
      pmsEntry('bloating', ...C1, 3),
      pmsEntry('bloating', ...C2, 2),
      pmsEntry('headache', ...C2, 4),
      pmsEntry('headache', ...C3, 1),
      pmsEntry('acne', ...C3, 2),
    ]);
    const codes = insights.recurring.map((r) => r.code).sort();
    expect(codes).toEqual(['bloating', 'headache']);
    expect(insights.completedCyclesWithLogs).toBe(3);
  });

  it('ignores symptoms outside the premenstrual window', () => {
    const insights = analysePms([pmsEntry('bloating', ...C1, 12), pmsEntry('bloating', ...C2, 14)]);
    expect(insights.recurring).toHaveLength(0);
  });

  it('suggests assessment for severe recurring mood symptoms without diagnosing', () => {
    const insights = analysePms([
      pmsEntry('sadness', ...C1, 2, 3),
      pmsEntry('anxiety', ...C2, 3, 3),
    ]);
    const flag = insights.flags.find((f) => f.code === 'severe_premenstrual_mood');
    expect(flag).toBeDefined();
    expect(flag!.message).toMatch(/cannot diagnose/);
  });

  it('builds a personalised heads-up only in the premenstrual window', () => {
    const insights = analysePms([
      pmsEntry('bloating', ...C1, 3),
      pmsEntry('bloating', ...C2, 2),
      pmsEntry('headache', ...C1, 3),
      pmsEntry('headache', ...C2, 2),
    ]);
    const msg = upcomingPmsMessage(insights, 4)!;
    expect(msg.body).toMatch(/bloating and headache/);
    expect(msg.body).toMatch(/last two periods/);
    expect(upcomingPmsMessage(insights, 12)).toBeNull();
    expect(upcomingPmsMessage(insights, null)).toBeNull();
  });
});

describe('safety escalation', () => {
  it('returns no alert for ordinary symptoms', () => {
    const r = evaluateCycleSafety({ region: 'NG', symptoms: ['bloating'], painLevel: 3, flow: 'moderate' });
    expect(r.level).toBe('none');
    expect(r.actions).toHaveLength(0);
  });

  it('escalates possible ectopic pregnancy to emergency (NG → 112)', () => {
    const r = evaluateCycleSafety({
      region: 'NG',
      symptoms: ['one_sided_pain', 'dizziness_fainting'],
      painLevel: 9,
      possiblePregnancy: true,
    });
    expect(r.level).toBe('emergency');
    expect(r.actions[0]).toEqual({ kind: 'call', label: 'Call 112', number: '112' });
  });

  it('uses 112 and SOS for Nigeria emergencies', () => {
    const r = evaluateCycleSafety({ region: 'NG', symptoms: ['heavy_clots', 'dizziness_fainting'] });
    expect(r.level).toBe('emergency');
    expect(r.actions.map((a) => a.label)).toEqual(expect.arrayContaining(['Call 112', 'Emergency SOS']));
  });

  it('routes urgent Nigeria cases to nearest hospital and doctor', () => {
    const r = evaluateCycleSafety({ region: 'NG', symptoms: [], painLevel: 9 });
    expect(r.level).toBe('urgent');
    expect(r.actions.map((a) => a.label)).toEqual(expect.arrayContaining(['Nearest hospital', 'Talk to a doctor']));
  });

  it('treats self-harm thoughts as an emergency with support guidance', () => {
    const r = evaluateCycleSafety({ region: 'NG', symptoms: ['self_harm_thoughts'] });
    expect(r.level).toBe('emergency');
    expect(r.message).toMatch(/112/);
  });

  it('recommends a GP for 90 days without a period', () => {
    const r = evaluateCycleSafety({ region: 'UK', symptoms: [], daysSinceLastPeriodStart: 95 });
    expect(r.level).toBe('gp');
    expect(r.reasons).toContain('absent_periods_90_days');
  });

  it('separates infection signs from late periods', () => {
    const r = evaluateCycleSafety({ region: 'NG', symptoms: ['unusual_discharge'] });
    expect(r.level).toBe('gp');
    const urgent = evaluateCycleSafety({ region: 'NG', symptoms: ['unusual_discharge', 'fever'] });
    expect(urgent.level).toBe('urgent');
  });

  it('returns no actions below GP level', () => {
    expect(regionActions('UK', 'info')).toEqual([]);
  });
});

describe('delayed period guidance', () => {
  const delay = { tier: 'late' as const, daysLate: 8, daysSinceLastPeriodStart: 36 };

  it('always includes general variation and never diagnoses', () => {
    const g = evaluateDelayedPeriod({ answers: {}, delay });
    expect(g.codes).toContain('general_variation');
    expect(g.possiblePregnancy).toBe(false);
  });

  it('recommends a test when sexually active', () => {
    const g = evaluateDelayedPeriod({ answers: { sexually_active: 'yes', pregnancy_test: 'not_taken' }, delay });
    expect(g.codes).toContain('pregnancy_test_recommended');
    expect(g.possiblePregnancy).toBe(true);
  });

  it('flags ectopic warning for pain when pregnancy is possible', () => {
    const g = evaluateDelayedPeriod({ answers: { sexually_active: 'yes', pelvic_pain: 'yes' }, delay });
    expect(g.codes[0]).toBe('ectopic_warning');
    expect(g.urgent).toBe(true);
  });

  it('suggests a retest after a negative test', () => {
    const g = evaluateDelayedPeriod({ answers: { sexually_active: 'yes', pregnancy_test: 'negative' }, delay });
    expect(g.codes).toContain('pregnancy_test_retest');
  });

  it('includes emergency contraception info within 5 days', () => {
    const g = evaluateDelayedPeriod({ answers: { sexually_active: 'yes' }, delay, daysSinceUnprotectedSex: 3 });
    expect(g.codes).toEqual(expect.arrayContaining(['emergency_contraception_info', 'pregnancy_test_wait']));
  });

  it('keeps infection as its own assessment path', () => {
    const g = evaluateDelayedPeriod({ answers: { unusual_discharge: 'yes' }, delay });
    expect(g.codes).toContain('infection_assessment');
  });

  it('recommends evaluation after 90 days', () => {
    const g = evaluateDelayedPeriod({ answers: {}, delay: { tier: 'absent_90', daysLate: 62, daysSinceLastPeriodStart: 92 } });
    expect(g.codes).toContain('absent_90_evaluation');
  });
});

describe('pregnancy awareness', () => {
  const prediction = computePrediction({
    periods: [{ startDate: '2026-03-01' }, { startDate: '2026-03-29' }],
    baseline: { cycleLength: 28, periodLength: 5, source: 'user' },
  });

  it('suggests a test date from the earlier of expected period and 21 days after sex', () => {
    const a = assessPregnancyAwareness({
      entries: [{ id: '1', activity_date: '2026-04-10', details: { protection: 'unprotected' } }],
      lastPeriodStart: '2026-03-29',
      prediction,
      today: '2026-04-12',
    });
    expect(a.unprotectedSinceLastPeriod).toBe(true);
    expect(a.suggestedTestDate).toBe('2026-04-26'); // predicted period, before 2026-05-01
    expect(a.withinEmergencyContraceptionWindow).toBe(true);
  });

  it('ignores protected sex and entries before the last period', () => {
    const a = assessPregnancyAwareness({
      entries: [
        { id: '1', activity_date: '2026-04-10', details: { protection: 'protected' } },
        { id: '2', activity_date: '2026-03-10', details: { protection: 'unprotected' } },
      ],
      lastPeriodStart: '2026-03-29',
      prediction,
      today: '2026-04-12',
    });
    expect(a.activeSinceLastPeriod).toBe(true);
    expect(a.unprotectedSinceLastPeriod).toBe(false);
    expect(a.suggestedTestDate).toBeNull();
  });

  it('treats unsure protection as unprotected', () => {
    const a = assessPregnancyAwareness({
      entries: [{ id: '1', activity_date: '2026-04-01', details: { protection: 'unsure' } }],
      lastPeriodStart: '2026-03-29',
      prediction,
      today: '2026-04-12',
    });
    expect(a.unprotectedSinceLastPeriod).toBe(true);
    expect(a.withinEmergencyContraceptionWindow).toBe(false);
  });
});
