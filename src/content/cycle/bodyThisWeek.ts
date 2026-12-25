/**
 * "Your Body This Week" — nine sections per estimated phase, plus daily tips.
 * CLINICAL REVIEW REQUIRED. All timing is estimated from recorded cycle data.
 */

import type { CyclePhase } from '@/lib/cycle/engine';

export type BodyThisWeek = {
  insideTheBody: string;
  hormones: string;
  possibleSymptoms: string[];
  normalVariation: string;
  nutrition: string[];
  activity: string[];
  selfCare: string[];
  seekCare: string[];
  dailyTips: string[];
};

export const BODY_THIS_WEEK: Record<CyclePhase, BodyThisWeek> = {
  menstrual: {
    insideTheBody:
      'The lining of your womb is shedding as your period. Your body is starting a new cycle, and follicles in your ovaries are beginning to grow for next time.',
    hormones: 'Oestrogen and progesterone are low. Prostaglandins cause the womb to contract, which can cause cramps.',
    possibleSymptoms: ['Cramps', 'Lower back ache', 'Tiredness', 'Headache', 'Loose stools', 'Low mood'],
    normalVariation:
      'Bleeding for 2–7 days is typical. Flow is often heavier for the first 1–2 days, then lighter. Small clots can be normal.',
    nutrition: [
      'Iron-rich foods: beans, ugu/efo, liver, sardines, eggs and crayfish.',
      'Pair iron with vitamin C — oranges, pawpaw, tomatoes or garden egg.',
      'Warm fluids and water to stay hydrated.',
    ],
    activity: ['Gentle walking', 'Stretching or gentle yoga', 'Rest on heavy days if you need it'],
    selfCare: [
      'Use a warm water bottle on your lower tummy for cramps.',
      'Change pads or tampons regularly and wash with plain water.',
      'Plan an early night on the heaviest days.',
    ],
    seekCare: [
      'Soaking a pad or tampon every hour for several hours, or clots larger than about 2.5cm.',
      'Feeling dizzy, faint or breathless with bleeding.',
      'Severe pain not eased by painkillers.',
      'Bleeding for more than 7 days.',
    ],
    dailyTips: [
      'Keep a warm water bottle handy — warmth relaxes the womb muscle.',
      'Add a squeeze of orange or lime to your meal to help absorb iron.',
      'Log your flow today — it helps spot heavy periods early.',
      'A short walk can ease cramps and lift your mood.',
      'Wash reusable pads with soap and dry them in sunlight.',
    ],
  },
  follicular: {
    insideTheBody:
      'Your ovaries are maturing a follicle that will release an egg. The lining of your womb is rebuilding after your period.',
    hormones: 'FSH stimulates follicles; oestrogen rises steadily through this phase.',
    possibleSymptoms: ['More energy', 'Brighter mood', 'Clearer skin', 'Increased discharge later in the phase'],
    normalVariation:
      'This phase varies most between cycles — that is why ovulation and your next period can shift.',
    nutrition: [
      'Protein at each meal: beans, moi moi, eggs, fish or chicken.',
      'Whole grains like ofada rice, oats or millet.',
      'Colourful vegetables: okra, carrots, ugu, garden egg.',
    ],
    activity: ['Brisk walking or dancing', 'Bodyweight strength exercises', 'Try a new active hobby'],
    selfCare: [
      'Use the extra energy to plan meals and rest for the weeks ahead.',
      'Keep a simple skincare routine with sunscreen.',
    ],
    seekCare: [
      'Bleeding between periods or after sex.',
      'Unusual discharge with a bad smell, itching or pain.',
      'Pelvic pain that is new or severe.',
    ],
    dailyTips: [
      'Energy often rises now — a good week to try a new workout.',
      'Fill half your plate with vegetables today.',
      'Drink a glass of water with every meal.',
      'Note your mood today — patterns help you plan ahead.',
      'Watermelon and oranges are affordable ways to boost fluids.',
    ],
  },
  ovulatory: {
    insideTheBody:
      'Around now, an egg may be released from one ovary. This is an estimate from your calendar — Nneka cannot confirm ovulation.',
    hormones: 'An LH surge triggers ovulation; oestrogen peaks and testosterone rises slightly.',
    possibleSymptoms: [
      'Clear, stretchy discharge',
      'Mild one-sided twinge',
      'Higher libido',
      'Breast sensitivity',
    ],
    normalVariation:
      'Ovulation can happen earlier or later than estimated, especially if cycles vary. Pregnancy is possible outside the estimated fertile window.',
    nutrition: [
      'Leafy greens and beans for folate.',
      'Healthy fats: groundnuts, avocado, fish.',
      'If you could become pregnant, folic acid 400 micrograms daily is recommended.',
    ],
    activity: ['Any activity you enjoy', 'Strength or cardio if you feel energetic'],
    selfCare: [
      'If you want to avoid pregnancy, use reliable contraception — no day is guaranteed "safe".',
      'If you are trying to conceive, regular sex every 2–3 days is often recommended.',
    ],
    seekCare: [
      'Severe or persistent one-sided pain.',
      'Pain with fever or unusual discharge.',
    ],
    dailyTips: [
      'Fertile-window dates are estimates, not contraception.',
      'Notice your discharge — clear and stretchy often means you are near ovulation.',
      'Trying to conceive? Folic acid helps protect a baby’s development.',
      'Condoms also protect against sexually transmitted infections.',
    ],
  },
  luteal: {
    insideTheBody:
      'Progesterone is thickening your womb lining. If pregnancy does not happen, hormone levels will fall and your period will start.',
    hormones: 'Progesterone rises then falls; oestrogen has a smaller second rise.',
    possibleSymptoms: [
      'Bloating',
      'Breast tenderness',
      'Food cravings',
      'Mood changes or irritability',
      'Trouble sleeping or sleepiness',
      'Acne',
    ],
    normalVariation:
      'Mild premenstrual symptoms are common and usually ease when your period starts.',
    nutrition: [
      'Slow-release carbohydrates: beans, oats, sweet potato, unripe plantain.',
      'Magnesium-rich foods: leafy greens, groundnuts, pumpkin seeds.',
      'Less salt and caffeine if you feel bloated or anxious.',
    ],
    activity: ['Walking or swimming', 'Yoga or stretching', 'Lighter sessions if you feel tired'],
    selfCare: [
      'Pack period products in your bag.',
      'Plan restful evenings and a steady bedtime.',
      'Tell people close to you if you tend to feel low or irritable.',
    ],
    seekCare: [
      'Severe mood symptoms, hopelessness, or thoughts of self-harm (seek help urgently).',
      'Symptoms that disrupt work, school or relationships.',
      'A late period with one-sided pain, dizziness or shoulder-tip pain if pregnancy is possible.',
    ],
    dailyTips: [
      'Swap one salty snack for fruit today to ease bloating.',
      'A supportive bra can reduce breast tenderness.',
      'Keep caffeine to the morning to protect your sleep.',
      'Pack a pad or tampon in your bag — your period may come early.',
      'Log how you feel today to spot Premenstrual Syndrome patterns.',
    ],
  },
};

export const LATE_PERIOD_WEEK: BodyThisWeek = {
  insideTheBody:
    'Your period has not started on the estimated date. Cycles can vary, and estimates are not exact.',
  hormones: 'If ovulation was later than usual, your period will also be later.',
  possibleSymptoms: ['Premenstrual symptoms continuing', 'Bloating', 'Breast tenderness'],
  normalVariation: 'A period a few days late is common, especially with stress or illness.',
  nutrition: ['Keep regular, balanced meals', 'Stay hydrated'],
  activity: ['Gentle activity you enjoy'],
  selfCare: [
    'If you have had sex since your last period, consider a pregnancy test.',
    'Update your period date as soon as it starts so predictions stay accurate.',
  ],
  seekCare: [
    'One-sided tummy pain, shoulder-tip pain, dizziness or fainting if you might be pregnant — get emergency help.',
    'No period for 3 months.',
  ],
  dailyTips: [
    'A late period is not a diagnosis — a test can tell you if you are pregnant.',
    'Has your period started? Log it to update your predictions.',
  ],
};

/** Deterministic daily tip that changes each day. */
export function dailyTipFor(content: BodyThisWeek, cycleDay: number): string {
  const tips = content.dailyTips;
  return tips[Math.abs(cycleDay) % tips.length]!;
}
