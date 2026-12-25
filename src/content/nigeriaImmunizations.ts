/**
 * Educational Nigeria NPI / EPI-aligned immunisation schedule template.
 * CLINICAL REVIEW REQUIRED before treating as official NPI publication.
 * Always confirm doses and timing with the child’s clinic card.
 */

export type ImmunizationTemplate = {
  code: string;
  label: string;
  /** Age in days from birth when typically due */
  dueAgeDays: number;
  notes: string;
  clinicallyReviewed: false;
};

/** Representative schedule — verify against current FMOH/NPHCDA guidance. */
export const NIGERIA_IMMUNIZATION_SCHEDULE: ImmunizationTemplate[] = [
  {
    code: 'bcg_birth',
    label: 'BCG (at birth)',
    dueAgeDays: 0,
    notes: 'Usually given at birth or as soon as possible after.',
    clinicallyReviewed: false,
  },
  {
    code: 'opv0_birth',
    label: 'OPV 0 (at birth)',
    dueAgeDays: 0,
    notes: 'Oral polio vaccine dose at birth when available.',
    clinicallyReviewed: false,
  },
  {
    code: 'hep_b_birth',
    label: 'Hepatitis B (birth dose)',
    dueAgeDays: 0,
    notes: 'Birth dose timing per facility protocol.',
    clinicallyReviewed: false,
  },
  {
    code: 'penta1_6w',
    label: 'Penta 1 + OPV 1 + PCV 1 + Rota 1 (6 weeks)',
    dueAgeDays: 42,
    notes: 'Common 6-week visit antigens — confirm exact set on the card.',
    clinicallyReviewed: false,
  },
  {
    code: 'penta2_10w',
    label: 'Penta 2 + OPV 2 + PCV 2 + Rota 2 (10 weeks)',
    dueAgeDays: 70,
    notes: 'Second infant series visit.',
    clinicallyReviewed: false,
  },
  {
    code: 'penta3_14w',
    label: 'Penta 3 + OPV 3 + PCV 3 + IPV 1 (14 weeks)',
    dueAgeDays: 98,
    notes: 'Third infant series; IPV where available.',
    clinicallyReviewed: false,
  },
  {
    code: 'vit_a_6m',
    label: 'Vitamin A (from 6 months)',
    dueAgeDays: 183,
    notes: 'Vitamin A schedule per national protocol — confirm with clinic.',
    clinicallyReviewed: false,
  },
  {
    code: 'measles1_9m',
    label: 'Measles 1 (9 months)',
    dueAgeDays: 274,
    notes: 'First measles-containing vaccine around 9 months.',
    clinicallyReviewed: false,
  },
  {
    code: 'yellow_fever_9m',
    label: 'Yellow fever (9 months)',
    dueAgeDays: 274,
    notes: 'Often given with measles visit where indicated.',
    clinicallyReviewed: false,
  },
  {
    code: 'meningitis_9m',
    label: 'MenA / meningitis (as scheduled locally)',
    dueAgeDays: 274,
    notes: 'Confirm local campaign or routine timing with your facility.',
    clinicallyReviewed: false,
  },
  {
    code: 'measles2_15m',
    label: 'Measles 2 (15 months)',
    dueAgeDays: 457,
    notes: 'Second measles dose timing — confirm on card / clinic advice.',
    clinicallyReviewed: false,
  },
  {
    code: 'catchup_18m',
    label: '18-month review / catch-up doses',
    dueAgeDays: 548,
    notes: 'Review card for any missed antigens.',
    clinicallyReviewed: false,
  },
];

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const base = new Date(`${isoDate}T12:00:00`);
  base.setDate(base.getDate() + days);
  return base.toISOString().slice(0, 10);
}

export function dueDateForImmunization(birthDate: string, dueAgeDays: number): string {
  return addDaysToIsoDate(birthDate, dueAgeDays);
}
