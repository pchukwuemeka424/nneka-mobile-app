/**
 * Educational Antenatal Care visit packs aligned with common Federal Ministry of Health/World Health Organization themes.
 * CLINICAL REVIEW REQUIRED before publication.
 */

export type AncVisitPack = {
  id: string;
  visitLabel: string;
  typicalTiming: string;
  whatHappens: string[];
  whatToAsk: string[];
  medicinesFocus: string[];
  malariaNote: string;
  dangerSignsReminder: string;
  clinicallyReviewed: false;
};

export const ANC_VISIT_PACKS: AncVisitPack[] = [
  {
    id: 'booking',
    visitLabel: 'Booking / first Antenatal Care contact',
    typicalTiming: 'As soon as pregnancy is confirmed (ideally by 12 weeks)',
    whatHappens: [
      'History, blood pressure, weight, and pregnancy dating discussion',
      'Blood tests and urine checks as available at your facility',
      'Discussion of danger signs and birth preparedness',
    ],
    whatToAsk: [
      'What is my estimated due date?',
      'Which hospital should I deliver in?',
      'When should I start or continue folic acid / iron?',
    ],
    medicinesFocus: ['Folic acid / iron as prescribed', 'Tetanus toxoid schedule if due'],
    malariaNote:
      'Sleep under an insecticide-treated net. Ask about Intermittent Preventive Treatment in pregnancy timing for your area.',
    dangerSignsReminder:
      'Heavy bleeding, severe pain, fits, fever, or breathing difficulty need urgent care — do not wait for the next visit.',
    clinicallyReviewed: false,
  },
  {
    id: 'followup-2',
    visitLabel: 'Follow-up Antenatal Care visit',
    typicalTiming: 'As scheduled by your clinic (often monthly then more frequent)',
    whatHappens: [
      'Blood pressure and fetal growth / heartbeat check',
      'Review of symptoms, medicines, and lab results',
      'Counselling on nutrition, rest, and danger signs',
    ],
    whatToAsk: [
      'Is my blood pressure normal today?',
      'When is my next Intermittent Preventive Treatment in pregnancy dose if recommended?',
      'What should I bring for delivery?',
    ],
    medicinesFocus: ['Iron / folate adherence', 'Intermittent Preventive Treatment in pregnancy (sulfadoxine-pyrimethamine) when due and eligible'],
    malariaNote:
      'Intermittent Preventive Treatment in pregnancy is usually given from the second trimester at Antenatal Care visits in eligible pregnancies — confirm eligibility with your clinician.',
    dangerSignsReminder:
      'Reduced fetal movements, severe headache with vision changes, or swelling of face/hands need same-day assessment.',
    clinicallyReviewed: false,
  },
  {
    id: 'third-trimester',
    visitLabel: 'Third-trimester / late pregnancy visit',
    typicalTiming: 'From about 28 weeks onward, visits become more frequent',
    whatHappens: [
      'Closer monitoring of blood pressure and baby position',
      'Birth and emergency transport plan review',
      'Discussion of labour signs and when to go to the facility',
    ],
    whatToAsk: [
      'Is baby in a good position for birth?',
      'What are my warning signs of labour or complications?',
      'Who do I call at night if I need to come in?',
    ],
    medicinesFocus: ['Complete Tetanus Toxoid and Intermittent Preventive Treatment in pregnancy doses if still due', 'Continue iron as prescribed'],
    malariaNote:
      'Malaria in late pregnancy is dangerous for mother and baby — seek care early for fever; do not self-medicate.',
    dangerSignsReminder:
      'Waters breaking, regular contractions, vaginal bleeding, or severe headache — go to your maternity facility.',
    clinicallyReviewed: false,
  },
  {
    id: 'pnc',
    visitLabel: 'Postnatal visit (after birth)',
    typicalTiming: 'Early check then around 6 weeks — follow your facility schedule',
    whatHappens: [
      'Mother: bleeding, blood pressure, wound healing, mood, breastfeeding support',
      'Baby: feeding, weight, jaundice, immunisations plan',
      'Family planning counselling when ready',
    ],
    whatToAsk: [
      'Is my bleeding amount expected?',
      'When are baby immunisations due?',
      'What family planning options suit me while breastfeeding?',
    ],
    medicinesFocus: ['Iron if still needed', 'Any prescribed wound or infection treatment'],
    malariaNote: 'Continue net use for mother and newborn; fever after birth needs urgent review.',
    dangerSignsReminder:
      'Heavy bleeding, fever, foul discharge, calf swelling, or thoughts of self-harm need urgent help — use SOS.',
    clinicallyReviewed: false,
  },
];

export function getAncPack(id: string): AncVisitPack | undefined {
  return ANC_VISIT_PACKS.find((pack) => pack.id === id);
}
