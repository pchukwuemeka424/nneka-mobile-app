/**
 * Cycle symptom catalogue + self-care tips.
 * CLINICAL REVIEW REQUIRED — educational only. Not diagnostic.
 */

import type { SymptomCategory } from '@/types/database';

export type CycleSymptomDef = {
  code: string;
  label: string;
  category: SymptomCategory;
  /** Shown in PMS tracking (vs. red-flag safety items). */
  pms: boolean;
  /** Red-flag symptoms feed the safety rules. */
  redFlag?: boolean;
  tips: string[];
};

export const CYCLE_SYMPTOMS: CycleSymptomDef[] = [
  // Physical
  {
    code: 'bloating',
    label: 'Bloating',
    category: 'physical',
    pms: true,
    tips: [
      'Reduce very salty foods such as stock cubes, instant noodles and salty snacks for a few days.',
      'Drink water regularly — staying hydrated can ease water retention.',
      'Choose fibre-rich foods like beans, oats, garden egg and leafy vegetables.',
      'Gentle walking can help with trapped wind and bloating.',
    ],
  },
  {
    code: 'headache',
    label: 'Headaches',
    category: 'physical',
    pms: true,
    tips: [
      'Keep regular meals and avoid skipping breakfast.',
      'Drink water through the day and limit caffeine changes.',
      'Rest in a dark, quiet room if the headache is strong.',
      'Paracetamol may help — follow the pack instructions or ask a pharmacist.',
    ],
  },
  {
    code: 'cramps',
    label: 'Cramps',
    category: 'physical',
    pms: true,
    tips: [
      'A warm water bottle or warm towel on the lower tummy can ease cramps.',
      'Gentle stretching, walking or a warm bath may help.',
      'Ibuprofen or paracetamol can help if they are safe for you — ask a pharmacist.',
      'Cramps strong enough to stop daily activities are worth discussing with a clinician.',
    ],
  },
  {
    code: 'breast_tenderness',
    label: 'Breast tenderness',
    category: 'physical',
    pms: true,
    tips: [
      'A well-fitting, supportive bra (including at night) can reduce discomfort.',
      'Reducing caffeine and salty foods may help some people.',
      'A new lump, or tenderness that does not follow your cycle, should be checked by a clinician.',
    ],
  },
  {
    code: 'acne',
    label: 'Acne / skin changes',
    category: 'physical',
    pms: true,
    tips: [
      'Wash your face gently twice a day; avoid harsh scrubs.',
      'Avoid squeezing spots to reduce dark marks and scarring.',
      'Choose non-comedogenic (non-pore-blocking) creams and make-up.',
    ],
  },
  {
    code: 'fatigue',
    label: 'Fatigue',
    category: 'physical',
    pms: true,
    tips: [
      'Aim for a regular bedtime and wake time.',
      'Iron-rich foods (beans, ugu, liver, fish) help, especially if your periods are heavy.',
      'Short walks in daylight can lift energy.',
      'Ongoing tiredness with heavy periods may be a sign of anaemia — ask for a check.',
    ],
  },
  {
    code: 'appetite_changes',
    label: 'Appetite changes / cravings',
    category: 'physical',
    pms: true,
    tips: [
      'Eat regular meals with protein (eggs, beans, fish) to steady energy.',
      'For sweet cravings, try fruit like banana, pawpaw or oranges.',
      'Roasted groundnuts or a small portion of dark chocolate can satisfy cravings.',
    ],
  },
  {
    code: 'back_pain',
    label: 'Lower back pain',
    category: 'physical',
    pms: true,
    tips: [
      'Warmth on the lower back and gentle stretching may help.',
      'Avoid lifting heavy loads on painful days where possible.',
    ],
  },
  {
    code: 'nausea',
    label: 'Nausea',
    category: 'physical',
    pms: true,
    tips: [
      'Small, frequent meals and plain foods (pap, toast, crackers) may be easier.',
      'Ginger tea can help some people with nausea.',
      'If your period is late and you feel sick, consider a pregnancy test.',
    ],
  },
  // Emotional
  {
    code: 'irritability',
    label: 'Irritability',
    category: 'emotional',
    pms: true,
    tips: [
      'Plan lighter days where you can before your period.',
      'Short breaks, deep breathing or a walk can help in tense moments.',
      'Let people close to you know how you are feeling.',
    ],
  },
  {
    code: 'anxiety',
    label: 'Anxiety',
    category: 'emotional',
    pms: true,
    tips: [
      'Slow breathing (breathe in for 4, out for 6) can calm the body.',
      'Reduce caffeine for a few days.',
      'Talk to someone you trust. Persistent anxiety deserves support from a clinician.',
    ],
  },
  {
    code: 'sadness',
    label: 'Low mood / sadness',
    category: 'emotional',
    pms: true,
    tips: [
      'Gentle activity, daylight and time with supportive people can help.',
      'Write down how you feel — it can help you notice patterns.',
      'If low mood is severe, lasts beyond your period, or affects daily life, please speak to a clinician.',
    ],
  },
  {
    code: 'mood_swings',
    label: 'Mood swings',
    category: 'emotional',
    pms: true,
    tips: [
      'Regular meals, sleep and movement help keep mood steadier.',
      'Tracking mood across cycles helps you and your clinician see patterns.',
    ],
  },
  {
    code: 'poor_concentration',
    label: 'Difficulty concentrating',
    category: 'emotional',
    pms: true,
    tips: [
      'Break tasks into smaller steps and use lists or reminders.',
      'Protect your sleep in the days before your period.',
    ],
  },
  // Sleep
  {
    code: 'insomnia',
    label: 'Trouble sleeping',
    category: 'sleep',
    pms: true,
    tips: [
      'Keep a cool, dark room and a regular bedtime.',
      'Avoid caffeine after midday and screens in the last hour before bed.',
    ],
  },
  {
    code: 'excessive_sleep',
    label: 'Sleeping more than usual',
    category: 'sleep',
    pms: true,
    tips: [
      'Rest is okay — try to keep a consistent wake-up time.',
      'Daylight and light movement in the morning can help.',
    ],
  },
  // Digestive
  {
    code: 'constipation',
    label: 'Constipation',
    category: 'digestive',
    pms: true,
    tips: [
      'Drink more water and eat fibre (beans, oats, vegetables, fruit like pawpaw).',
      'Gentle daily movement helps the bowels.',
    ],
  },
  {
    code: 'diarrhoea',
    label: 'Diarrhoea',
    category: 'digestive',
    pms: true,
    tips: [
      'Sip fluids often; oral rehydration salts (ORS) help if diarrhoea is frequent.',
      'Diarrhoea with fever, blood, or lasting more than a few days needs medical advice.',
    ],
  },
  // Red flags (safety rules)
  {
    code: 'heavy_clots',
    label: 'Soaking a pad/tampon every hour, or large clots',
    category: 'physical',
    pms: false,
    redFlag: true,
    tips: [],
  },
  {
    code: 'dizziness_fainting',
    label: 'Dizziness or fainting',
    category: 'physical',
    pms: false,
    redFlag: true,
    tips: [],
  },
  {
    code: 'one_sided_pain',
    label: 'Severe pain on one side of the lower tummy',
    category: 'physical',
    pms: false,
    redFlag: true,
    tips: [],
  },
  {
    code: 'shoulder_tip_pain',
    label: 'Shoulder-tip pain',
    category: 'physical',
    pms: false,
    redFlag: true,
    tips: [],
  },
  {
    code: 'fever',
    label: 'Fever or chills',
    category: 'physical',
    pms: false,
    redFlag: true,
    tips: [],
  },
  {
    code: 'unusual_discharge',
    label: 'Unusual vaginal discharge',
    category: 'other',
    pms: false,
    redFlag: true,
    tips: [],
  },
  {
    code: 'bleeding_after_sex',
    label: 'Bleeding after sex or between periods',
    category: 'other',
    pms: false,
    redFlag: true,
    tips: [],
  },
  {
    code: 'self_harm_thoughts',
    label: 'Thoughts of harming yourself',
    category: 'emotional',
    pms: false,
    redFlag: true,
    tips: [],
  },
];

export const SYMPTOM_BY_CODE = new Map(CYCLE_SYMPTOMS.map((s) => [s.code, s]));

export const PMS_SYMPTOMS = CYCLE_SYMPTOMS.filter((s) => s.pms);
export const RED_FLAG_SYMPTOMS = CYCLE_SYMPTOMS.filter((s) => s.redFlag);

export const SYMPTOM_GROUPS: { category: SymptomCategory; title: string }[] = [
  { category: 'physical', title: 'Physical' },
  { category: 'emotional', title: 'Emotional' },
  { category: 'sleep', title: 'Sleep' },
  { category: 'digestive', title: 'Digestive' },
];

export function symptomLabel(code: string): string {
  return SYMPTOM_BY_CODE.get(code)?.label ?? code.replace(/_/g, ' ');
}
