import { nairaToKobo, refundOutcomeForCancel, splitEarning } from '../money';

describe('splitEarning', () => {
  it('takes a 10% commission', () => {
    expect(splitEarning(1_500_000)).toEqual({ grossKobo: 1_500_000, commissionKobo: 150_000, netKobo: 1_350_000 });
  });

  it('rounds commission to the nearest kobo and keeps net + commission = gross', () => {
    const split = splitEarning(12_345);
    expect(split.commissionKobo).toBe(1_235);
    expect(split.commissionKobo + split.netKobo).toBe(12_345);
  });
});

describe('refundOutcomeForCancel', () => {
  const now = new Date('2026-12-24T10:00:00Z');
  const paid = (hoursAhead: number) => ({
    payment_status: 'paid',
    price_kobo: 1_000_000,
    scheduled_at: new Date(now.getTime() + hoursAhead * 3_600_000).toISOString(),
  });

  it('refunds automatically when the patient cancels 24+ hours ahead', () => {
    expect(refundOutcomeForCancel(paid(24), 'patient', now)).toBe('auto');
    expect(refundOutcomeForCancel(paid(72), 'patient', now)).toBe('auto');
  });

  it('sends late patient cancellations to the doctor for review', () => {
    expect(refundOutcomeForCancel(paid(23.9), 'patient', now)).toBe('review');
    expect(refundOutcomeForCancel(paid(1), 'patient', now)).toBe('review');
  });

  it('always refunds automatically when the doctor cancels', () => {
    expect(refundOutcomeForCancel(paid(1), 'provider', now)).toBe('auto');
  });

  it('has nothing to refund for unpaid bookings', () => {
    expect(refundOutcomeForCancel({ ...paid(48), payment_status: 'pending' }, 'patient', now)).toBe('none');
    expect(refundOutcomeForCancel({ ...paid(48), price_kobo: null }, 'provider', now)).toBe('none');
  });
});

describe('nairaToKobo', () => {
  it('converts and rounds', () => {
    expect(nairaToKobo(1000)).toBe(100_000);
    expect(nairaToKobo(10.555)).toBe(1_056);
  });
});
