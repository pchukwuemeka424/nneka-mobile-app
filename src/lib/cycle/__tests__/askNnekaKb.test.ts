// Tests the Deno Edge Function knowledge base and safety screening (plain TS, no Deno APIs).
import { INTENTS, matchIntents, personalLine, type CycleContext } from '../../../../supabase/functions/ask-nneka/kb';
import { screenQuestion } from '../../../../supabase/functions/ask-nneka/safety';

const consented: CycleContext = {
  consented: true,
  region: 'UK',
  has_prediction: true,
  cycle_day: 11,
  phase: 'follicular',
  next_period_start: '2027-01-10',
  days_late: 0,
  ovulation_date: '2026-12-27',
  fertile_start: '2026-12-22',
  fertile_end: '2026-12-28',
  confidence: 'medium',
  is_irregular: false,
  baseline_length: 28,
  recurring_pms: ['bloating', 'headache'],
};

const top = (q: string) => matchIntents(q)[0]?.intent.id;

describe('Ask Nneka intent matching', () => {
  it.each([
    ['When is my next period?', 'next_period'],
    ['Why is my period late?', 'late_period'],
    ['Are there safe days to have sex?', 'safe_days'],
    ['How can I ease cramps?', 'cramps'],
    ['What should I eat on my period?', 'nutrition'],
    ['When should I take a pregnancy test?', 'pregnancy_test'],
    ['the condom broke last night', 'emergency_contraception'],
    ['I get bloating and mood swings before my period', 'pms'],
  ])('%s → %s', (q, id) => {
    expect(top(q)).toBe(id);
  });

  it('does not match single words inside other words', () => {
    expect(matchIntents('I feel the heat').some((m) => m.intent.id === 'nutrition')).toBe(false);
  });

  it('returns nothing for unrelated questions', () => {
    expect(matchIntents('what is the capital of France')).toHaveLength(0);
  });
});

describe('Ask Nneka answers', () => {
  const answer = (id: string, ctx: CycleContext) => INTENTS.find((i) => i.id === id)!.answer(ctx);

  it('never labels safe days', () => {
    for (const intent of INTENTS) {
      const a = intent.answer(consented);
      expect(`${a.title} ${a.body}`).not.toMatch(/\bsafe (day|period)s? (are|is) /i);
    }
    expect(answer('safe_days', consented).body).toMatch(/There are no "safe days"/);
    expect(answer('fertile_window', consented).body).toMatch(/not contraception/);
  });

  it('personalises only with consent', () => {
    expect(answer('next_period', consented).title).toMatch(/10 Jan/);
    const noConsent = answer('next_period', { consented: false, region: 'UK' });
    expect(noConsent.body).not.toMatch(/10 Jan/);
    expect(personalLine({ consented: false, region: 'NG' })).toBeNull();
  });

  it('uses recurring PMS symptoms when consented', () => {
    expect(answer('pms', consented).body).toMatch(/bloating and headaches/);
  });

  it('describes a late period from context', () => {
    const late = answer('next_period', { ...consented, phase: 'late', days_late: 4 });
    expect(late.body).toMatch(/4 days later/);
  });
});

describe('Ask Nneka safety screening', () => {
  it('escalates self-harm to emergency with support guidance', () => {
    const r = screenQuestion('I want to kill myself', 'UK');
    expect(r.level).toBe('emergency');
    expect(r.message).toMatch(/local emergency number/i);
  });

  it('flags ectopic warning signs', () => {
    const r = screenQuestion('my period is late and I have severe pain on one side and I fainted', 'NG');
    expect(r.level).toBe('emergency');
    expect(r.actions[0]).toMatchObject({ number: '112' });
  });

  it('flags very heavy bleeding as urgent and with fainting as emergency', () => {
    expect(screenQuestion('I am soaking a pad every hour', 'UK').level).toBe('urgent');
    expect(screenQuestion('soaking pads and I feel dizzy', 'UK').level).toBe('emergency');
  });

  it('does not alarm for ordinary questions', () => {
    expect(screenQuestion('how can I ease mild cramps', 'UK').level).toBe('none');
    expect(screenQuestion('when is my next period', 'NG').level).toBe('none');
  });
});
