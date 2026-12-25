/**
 * Educational childhood illness guidance, birth to 5 years.
 * Danger signs follow WHO IMCI (Integrated Management of Childhood Illness) general danger signs.
 * This is not a diagnosis tool. CLINICAL REVIEW REQUIRED.
 */

export const DANGER_SIGNS: string[] = [
  'Not able to drink or breastfeed',
  'Vomits everything',
  'Has had a fit (convulsion)',
  'Very sleepy, floppy or hard to wake',
  'Fast or difficult breathing, or chest pulls in when breathing',
  'Any fever in a baby under 3 months',
  'Feels cold or temperature below 35.5°C',
  'Yellow skin in the first day, or yellow palms and soles',
  'Blood in stool, or sunken eyes with diarrhoea',
  'Red, swollen or pus-filled umbilical cord area',
];

export type IllnessGuide = {
  id: string;
  title: string;
  homeCare: string[];
  goNow: string[];
  clinicallyReviewed: false;
};

export const ILLNESS_GUIDES: IllnessGuide[] = [
  {
    id: 'fever',
    title: 'Fever',
    homeCare: [
      'Dress your child lightly and keep the room airy.',
      'Keep breastfeeding and give more fluids.',
      'In Nigeria, every fever should be tested for malaria at a clinic — do not guess.',
      'Only give fever medicine a health worker has advised, at the dose on the pack for your child’s age.',
    ],
    goNow: ['Baby is under 3 months', 'Fever with any danger sign', 'Fever lasting more than 2 days'],
    clinicallyReviewed: false,
  },
  {
    id: 'diarrhoea',
    title: 'Diarrhoea',
    homeCare: [
      'Give ORS (oral rehydration solution) after every loose stool.',
      'Ask your clinic for zinc tablets and give them for the full course.',
      'Keep breastfeeding and feeding — do not stop food.',
      'Wash hands with soap after nappy changes and before food.',
    ],
    goNow: ['Blood in stool', 'Sunken eyes, very weak or not drinking', 'Diarrhoea for 14 days or more'],
    clinicallyReviewed: false,
  },
  {
    id: 'cough',
    title: 'Cough & cold',
    homeCare: [
      'Keep breastfeeding and give warm fluids to older children.',
      'Clear a blocked nose with saline drops before feeds.',
      'Keep your child away from smoke, including cooking smoke.',
    ],
    goNow: ['Fast or noisy breathing', 'Chest pulls in when breathing', 'Cough for more than 2 weeks'],
    clinicallyReviewed: false,
  },
  {
    id: 'malaria',
    title: 'Malaria prevention',
    homeCare: [
      'Your child should sleep under an insecticide-treated net every night.',
      'Clear standing water and bushes near the house.',
      'Get every fever tested at a clinic — early treatment saves lives.',
    ],
    goNow: ['Fever with fits, very sleepy or unable to drink', 'Very pale palms or yellow eyes'],
    clinicallyReviewed: false,
  },
  {
    id: 'vomiting',
    title: 'Vomiting',
    homeCare: [
      'Give small, frequent sips of breast milk, ORS or water.',
      'Offer light food again once vomiting settles.',
    ],
    goNow: ['Vomits everything', 'Green or bloody vomit', 'Swollen, hard belly'],
    clinicallyReviewed: false,
  },
  {
    id: 'skin',
    title: 'Skin & nappy rash',
    homeCare: [
      'Change nappies often and let the skin air-dry.',
      'Use a simple barrier cream; avoid perfumed products.',
      'Bathe with mild soap and pat dry.',
    ],
    goNow: ['Rash with fever', 'Blisters, pus or spreading redness', 'Rash that does not fade when pressed'],
    clinicallyReviewed: false,
  },
  {
    id: 'jaundice',
    title: 'Newborn jaundice',
    homeCare: [
      'Breastfeed often — at least 8–12 times a day.',
      'Check skin and eyes in daylight each day in the first 2 weeks.',
      'Do not use herbs or sunlight treatment at home instead of seeing a clinic.',
    ],
    goNow: ['Yellow skin in the first 24 hours', 'Yellow palms or soles', 'Baby is very sleepy or not feeding'],
    clinicallyReviewed: false,
  },
  {
    id: 'teething',
    title: 'Teething',
    homeCare: [
      'Offer a clean, chilled (not frozen) teething ring to chew on.',
      'Gently rub baby’s gums with a clean finger.',
      'Wipe drool from the chin often to prevent a drool rash.',
    ],
    goNow: ['Fever of 38°C or higher (teething does not cause high fever)', 'Diarrhoea, vomiting or refusing feeds'],
    clinicallyReviewed: false,
  },
];

export type SymptomOption = { id: string; label: string; danger: boolean };

export const SYMPTOM_OPTIONS: SymptomOption[] = [
  { id: 'fever', label: 'Fever', danger: false },
  { id: 'cough', label: 'Cough', danger: false },
  { id: 'runny_nose', label: 'Runny nose', danger: false },
  { id: 'diarrhoea', label: 'Diarrhoea', danger: false },
  { id: 'vomiting', label: 'Vomiting', danger: false },
  { id: 'rash', label: 'Rash', danger: false },
  { id: 'not_feeding', label: 'Not feeding', danger: true },
  { id: 'vomits_everything', label: 'Vomits everything', danger: true },
  { id: 'very_sleepy', label: 'Very sleepy', danger: true },
  { id: 'fast_breathing', label: 'Fast breathing', danger: true },
  { id: 'convulsion', label: 'Fit / convulsion', danger: true },
];

export type IllnessAssessment = {
  level: 'urgent' | 'see_clinic' | 'monitor';
  title: string;
  message: string;
};

/** Simple triage for the symptom log. Educational only — CLINICAL REVIEW REQUIRED. */
export function assessIllness(input: {
  ageMonths: number;
  temperatureC: number | null;
  symptoms: string[];
}): IllnessAssessment {
  const { ageMonths, temperatureC, symptoms } = input;
  const dangerSymptom = SYMPTOM_OPTIONS.some((o) => o.danger && symptoms.includes(o.id));
  const hasFever = (temperatureC != null && temperatureC >= 38) || symptoms.includes('fever');

  if (dangerSymptom) {
    return {
      level: 'urgent',
      title: 'Go to a hospital now',
      message: 'You have noted a danger sign. Take your child to the nearest hospital straight away.',
    };
  }
  if (temperatureC != null && temperatureC < 35.5) {
    return {
      level: 'urgent',
      title: 'Your baby is too cold',
      message: 'Hold your baby skin-to-skin, cover their head, and go to a hospital now.',
    };
  }
  if (hasFever && ageMonths < 3) {
    return {
      level: 'urgent',
      title: 'Fever in a young baby',
      message: 'Any fever under 3 months needs a doctor today. Go to a hospital now.',
    };
  }
  if (hasFever || symptoms.includes('diarrhoea') || symptoms.includes('vomiting')) {
    return {
      level: 'see_clinic',
      title: 'Visit a clinic today',
      message: hasFever
        ? 'Get your child checked and tested for malaria. Keep feeding and giving fluids.'
        : 'Keep feeding and give ORS. Visit a clinic if it does not improve or any danger sign appears.',
    };
  }
  return {
    level: 'monitor',
    title: 'Watch closely at home',
    message: 'Keep feeding and comfort your child. Go to a clinic if any danger sign appears.',
  };
}
