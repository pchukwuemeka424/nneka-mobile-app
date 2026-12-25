/**
 * Educational infant & young child feeding guidance, birth to 5 years.
 * Aligned to WHO/UNICEF infant and young child feeding (IYCF) principles with Nigerian food examples.
 * CLINICAL REVIEW REQUIRED.
 */

export type FeedingStage = {
  id: string;
  label: string;
  fromMonths: number;
  /** Exclusive upper bound in completed months. */
  toMonths: number;
  headline: string;
  howOften: string;
  keyPoints: string[];
  foodIdeas: string[];
  avoid: string[];
  clinicallyReviewed: false;
};

export const FEEDING_STAGES: FeedingStage[] = [
  {
    id: '0-6m',
    label: '0–6 months',
    fromMonths: 0,
    toMonths: 6,
    headline: 'Breast milk only — it is all the food and water your baby needs.',
    howOften: 'On demand, usually 8–12 times in 24 hours in the early weeks, day and night.',
    keyPoints: [
      'Start breastfeeding within the first hour after birth — the first yellow milk (colostrum) protects your baby.',
      'Signs of enough milk: 6 or more wet nappies a day after the first week and steady weight gain.',
      'Offer both breasts; let baby finish the first side before switching.',
      'If you cannot breastfeed, talk to your clinic about safe infant formula and prepare it exactly as the tin says with boiled, cooled water.',
    ],
    foodIdeas: [],
    avoid: [
      'Water, glucose water, herbal drinks or pap before 6 months',
      'Honey (risk of infant botulism)',
      'Propping bottles or leaving baby alone to feed',
    ],
    clinicallyReviewed: false,
  },
  {
    id: '6-9m',
    label: '6–9 months',
    fromMonths: 6,
    toMonths: 9,
    headline: 'Start soft family foods at 6 months and keep breastfeeding.',
    howOften: 'Breastfeed often, plus 2–3 small meals a day. Start with 2–3 spoonfuls and slowly increase.',
    keyPoints: [
      'Food should be thick enough to stay on a spoon — not watery pap.',
      'Add iron- and protein-rich foods every day: egg, fish, crayfish, liver, beans.',
      'Feed patiently and responsively; let baby show when they are full.',
      'Wash hands and use clean cups, bowls and spoons. A cup is easier to keep clean than a bottle.',
    ],
    foodIdeas: [
      'Ogi/pap thickened with groundnut paste, crayfish or milk',
      'Mashed yam, sweet potato or ripe plantain',
      'Well-cooked mashed beans (ewa) or moi moi',
      'Mashed egg and soft flaked fish',
      'Mashed pawpaw, banana or avocado',
    ],
    avoid: ['Honey before 12 months', 'Added salt, stock cubes and sugar', 'Tea, coffee and sugary drinks'],
    clinicallyReviewed: false,
  },
  {
    id: '9-12m',
    label: '9–12 months',
    fromMonths: 9,
    toMonths: 12,
    headline: 'More meals, more texture, more finger foods.',
    howOften: 'Breastfeed, plus 3–4 meals and 1–2 healthy snacks a day (about ½ cup per meal).',
    keyPoints: [
      'Move from mashed to finely chopped foods and soft finger foods.',
      'Include green leafy vegetables like ugu, efo or ewedu in meals.',
      'Let baby try to feed themselves — mess is part of learning.',
    ],
    foodIdeas: [
      'Soft jollof or white rice with stew and fish',
      'Small pieces of boiled yam or plantain',
      'Egg sauce, beans porridge, vegetable soup with soft meat',
      'Pieces of soft fruit: banana, pawpaw, mango',
    ],
    avoid: ['Honey before 12 months', 'Whole groundnuts or hard foods that can cause choking', 'Sweets and fizzy drinks'],
    clinicallyReviewed: false,
  },
  {
    id: '12-24m',
    label: '1–2 years',
    fromMonths: 12,
    toMonths: 24,
    headline: 'Family foods, cut small — and keep breastfeeding to 2 years and beyond if you can.',
    howOften: '3–4 meals and 1–2 snacks a day (about ¾ to 1 cup per meal).',
    keyPoints: [
      'Offer a variety each day: grains or tubers, beans or nuts (ground), animal foods, fruits and vegetables.',
      'Your child can eat what the family eats, with less pepper and salt.',
      'Keep up vitamin A and deworming doses offered by your clinic.',
    ],
    foodIdeas: [
      'Rice and beans with fish stew',
      'Yam porridge (asaro) with vegetables',
      'Moi moi or akara with pap',
      'Eba or amala with vegetable soup — small soft pieces',
    ],
    avoid: ['Whole nuts, hard sweets and popcorn (choking)', 'Sugary drinks and snacks in place of meals'],
    clinicallyReviewed: false,
  },
  {
    id: '2-5y',
    label: '2–5 years',
    fromMonths: 24,
    toMonths: 61,
    headline: 'Regular family meals with variety from all food groups.',
    howOften: '3 meals and 2 healthy snacks a day.',
    keyPoints: [
      'Eat together as a family and let your child serve themselves small portions.',
      'Offer clean water to drink; limit soft drinks, juices and sweets.',
      'Keep going for vitamin A, deworming and growth checks at your clinic.',
    ],
    foodIdeas: [
      'Fruit snacks: orange, banana, watermelon, garden egg',
      'Boiled egg, groundnuts (ground or as paste under 5)',
      'Beans, fish, chicken or meat with rice, yam or plantain',
      'Vegetable soups like efo riro, egusi or okra',
    ],
    avoid: ['Whole nuts and hard sweets (choking risk under 5)', 'Forcing food — offer again later instead'],
    clinicallyReviewed: false,
  },
];

export function feedingStageForAge(ageMonths: number): FeedingStage {
  return (
    FEEDING_STAGES.find((s) => ageMonths >= s.fromMonths && ageMonths < s.toMonths) ??
    FEEDING_STAGES[FEEDING_STAGES.length - 1]
  );
}

export const FEED_KIND_LABEL = {
  breast: 'Breastfeed',
  expressed: 'Expressed milk',
  formula: 'Formula',
  solids: 'Solid food',
} as const;
