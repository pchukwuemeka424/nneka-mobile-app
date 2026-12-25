/**
 * Mood diary vocabulary. Codes are stored; labels are display-only.
 * CLINICAL REVIEW REQUIRED for the support wording below.
 */

export type MoodTag = { code: string; label: string; tone: 'positive' | 'neutral' | 'difficult' };

export const MOOD_TAGS: MoodTag[] = [
  { code: 'calm', label: 'Calm', tone: 'positive' },
  { code: 'happy', label: 'Happy', tone: 'positive' },
  { code: 'confident', label: 'Confident', tone: 'positive' },
  { code: 'motivated', label: 'Motivated', tone: 'positive' },
  { code: 'social', label: 'Social', tone: 'positive' },
  { code: 'tired', label: 'Tired', tone: 'neutral' },
  { code: 'sensitive', label: 'Sensitive', tone: 'neutral' },
  { code: 'unfocused', label: 'Unfocused', tone: 'neutral' },
  { code: 'irritable', label: 'Irritable', tone: 'difficult' },
  { code: 'anxious', label: 'Anxious', tone: 'difficult' },
  { code: 'low', label: 'Low', tone: 'difficult' },
  { code: 'tearful', label: 'Tearful', tone: 'difficult' },
  { code: 'overwhelmed', label: 'Overwhelmed', tone: 'difficult' },
  { code: 'lonely', label: 'Lonely', tone: 'difficult' },
];

export const MOOD_TAG_BY_CODE = new Map(MOOD_TAGS.map((t) => [t.code, t]));

export function moodTagLabel(code: string): string {
  return MOOD_TAG_BY_CODE.get(code)?.label ?? code.replace(/_/g, ' ');
}

export const MOOD_SCALE = ['Very low', 'Low', 'Okay', 'Good', 'Great'] as const;
export const ENERGY_SCALE = ['Exhausted', 'Tired', 'Steady', 'Energised', 'Full of energy'] as const;

/** Shown when low mood is logged repeatedly. Signposting only. */
export const LOW_MOOD_SUPPORT = {
  title: 'You have logged low mood often lately',
  body:
    'Mood can change across the cycle, but feeling low most days is worth talking about. A doctor or health worker can help, including with severe premenstrual mood changes. If you ever feel unsafe or think about harming yourself, get help now.',
};
