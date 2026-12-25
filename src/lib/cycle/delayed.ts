/**
 * Maps delayed-period questionnaire answers to educational guidance codes.
 * Never produces a diagnosis. Infection is a separate assessment path, never a
 * cause of a late period.
 * CLINICAL REVIEW REQUIRED.
 */

import type {
  DelayedAnswer,
  DelayedQuestionId,
  GuidanceCode,
} from '@/content/cycle/delayed';
import type { DelayStatus } from './engine';

export type DelayedAnswers = Partial<Record<DelayedQuestionId, DelayedAnswer>>;

export type DelayedGuidanceInput = {
  answers: DelayedAnswers;
  delay: Pick<DelayStatus, 'tier' | 'daysLate' | 'daysSinceLastPeriodStart'>;
  /** Days since the most recent logged unprotected/unsure intercourse, if known. */
  daysSinceUnprotectedSex?: number | null;
  isIrregular?: boolean;
};

export type DelayedGuidance = {
  codes: GuidanceCode[];
  possiblePregnancy: boolean;
  urgent: boolean;
};

export function evaluateDelayedPeriod(input: DelayedGuidanceInput): DelayedGuidance {
  const a = input.answers;
  const codes: GuidanceCode[] = [];
  const add = (code: GuidanceCode) => {
    if (!codes.includes(code)) codes.push(code);
  };

  const sexuallyActive = a.sexually_active === 'yes' || a.sexually_active === 'unsure';
  const test = a.pregnancy_test;
  const possiblePregnancy = sexuallyActive || test === 'positive';
  const pain = a.pelvic_pain === 'yes';

  if (possiblePregnancy && pain) add('ectopic_warning');

  if (test === 'positive') {
    add('positive_test_next_steps');
  } else if (sexuallyActive) {
    if (test === 'negative') {
      add('pregnancy_test_retest');
    } else {
      add('pregnancy_test_recommended');
    }
    if (input.daysSinceUnprotectedSex != null && input.daysSinceUnprotectedSex < 21) {
      add('pregnancy_test_wait');
    }
    if (input.daysSinceUnprotectedSex != null && input.daysSinceUnprotectedSex <= 5) {
      add('emergency_contraception_info');
    }
  }

  if (pain) add('pain_assessment');
  if (a.unusual_discharge === 'yes') add('infection_assessment');
  if (a.abnormal_bleeding === 'yes') add('abnormal_bleeding_assessment');
  if (a.stress === 'yes') add('stress_info');
  if (a.new_medication === 'yes') add('medication_info');
  if (a.weight_change === 'yes') add('weight_exercise_info');

  if (input.delay.daysSinceLastPeriodStart >= 90) add('absent_90_evaluation');
  if (input.isIrregular) add('irregular_cycle_assessment');

  add('general_variation');

  return {
    codes,
    possiblePregnancy,
    urgent: codes.includes('ectopic_warning'),
  };
}
