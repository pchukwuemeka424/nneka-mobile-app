/**
 * Rule-based escalation for menstrual and early-pregnancy warning signs.
 * Not AI triage, never a diagnosis. Region decides which services to show.
 * CLINICAL REVIEW REQUIRED.
 */

import type { CycleRegion, FlowIntensity } from '@/types/database';

export type SafetyLevel = 'none' | 'info' | 'gp' | 'urgent' | 'emergency';

export type SafetyAction =
  | { kind: 'call'; label: string; number: string }
  | { kind: 'link'; label: string; url: string }
  | { kind: 'route'; label: string; href: string };

export type SafetyResult = {
  level: SafetyLevel;
  title: string;
  message: string;
  reasons: string[];
  actions: SafetyAction[];
};

export type SafetyInput = {
  region: CycleRegion;
  symptoms: string[];
  flow?: FlowIntensity | null;
  painLevel?: number | null;
  /** Sexually active since last period without reliable contraception, or a positive test. */
  possiblePregnancy?: boolean;
  daysSinceLastPeriodStart?: number | null;
  isIrregular?: boolean;
  /** Number of completed cycles that were irregular in a row. */
  irregularCycleCount?: number;
  heavyFlowCycles?: number;
};

const LEVEL_ORDER: Record<SafetyLevel, number> = { none: 0, info: 1, gp: 2, urgent: 3, emergency: 4 };

export function regionActions(region: CycleRegion, level: SafetyLevel): SafetyAction[] {
  if (level === 'none' || level === 'info') return [];
  if (region === 'NG') {
    if (level === 'emergency') {
      return [
        { kind: 'call', label: 'Call 112', number: '112' },
        { kind: 'route', label: 'Emergency SOS', href: '/sos' },
        { kind: 'route', label: 'Nearest hospital', href: '/hospital' },
      ];
    }
    if (level === 'urgent') {
      return [
        { kind: 'route', label: 'Nearest hospital', href: '/hospital' },
        { kind: 'route', label: 'Talk to a doctor', href: '/doctors' },
      ];
    }
    return [{ kind: 'route', label: 'Talk to a doctor', href: '/doctors' }];
  }
  if (level === 'emergency') {
    return [
      { kind: 'route', label: 'Emergency SOS', href: '/sos' },
      { kind: 'route', label: 'Nearest hospital', href: '/hospital' },
    ];
  }
  if (level === 'urgent') {
    return [
      { kind: 'route', label: 'Nearest hospital', href: '/hospital' },
      { kind: 'route', label: 'Talk to a doctor', href: '/doctors' },
    ];
  }
  return [{ kind: 'route', label: 'Talk to a doctor', href: '/doctors' }];
}

function emergencyLine(region: CycleRegion): string {
  if (region === 'NG') return 'Call 112 or go to the nearest hospital emergency unit now.';
  return 'Call your local emergency number or go to the nearest hospital emergency unit now.';
}

function urgentLine(region: CycleRegion): string {
  if (region === 'NG') return 'Please see a doctor or visit a hospital today.';
  return 'Please see a doctor or visit a health facility today.';
}

function gpLine(_region: CycleRegion): string {
  return 'Book an appointment with a doctor or gynaecology clinic.';
}

export function evaluateCycleSafety(input: SafetyInput): SafetyResult {
  const s = new Set(input.symptoms);
  const pain = input.painLevel ?? 0;
  const severePain = pain >= 8;
  const heavy = input.flow === 'heavy' || s.has('heavy_clots');
  const faint = s.has('dizziness_fainting');
  const oneSided = s.has('one_sided_pain');
  const shoulder = s.has('shoulder_tip_pain');

  let level: SafetyLevel = 'none';
  const reasons: string[] = [];
  let title = '';
  let message = '';
  const raise = (next: SafetyLevel, reason: string, t: string, m: string) => {
    reasons.push(reason);
    if (LEVEL_ORDER[next] > LEVEL_ORDER[level]) {
      level = next;
      title = t;
      message = m;
    }
  };

  if (s.has('self_harm_thoughts')) {
    raise(
      'emergency',
      'self_harm_thoughts',
      'You deserve support right now',
      `If you might act on these thoughts, please get help now. ${emergencyLine(input.region)} Tell someone you trust how you are feeling.`
    );
  }

  if (input.possiblePregnancy && (oneSided || severePain) && (faint || shoulder)) {
    raise(
      'emergency',
      'ectopic_warning_signs',
      'Get emergency care now',
      `Severe one-sided tummy pain with fainting or shoulder-tip pain when pregnancy is possible can be a sign of an ectopic pregnancy, which is an emergency. ${emergencyLine(input.region)}`
    );
  } else if (input.possiblePregnancy && (oneSided || shoulder)) {
    raise(
      'urgent',
      'possible_ectopic',
      'Get medical advice today',
      `One-sided tummy pain or shoulder-tip pain when you might be pregnant needs to be checked the same day. ${urgentLine(input.region)} If the pain becomes severe or you feel faint: ${emergencyLine(input.region)}`
    );
  }

  if (heavy && faint) {
    raise(
      'emergency',
      'heavy_bleeding_with_faintness',
      'Get emergency care now',
      `Very heavy bleeding with dizziness or fainting can mean significant blood loss. ${emergencyLine(input.region)}`
    );
  } else if (s.has('heavy_clots')) {
    raise(
      'urgent',
      'very_heavy_bleeding',
      'Very heavy bleeding needs checking',
      `Soaking a pad or tampon every hour for several hours, or passing large clots, should be assessed today. ${urgentLine(input.region)}`
    );
  }

  if (severePain && !reasons.includes('ectopic_warning_signs')) {
    raise(
      'urgent',
      'severe_pelvic_pain',
      'Severe pelvic pain',
      `Severe pain in your tummy or pelvis that painkillers do not ease needs medical assessment. ${urgentLine(input.region)}`
    );
  }

  if (s.has('fever') && (pain >= 5 || s.has('unusual_discharge'))) {
    raise(
      'urgent',
      'fever_with_pelvic_symptoms',
      'Fever with pelvic symptoms',
      `Fever with pelvic pain or unusual discharge can be a sign of an infection that needs treatment. ${urgentLine(input.region)}`
    );
  }

  if (s.has('unusual_discharge')) {
    raise(
      'gp',
      'unusual_discharge',
      'Unusual discharge',
      `Changes in discharge (colour, smell, itching) can have several causes, including infections that are easy to treat. ${gpLine(input.region)}${input.region === 'UK' ? ' A sexual health clinic can also help.' : ''}`
    );
  }

  if (s.has('bleeding_after_sex')) {
    raise(
      'gp',
      'abnormal_bleeding',
      'Bleeding after sex or between periods',
      `Bleeding after sex or between periods should be checked by a clinician. ${gpLine(input.region)}`
    );
  }

  if ((input.daysSinceLastPeriodStart ?? 0) >= 90) {
    raise(
      'gp',
      'absent_periods_90_days',
      'No period for 3 months',
      `Not having a period for 3 months or more should be checked by a doctor, even if pregnancy is unlikely. ${gpLine(input.region)}`
    );
  }

  if (input.isIrregular && (input.irregularCycleCount ?? 0) >= 3) {
    raise(
      'gp',
      'persistent_irregular_cycles',
      'Your cycles have been irregular for a while',
      `Cycles that keep changing a lot can have many causes. A doctor can check what might be going on. ${gpLine(input.region)}`
    );
  }

  if ((input.heavyFlowCycles ?? 0) >= 2 && level === 'none') {
    raise(
      'gp',
      'recurrent_heavy_periods',
      'Heavy periods most cycles',
      `Heavy periods that keep happening can lead to low iron and are worth discussing. ${gpLine(input.region)}`
    );
  }

  if (level === 'none') {
    return { level, title: '', message: '', reasons, actions: [] };
  }
  return { level, title, message, reasons, actions: regionActions(input.region, level) };
}
