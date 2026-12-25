/**
 * Educational well-baby / PNC visit milestones.
 * CLINICAL REVIEW REQUIRED — confirm with your facility schedule.
 */

export type ClinicVisitTemplate = {
  code: string;
  label: string;
  dueAgeDays: number;
  purpose: string;
  clinicallyReviewed: false;
};

export const BABY_CLINIC_VISIT_SCHEDULE: ClinicVisitTemplate[] = [
  {
    code: 'pnc_early',
    label: 'Early postnatal / newborn check',
    dueAgeDays: 3,
    purpose: 'Mother recovery, baby feeding, jaundice, cord, danger signs.',
    clinicallyReviewed: false,
  },
  {
    code: 'pnc_6w',
    label: '6-week mother & baby visit',
    dueAgeDays: 42,
    purpose: 'Growth, feeding, mother health, first infant vaccines.',
    clinicallyReviewed: false,
  },
  {
    code: 'well_10w',
    label: '10-week immunisation visit',
    dueAgeDays: 70,
    purpose: 'Vaccines and growth check.',
    clinicallyReviewed: false,
  },
  {
    code: 'well_14w',
    label: '14-week immunisation visit',
    dueAgeDays: 98,
    purpose: 'Vaccines and growth check.',
    clinicallyReviewed: false,
  },
  {
    code: 'well_6m',
    label: '6-month well-baby visit',
    dueAgeDays: 183,
    purpose: 'Growth, feeding (solids discussion), vaccines / vitamin A as due.',
    clinicallyReviewed: false,
  },
  {
    code: 'well_9m',
    label: '9-month visit (measles)',
    dueAgeDays: 274,
    purpose: 'Measles and other due antigens; development chat.',
    clinicallyReviewed: false,
  },
  {
    code: 'well_12m',
    label: '12-month well-child visit',
    dueAgeDays: 365,
    purpose: 'Growth, development, immunisation review.',
    clinicallyReviewed: false,
  },
  {
    code: 'well_15m',
    label: '15-month visit',
    dueAgeDays: 457,
    purpose: 'Measles 2 / catch-up as advised locally.',
    clinicallyReviewed: false,
  },
  {
    code: 'well_18m',
    label: '18-month well-child visit',
    dueAgeDays: 548,
    purpose: 'Growth, development, catch-up vaccines.',
    clinicallyReviewed: false,
  },
  {
    code: 'well_24m',
    label: '24-month (2-year) visit',
    dueAgeDays: 730,
    purpose: 'Two-year review and immunisation card check.',
    clinicallyReviewed: false,
  },
];
