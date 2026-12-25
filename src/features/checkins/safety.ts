/**
 * Rule-based safety prompts for check-in symptoms.
 * Not an AI triage engine. Directs users to seek care for danger signs.
 */

export const CHECKIN_SYMPTOMS = [
  { id: 'nausea', label: 'Nausea' },
  { id: 'fatigue', label: 'Fatigue' },
  { id: 'backache', label: 'Backache' },
  { id: 'headache', label: 'Headache' },
  { id: 'swelling', label: 'Swelling' },
  { id: 'dizziness', label: 'Dizziness' },
  { id: 'reduced_movement', label: 'Baby moving less' },
  { id: 'bleeding', label: 'Vaginal bleeding' },
  { id: 'fluid_leak', label: 'Fluid leak' },
  { id: 'breathing', label: 'Breathing difficulty' },
  { id: 'fever', label: 'Fever' },
  { id: 'vision', label: 'Blurred vision' },
  { id: 'abdominal_pain', label: 'Severe belly pain' },
] as const;

/** Symptoms shown on the Daily Check-in form (design). */
export const CHECKIN_FORM_SYMPTOMS = [
  'nausea',
  'fatigue',
  'backache',
  'headache',
  'swelling',
  'dizziness',
] as const satisfies readonly (typeof CHECKIN_SYMPTOMS)[number]['id'][];

const SYMPTOM_LABELS = Object.fromEntries(
  CHECKIN_SYMPTOMS.map((item) => [item.id, item.label])
) as Record<(typeof CHECKIN_SYMPTOMS)[number]['id'], string>;

export function formatSymptomLabels(symptoms: string[]): string {
  if (!symptoms.length) return '';
  return symptoms.map((id) => SYMPTOM_LABELS[id as keyof typeof SYMPTOM_LABELS] ?? id).join(', ');
}

const URGENT = new Set([
  'reduced_movement',
  'bleeding',
  'fluid_leak',
  'breathing',
  'fever',
  'vision',
  'abdominal_pain',
]);

export type SafetyPrompt = {
  level: 'none' | 'amber' | 'red';
  title: string;
  message: string;
};

export function evaluateCheckInSafety(input: {
  symptoms: string[];
  systolicBp?: number | null;
  diastolicBp?: number | null;
  pain?: number | null;
}): SafetyPrompt {
  const hasUrgent = input.symptoms.some((s) => URGENT.has(s));
  const criticalBp =
    (input.systolicBp != null && input.systolicBp >= 160) ||
    (input.diastolicBp != null && input.diastolicBp >= 110);
  const highBp =
    (input.systolicBp != null && input.systolicBp >= 140) ||
    (input.diastolicBp != null && input.diastolicBp >= 90);

  if (
    criticalBp ||
    input.symptoms.includes('bleeding') ||
    input.symptoms.includes('breathing') ||
    input.symptoms.includes('reduced_movement')
  ) {
    return {
      level: 'red',
      title: 'Seek care now',
      message:
        'Based on what you recorded, contact emergency services or go to the nearest hospital now. Nneka does not replace emergency care.',
    };
  }

  if (hasUrgent || highBp || (input.pain != null && input.pain >= 7)) {
    return {
      level: 'amber',
      title: 'Same-day clinical review recommended',
      message:
        'Please contact your hospital or doctor today. If symptoms worsen, seek emergency care immediately.',
    };
  }

  return {
    level: 'none',
    title: 'Check-in saved',
    message: 'Continue monitoring how you feel and keep your antenatal appointments.',
  };
}
