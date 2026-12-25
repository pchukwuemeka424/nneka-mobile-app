import { LEARNING_CENTRE_ARTICLES } from './learningCentre';
import { GENERAL_ARTICLES, PHASE_ARTICLES, type CycleArticle } from './phases';
import { PREGNANCY_AWARENESS_ARTICLES } from './pregnancyAwareness';

export type { CycleArticle } from './phases';

export const ALL_CYCLE_ARTICLES: CycleArticle[] = [
  ...PHASE_ARTICLES,
  ...GENERAL_ARTICLES,
  ...PREGNANCY_AWARENESS_ARTICLES,
  ...LEARNING_CENTRE_ARTICLES,
];

const BY_SLUG = new Map(ALL_CYCLE_ARTICLES.map((a) => [a.slug, a]));

export function getCycleArticle(slug: string): CycleArticle | undefined {
  return BY_SLUG.get(slug);
}

export const LEARN_CATEGORIES: { id: string; title: string }[] = [
  { id: 'body', title: 'Your body' },
  { id: 'symptoms', title: 'Symptoms' },
  { id: 'nutrition', title: 'Nutrition' },
  { id: 'exercise', title: 'Fitness' },
  { id: 'wellbeing', title: 'Wellbeing' },
  { id: 'hygiene', title: 'Hygiene' },
  { id: 'fertility', title: 'Fertility awareness' },
  { id: 'contraception', title: 'Contraception' },
  { id: 'pregnancy_awareness', title: 'Pregnancy awareness' },
  { id: 'sexual_health', title: 'Sexual health' },
  { id: 'cycle_health', title: 'Cycle health' },
  { id: 'warning_signs', title: 'Warning signs' },
  { id: 'self_care', title: 'Self-care' },
];
