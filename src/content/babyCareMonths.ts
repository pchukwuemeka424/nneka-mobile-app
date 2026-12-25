/**
 * Educational baby-care month content (months 3–24).
 * CLINICAL REVIEW REQUIRED.
 */

export type BabyCareMonthContent = {
  month: number;
  title: string;
  whatToExpect: string;
  thingsToDo: string[];
  feedingNote: string;
  playAndDevelopment: string;
  clinicFocus: string;
  dangerSigns: string;
  clinicallyReviewed: false;
};

function month(
  monthNumber: number,
  fields: Omit<BabyCareMonthContent, 'month' | 'clinicallyReviewed'>
): BabyCareMonthContent {
  return { month: monthNumber, clinicallyReviewed: false, ...fields };
}

const HIGHLIGHTS: Record<number, Omit<BabyCareMonthContent, 'month' | 'clinicallyReviewed'>> = {
  3: {
    title: 'Month 3',
    whatToExpect: 'More social smiles, longer awake time, stronger head control for many babies.',
    thingsToDo: ['Keep 10–14 week vaccine visits', 'Talk and sing daily', 'Supervised tummy time'],
    feedingNote: 'Exclusive milk feeding continues unless your clinician advises otherwise.',
    playAndDevelopment: 'Face-to-face play; rattles and gentle movement.',
    clinicFocus: 'Confirm immunisation card is up to date.',
    dangerSigns: 'Fever, seizures, poor feeding, or breathing difficulty.',
  },
  4: {
    title: 'Month 4',
    whatToExpect: 'Rolling practice may begin; drooling and hand-to-mouth exploration increase.',
    thingsToDo: ['Safe play space', 'Continue vaccines on schedule', 'Ask about growth monitoring'],
    feedingNote: 'Still primarily milk; ask before introducing solids.',
    playAndDevelopment: 'Reach for toys; respond to voices.',
    clinicFocus: 'Catch up any missed doses with your clinic.',
    dangerSigns: 'Persistent vomiting, dehydration, or unusual lethargy.',
  },
  6: {
    title: 'Month 6',
    whatToExpect: 'Many babies are ready to explore complementary foods alongside milk (confirm readiness with clinician).',
    thingsToDo: ['Ask about starting solids', 'Vitamin A / immunisation as scheduled locally', 'Oral hygiene start (clean gums)'],
    feedingNote: 'Introduce soft foods gradually if advised; continue breastfeeding/formula as recommended.',
    playAndDevelopment: 'Sitting with support, babbling, transferring objects.',
    clinicFocus: '6-month vaccines and growth check.',
    dangerSigns: 'Choking risk — always supervise feeds; seek care for severe diarrhoea.',
  },
  9: {
    title: 'Month 9',
    whatToExpect: 'Crawling or scooting; stranger anxiety can appear; measles vaccine often due around now in NPI.',
    thingsToDo: ['Childproof low shelves', 'Attend 9-month immunisation', 'Offer finger foods safely if eating solids'],
    feedingNote: 'Family foods softened; continue milk feeds.',
    playAndDevelopment: 'Peek-a-boo, clapping games, name familiar people.',
    clinicFocus: 'Measles and other due vaccines — confirm on card.',
    dangerSigns: 'High fever, rash with illness, or refusal to drink.',
  },
  12: {
    title: 'Month 12 — first birthday',
    whatToExpect: 'Pulling to stand or first steps for some; more words or gestures.',
    thingsToDo: ['Annual well-baby review', 'Review immunisation catch-up', 'Safe walking space'],
    feedingNote: 'Family meals with less puree; avoid sugary drinks.',
    playAndDevelopment: 'Stacking, pointing, simple songs.',
    clinicFocus: '12-month check and any due boosters.',
    dangerSigns: 'Regression of skills with illness, fever, or breathing issues.',
  },
  15: {
    title: 'Month 15',
    whatToExpect: 'Walking practice, more independence, tantrums may start.',
    thingsToDo: ['Consistent sleep routine', 'Read aloud daily', 'Confirm next vaccine visit'],
    feedingNote: 'Offer iron-rich local foods; limit junk snacks.',
    playAndDevelopment: 'Push toys, simple pretend play.',
    clinicFocus: 'Catch-up immunisations if any missed.',
    dangerSigns: 'Injuries from climbing — supervise closely.',
  },
  18: {
    title: 'Month 18',
    whatToExpect: 'Vocabulary grows; parallel play with other children.',
    thingsToDo: ['18-month vaccines if due', 'Dental care habits', 'Praise trying new words'],
    feedingNote: 'Self-feeding with soft family foods; water in open cup practice.',
    playAndDevelopment: 'Simple choices, naming body parts.',
    clinicFocus: 'Growth, development screening, immunisation review.',
    dangerSigns: 'Fever with stiff neck, seizures, or severe dehydration — urgent care.',
  },
  24: {
    title: 'Month 24 — two years',
    whatToExpect: 'Running, short sentences for many toddlers; strong opinions.',
    thingsToDo: ['2-year well-child visit', 'Review full immunisation card', 'Positive discipline and routines'],
    feedingNote: 'Balanced family meals; continue breastfeeding if mutually desired.',
    playAndDevelopment: 'Pretend play, sorting, outdoor play.',
    clinicFocus: 'Confirm boosters and next school-entry requirements later.',
    dangerSigns: 'Any emergency signs — use SOS / nearest facility.',
  },
};

function fallback(monthNumber: number): Omit<BabyCareMonthContent, 'month' | 'clinicallyReviewed'> {
  return {
    title: `Month ${monthNumber}`,
    whatToExpect: `Around month ${monthNumber}, growth and skills continue at your child’s own pace.`,
    thingsToDo: [
      'Keep immunisation and clinic appointments',
      'Offer responsive feeding and play',
      'Watch for fever or poor feeding',
    ],
    feedingNote: 'Follow age-appropriate feeding advice from your clinician.',
    playAndDevelopment: 'Talk, sing, and play every day.',
    clinicFocus: 'Ask what is due on your child’s card this month.',
    dangerSigns: 'Fever, breathing difficulty, seizures, or unusual sleepiness need care.',
  };
}

export function getBabyCareMonthContent(monthNumber: number): BabyCareMonthContent {
  const clamped = Math.min(Math.max(3, monthNumber), 24);
  return month(clamped, HIGHLIGHTS[clamped] ?? fallback(clamped));
}
