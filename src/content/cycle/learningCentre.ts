/**
 * Women's health learning centre: nutrition coach, fitness guide, wellbeing.
 * Nigerian-relevant, affordable food examples.
 * CLINICAL REVIEW REQUIRED.
 */

import type { CyclePhase } from '@/lib/cycle/engine';
import type { CycleArticle } from './phases';

export type PhaseMealIdeas = {
  phase: CyclePhase;
  focus: string;
  breakfast: string[];
  mains: string[];
  snacks: string[];
  drinks: string[];
  budgetTip: string;
};

export const CYCLE_NUTRITION_COACH: Record<CyclePhase, PhaseMealIdeas> = {
  menstrual: {
    phase: 'menstrual',
    focus: 'Replace iron, stay hydrated, and choose warm, comforting meals.',
    breakfast: ['Pap (akamu) with moi moi', 'Oats with groundnuts and banana', 'Boiled eggs with sweet potato'],
    mains: [
      'Beans and plantain (beans porridge with ugu)',
      'Efo riro with fish and a small portion of eba or rice',
      'Pepper soup with fish or goat meat',
    ],
    snacks: ['Oranges or tangerines', 'Roasted groundnuts', 'Garden egg with groundnut'],
    drinks: ['Water', 'Ginger tea', 'Zobo with little or no added sugar'],
    budgetTip: 'Beans, crayfish and ugu are some of the most affordable sources of iron.',
  },
  follicular: {
    phase: 'follicular',
    focus: 'Balanced meals with protein, fibre and colourful vegetables.',
    breakfast: ['Akara with pap', 'Oats with pawpaw', 'Egg sauce with yam'],
    mains: ['Jollof or ofada rice with vegetables and fish', 'Okra soup with fish', 'Moi moi with salad'],
    snacks: ['Watermelon', 'Tiger nuts', 'Carrots and cucumber'],
    drinks: ['Water', 'Kunu (unsweetened or lightly sweetened)'],
    budgetTip: 'Buy fruit that is in season at the market — it is cheaper and fresher.',
  },
  ovulatory: {
    phase: 'ovulatory',
    focus: 'Folate-rich greens, healthy fats, and plenty of fluids.',
    breakfast: ['Boiled eggs with avocado on bread', 'Oats with groundnuts', 'Pap with akara'],
    mains: ['Vegetable soup (edikang ikong) with fish', 'Beans with fried plantain', 'Grilled fish with yam and greens'],
    snacks: ['Avocado (pear)', 'Groundnuts', 'Pineapple'],
    drinks: ['Water', 'Coconut water'],
    budgetTip: 'Dark green leaves like ugu, efo and bitterleaf are affordable folate sources.',
  },
  luteal: {
    phase: 'luteal',
    focus: 'Steady energy with slow-release carbs; less salt to ease bloating.',
    breakfast: ['Oats with banana', 'Sweet potato and egg sauce', 'Unripe plantain porridge'],
    mains: ['Beans porridge with unripe plantain', 'Brown rice or ofada with vegetable stew', 'Fish pepper soup with yam'],
    snacks: ['Banana', 'Pumpkin seeds or groundnuts', 'A small piece of dark chocolate'],
    drinks: ['Water', 'Caffeine-free herbal tea'],
    budgetTip: 'Cook with less stock cubes and salt — use crayfish, onions and pepper for flavour.',
  },
};

export type PhaseFitness = {
  phase: CyclePhase;
  focus: string;
  suggestions: string[];
  caution: string;
};

export const CYCLE_FITNESS_GUIDE: Record<CyclePhase, PhaseFitness> = {
  menstrual: {
    phase: 'menstrual',
    focus: 'Gentle movement and rest as needed.',
    suggestions: ['20-minute walk', 'Stretching or gentle yoga', 'Breathing exercises'],
    caution: 'Stop and rest if you feel dizzy or faint. Very heavy bleeding with dizziness needs urgent care.',
  },
  follicular: {
    phase: 'follicular',
    focus: 'Rising energy — a good time to build strength and stamina.',
    suggestions: ['Brisk walking or jogging', 'Bodyweight squats, lunges and press-ups', 'Dancing or skipping'],
    caution: 'Warm up first and increase intensity gradually.',
  },
  ovulatory: {
    phase: 'ovulatory',
    focus: 'Many feel strongest now — enjoy activities you like.',
    suggestions: ['Interval walking or running', 'Team sports or dance classes', 'Strength training'],
    caution: 'Some research suggests ligaments may be more lax around ovulation — warm up well.',
  },
  luteal: {
    phase: 'luteal',
    focus: 'Moderate, steady activity to ease bloating and lift mood.',
    suggestions: ['Walking or swimming', 'Yoga or Pilates', 'Lighter strength sessions'],
    caution: 'Rest more if you are tired. Exercise can ease Premenstrual Syndrome but should not add stress.',
  },
};

export const LEARNING_CENTRE_ARTICLES: CycleArticle[] = [
  {
    slug: 'affordable-cycle-nutrition',
    phase: null,
    category: 'nutrition',
    title: 'Affordable nutrition for every phase',
    summary: 'Simple Nigerian meals that support your body through the cycle.',
    body:
      'You do not need expensive supplements to eat well across your cycle. Beans, eggs, crayfish, sardines and leafy greens provide protein, iron and folate. Seasonal fruit (oranges, pawpaw, watermelon, mango) adds vitamins and fluid. Whole grains such as ofada rice, millet and oats give steady energy. Limit very salty stock cubes, sugary drinks and heavily fried foods, especially in the days before your period.',
    clinicallyReviewed: false,
  },
  {
    slug: 'iron-and-heavy-periods',
    phase: null,
    category: 'nutrition',
    title: 'Iron and heavy periods',
    summary: 'Heavy periods can cause low iron — food helps, and testing may be needed.',
    body:
      'If your periods are heavy, you may lose more iron than food replaces. Signs of low iron include tiredness, shortness of breath, pale skin and a racing heartbeat. Eat iron-rich foods with vitamin C, and avoid tea or coffee with meals as they reduce iron absorption. If you have symptoms, a simple blood test can check your iron level.',
    clinicallyReviewed: false,
  },
  {
    slug: 'exercise-across-the-cycle',
    phase: null,
    category: 'exercise',
    title: 'Exercise across your cycle',
    summary: 'Move in a way that feels good — your energy may change by phase.',
    body:
      'Regular activity can ease cramps, improve mood and sleep, and reduce Premenstrual Syndrome. Aim for around 150 minutes of moderate activity a week, plus strength exercises twice a week. Your energy may be higher after your period and lower before it — adjust intensity rather than stopping altogether.',
    clinicallyReviewed: false,
  },
  {
    slug: 'mood-and-the-cycle',
    phase: null,
    category: 'wellbeing',
    title: 'Mood and your cycle',
    summary: 'Hormone changes can affect mood — tracking helps you plan.',
    body:
      'Many people notice mood changes at certain times in their cycle, most often before their period. A mood diary helps you and your clinician see patterns. Sleep, movement, daylight, regular meals and support from people you trust all help. If low mood is severe, lasts all month, or you have thoughts of self-harm, please get help.',
    warningSigns: 'Thoughts of self-harm need urgent help — call emergency services or a crisis line.',
    clinicallyReviewed: false,
  },
  {
    slug: 'pcos-overview',
    phase: null,
    category: 'cycle_health',
    title: 'About Polycystic Ovary Syndrome',
    summary: 'A common hormonal condition that can cause irregular periods.',
    body:
      'Polycystic Ovary Syndrome can cause irregular or missed periods, excess hair growth, acne and difficulty getting pregnant. It is diagnosed by a clinician using your history, examination, blood tests and sometimes an ultrasound. Nneka cannot diagnose Polycystic Ovary Syndrome — if you are concerned, speak to a doctor.',
    references: [
      { label: 'World Health Organization: Polycystic Ovary Syndrome', url: 'https://www.who.int/news-room/fact-sheets/detail/polycystic-ovary-syndrome' },
      { label: 'Nigeria Federal Ministry of Health', url: 'https://www.health.gov.ng/' },
    ],
    clinicallyReviewed: false,
  },
];
