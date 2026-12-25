import { assessSexualActivityRisks } from '../pregnancyAwareness';
import type { CyclePrediction } from '../engine';

const basePrediction = {
  nextPeriodStart: '2026-06-28',
} as CyclePrediction;

describe('assessSexualActivityRisks', () => {
  it('flags fertile window, emergency contraception window, and STI reminder for unprotected sex on ovulation day', () => {
    const res = assessSexualActivityRisks({
      date: '2026-06-14',
      today: '2026-06-15',
      protection: 'unprotected',
      method: null,
      emergencyContraception: false,
      calendarKind: 'ovulation_estimated',
      isPeriodDelayed: false,
      prediction: basePrediction,
    });

    expect(res.hasDanger).toBe(true);
    expect(res.items.map((i) => i.code)).toEqual(
      expect.arrayContaining([
        'fertile_window_unprotected',
        'emergency_contraception_window',
        'sti_barrier_note',
      ])
    );
    expect(res.suggestedTestDate).toBe('2026-06-28');
  });

  it('flags delayed period pregnancy test when period is delayed and protection was unsure', () => {
    const res = assessSexualActivityRisks({
      date: '2026-06-10',
      today: '2026-07-02',
      protection: 'unsure',
      method: 'Withdrawal',
      emergencyContraception: false,
      calendarKind: 'fertile_estimated',
      isPeriodDelayed: true,
      prediction: basePrediction,
    });

    expect(res.hasDanger).toBe(true);
    expect(res.items.map((i) => i.code)).toContain('delayed_period_pregnancy_test');
    expect(res.items.map((i) => i.code)).not.toContain('emergency_contraception_window');
  });

  it('omits emergency contraception warning when EC was taken and omits STI note when condom was used', () => {
    const res = assessSexualActivityRisks({
      date: '2026-06-14',
      today: '2026-06-14',
      protection: 'protected',
      method: 'Condom',
      emergencyContraception: true,
      calendarKind: 'ovulation_estimated',
      isPeriodDelayed: false,
      prediction: basePrediction,
    });

    expect(res.hasDanger).toBe(false);
    expect(res.items).toHaveLength(0);
    expect(res.suggestedTestDate).toBeNull();
  });
});
