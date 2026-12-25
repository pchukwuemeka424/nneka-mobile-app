// Ask Nneka curated knowledge base. No LLM: answers are selected by keyword
// intent matching and personalised only with consented, estimated cycle data.
// CLINICAL REVIEW REQUIRED — educational content, never a diagnosis, never "safe days".

export type CycleContext = {
  consented: boolean;
  region: 'NG' | 'UK' | 'other';
  today?: string;
  has_prediction?: boolean;
  cycle_day?: number | null;
  phase?: 'menstrual' | 'follicular' | 'ovulatory' | 'luteal' | 'late' | 'due_today' | null;
  next_period_start?: string | null;
  days_late?: number | null;
  ovulation_date?: string | null;
  fertile_start?: string | null;
  fertile_end?: string | null;
  confidence?: 'low' | 'medium' | 'high' | null;
  is_irregular?: boolean | null;
  baseline_length?: number | null;
  recent_symptoms?: string[];
  recurring_pms?: string[];
  pregnancy_intention?: string | null;
};

export type KbAnswer = {
  title: string;
  body: string;
  bullets?: string[];
  links?: { label: string; href: string }[];
  articles?: string[];
};

export type Intent = {
  id: string;
  /** Keywords/phrases (lower case). Phrases score higher than single words. */
  keywords: string[];
  answer: (ctx: CycleContext) => KbAnswer;
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function fmt(key: string | null | undefined): string {
  if (!key) return '';
  const [, m, d] = key.split('-');
  return `${Number(d)} ${MONTHS[Number(m) - 1] ?? ''}`;
}

const PHASE_NAME: Record<string, string> = {
  menstrual: 'menstrual phase (your period)',
  follicular: 'follicular phase',
  ovulatory: 'estimated ovulation window',
  luteal: 'luteal phase',
};

const SYMPTOM_LABEL: Record<string, string> = {
  bloating: 'bloating',
  cramps: 'cramps',
  headache: 'headaches',
  breast_tenderness: 'breast tenderness',
  acne: 'acne',
  back_pain: 'back pain',
  fatigue: 'tiredness',
  mood_swings: 'mood swings',
  irritability: 'irritability',
  anxiety: 'anxiety',
  sadness: 'low mood',
  food_cravings: 'food cravings',
  insomnia: 'trouble sleeping',
  nausea: 'nausea',
  constipation: 'constipation',
  diarrhoea: 'loose stools',
};

function joinLabels(codes: string[]): string {
  const labels = codes.map((c) => SYMPTOM_LABEL[c] ?? c.replace(/_/g, ' '));
  if (labels.length <= 1) return labels[0] ?? '';
  return `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`;
}

function confidenceNote(ctx: CycleContext): string {
  if (ctx.is_irregular) return ' Your recorded cycles vary a lot, so treat this as a rough estimate.';
  if (ctx.confidence === 'low') return ' This estimate has low confidence until you log more periods.';
  return '';
}

/** One-line personal context, or null if not consented / not available. */
export function personalLine(ctx: CycleContext): string | null {
  if (!ctx.consented || !ctx.has_prediction) return null;
  if (ctx.phase === 'late') {
    return `Your period is ${ctx.days_late} day${ctx.days_late === 1 ? '' : 's'} later than estimated (${fmt(ctx.next_period_start)}).`;
  }
  if (ctx.phase === 'due_today') return 'Your period is estimated to start today.';
  if (ctx.phase && ctx.cycle_day) {
    return `You are on estimated cycle day ${ctx.cycle_day}, in your ${PHASE_NAME[ctx.phase] ?? ctx.phase}. Your next period is estimated around ${fmt(ctx.next_period_start)}.`;
  }
  return null;
}

const NO_SAFE_DAYS =
  'There are no "safe days". Sperm can survive up to 5 days and ovulation can shift, so pregnancy is possible on any day of the cycle, including during a period. Calendar estimates are not contraception.';

export const INTENTS: Intent[] = [
  {
    id: 'next_period',
    keywords: ['next period', 'when is my period', 'when will my period', 'period due', 'period start', 'when period', 'predict'],
    answer: (ctx) => {
      if (ctx.consented && ctx.has_prediction && ctx.next_period_start) {
        if (ctx.phase === 'late') {
          return {
            title: 'Your period is late (estimate)',
            body: `Your period was estimated to start around ${fmt(ctx.next_period_start)} and is now ${ctx.days_late} day${ctx.days_late === 1 ? '' : 's'} later than that. Cycles often vary by a few days.${confidenceNote(ctx)}`,
            links: [{ label: 'Late period guide', href: '/cycle/delayed' }],
          };
        }
        return {
          title: `Estimated around ${fmt(ctx.next_period_start)}`,
          body: `Based on your recorded cycles, your next period is estimated to start around ${fmt(ctx.next_period_start)}.${confidenceNote(ctx)} When it starts, log it so future estimates improve.`,
          links: [{ label: 'Open calendar', href: '/cycle/calendar' }],
        };
      }
      return {
        title: 'How Nneka estimates your next period',
        body: 'Nneka uses the start dates you log, giving recent cycles more weight, while keeping your usual pattern stable. One early or late period will not change your baseline. Log at least 3 periods for personalised estimates.',
        links: [{ label: 'Open Cycle', href: '/cycle' }],
      };
    },
  },
  {
    id: 'current_phase',
    keywords: ['what phase', 'which phase', 'phase am i', 'cycle day', 'where am i in my cycle', 'my body this week'],
    answer: (ctx) => {
      const line = personalLine(ctx);
      return {
        title: line ? 'Where you are in your cycle' : 'The four phases of your cycle',
        body:
          (line ? `${line} ` : '') +
          'Cycles have four phases: menstrual (your period), follicular (oestrogen rises), ovulation (an egg may be released), and luteal (progesterone rises; PMS may appear). Phase timing is always an estimate.',
        links: [{ label: 'Your body this week', href: '/cycle/body-week' }],
      };
    },
  },
  {
    id: 'safe_days',
    keywords: ['safe day', 'safe days', 'safe period', 'can i get pregnant', 'chance of pregnancy', 'pregnant on my period', 'unprotected', 'without condom', 'pull out', 'withdrawal'],
    answer: () => ({
      title: 'Pregnancy is possible on any day',
      body: NO_SAFE_DAYS,
      bullets: [
        'If you do not want to be pregnant, use a reliable contraception method.',
        'Emergency contraception works best the sooner it is taken (within 5 days of unprotected sex).',
        'If your period is late, a pregnancy test is the only way to know.',
      ],
      links: [
        { label: 'Emergency contraception', href: '/cycle/learn/emergency-contraception' },
        { label: 'Contraception basics', href: '/cycle/learn/contraception-basics' },
      ],
    }),
  },
  {
    id: 'fertile_window',
    keywords: ['fertile', 'ovulat', 'ovulation', 'best time to get pregnant', 'trying to conceive', 'ttc', 'get pregnant', 'conceive'],
    answer: (ctx) => {
      const personal =
        ctx.consented && ctx.fertile_start && ctx.fertile_end
          ? `Your estimated fertile window is ${fmt(ctx.fertile_start)} to ${fmt(ctx.fertile_end)}, with ovulation estimated around ${fmt(ctx.ovulation_date)}.${confidenceNote(ctx)} `
          : '';
      return {
        title: 'Your fertile window (estimate)',
        body: `${personal}The fertile window is the ~6 days ending on ovulation day, when pregnancy is most likely. Calendar estimates cannot confirm ovulation — signs like clear, stretchy cervical mucus can help. ${NO_SAFE_DAYS}`,
        bullets:
          ctx.pregnancy_intention === 'trying'
            ? ['Having sex every 2–3 days through the cycle covers the fertile window.', 'Take folic acid (400 micrograms daily) while trying to conceive.', 'See a doctor if you have been trying for a year (6 months if you are 35 or over).']
            : undefined,
        links: [
          { label: 'Fertility awareness', href: '/cycle/learn/fertility-awareness' },
          { label: 'Cervical mucus', href: '/cycle/learn/ovulation-cervical-mucus' },
        ],
      };
    },
  },
  {
    id: 'late_period',
    keywords: ['late period', 'period is late', 'period late', 'period so late', 'late', 'missed period', 'period not come', 'no period', "period hasn't", 'period has not', 'delayed period', 'period delay'],
    answer: (ctx) => ({
      title: 'Why a period can be late',
      body:
        (ctx.consented && ctx.phase === 'late'
          ? `Your period is ${ctx.days_late} day${ctx.days_late === 1 ? '' : 's'} later than estimated. `
          : '') +
        'Common reasons include stress, illness, travel, weight or exercise changes, new medication or contraception, breastfeeding, and pregnancy. If you have had sex since your last period, a pregnancy test is the only way to know — it is most reliable from the day your period was due.',
      bullets: [
        'Not having a period for 3 months should be checked by a doctor.',
        'Pain on one side, shoulder-tip pain or feeling faint when you might be pregnant needs urgent help.',
      ],
      links: [{ label: 'Late period guide', href: '/cycle/delayed' }],
      articles: ['when-to-take-a-pregnancy-test', 'absent-periods'],
    }),
  },
  {
    id: 'pregnancy_test',
    keywords: ['pregnancy test', 'when to test', 'test for pregnancy', 'am i pregnant', 'pregnancy symptoms', 'implantation'],
    answer: () => ({
      title: 'When to take a pregnancy test',
      body: 'Home tests are most reliable from the first day your period is due, or 3 weeks after unprotected sex — whichever comes first. Use first-morning urine. Early symptoms of pregnancy and PMS can feel the same, so a test is the only way to know.',
      bullets: ['If negative and your period still does not come, test again in a few days.', 'If positive, book a doctor or antenatal appointment and start folic acid.'],
      articles: ['when-to-take-a-pregnancy-test', 'pms-or-pregnancy'],
    }),
  },
  {
    id: 'emergency_contraception',
    keywords: ['emergency contraception', 'morning after', 'postinor', 'plan b', 'condom broke', 'condom burst', 'ellaone'],
    answer: () => ({
      title: 'Emergency contraception',
      body: 'If you had unprotected sex or contraception failed and you do not want to be pregnant, emergency contraception can help. The copper IUD is the most effective option (up to 5 days). Emergency pills work best the sooner they are taken. A pharmacist, clinic or doctor can advise.',
      articles: ['emergency-contraception'],
    }),
  },
  {
    id: 'pms',
    keywords: ['pms', 'premenstrual', 'before my period', 'before period', 'bloat', 'mood swings', 'irritable', 'cravings', 'pmdd', 'tender breasts', 'breast pain'],
    answer: (ctx) => {
      const recurring = ctx.consented && ctx.recurring_pms?.length ? ctx.recurring_pms : [];
      return {
        title: 'Managing PMS',
        body:
          (recurring.length
            ? `You have logged ${joinLabels(recurring)} before more than one recent period. `
            : '') +
          'PMS symptoms usually appear in the week or two before a period and ease once it starts. Regular meals, less salt and caffeine, sleep, movement and stress relief help many people.',
        bullets: [
          'Track symptoms daily to see your own pattern.',
          'If low mood, anxiety or anger before periods affect your daily life or relationships, speak to a doctor — a condition called PMDD can be treated.',
        ],
        links: [{ label: 'Symptoms & PMS', href: '/cycle/symptoms' }],
        articles: ['luteal-pms', 'mood-and-the-cycle'],
      };
    },
  },
  {
    id: 'cramps',
    keywords: ['cramp', 'period pain', 'painful period', 'dysmenorrhea', 'dysmenorrhoea', 'tummy pain', 'back pain', 'pain relief', 'painkiller'],
    answer: () => ({
      title: 'Easing period pain',
      body: 'Warmth on your lower tummy or back, gentle movement, rest and a warm bath often help. Ibuprofen or paracetamol can help if they are safe for you — ask a pharmacist.',
      bullets: [
        'Pain that stops you going to school or work, or gets worse over time, is worth discussing with a doctor.',
        'Severe pain not eased by painkillers, pain with fever, or one-sided pain when you might be pregnant needs urgent assessment.',
      ],
      articles: ['menstrual-cramps'],
    }),
  },
  {
    id: 'heavy_bleeding',
    keywords: ['heavy period', 'heavy bleeding', 'heavy flow', 'clots', 'blood clot', 'menorrhagia', 'bleeding a lot'],
    answer: () => ({
      title: 'Heavy periods',
      body: 'Periods are considered heavy if you change products every 1–2 hours, pass clots larger than about 2.5cm, bleed through clothes, or bleed for more than 7 days. Heavy periods are common and treatable, and can cause low iron.',
      bullets: [
        'See a doctor if heavy periods keep happening or affect your daily life.',
        'Get urgent help if you soak a pad every hour for several hours or feel dizzy or faint.',
      ],
      articles: ['iron-and-heavy-periods'],
    }),
  },
  {
    id: 'spotting',
    keywords: ['spotting', 'bleeding between', 'bleeding after sex', 'brown discharge', 'light bleeding', 'irregular bleeding'],
    answer: () => ({
      title: 'Spotting and bleeding between periods',
      body: 'Light spotting can happen around ovulation, with hormonal contraception or early pregnancy. Bleeding between periods or after sex should be checked by a clinician, especially if it keeps happening. If you might be pregnant, take a test.',
    }),
  },
  {
    id: 'irregular',
    keywords: ['irregular', 'cycle varies', 'different every month', 'unpredictable', 'pcos', 'polycystic'],
    answer: (ctx) => ({
      title: 'Irregular cycles',
      body:
        (ctx.consented && ctx.is_irregular ? 'Your recorded cycles do vary a lot, so Nneka widens its estimates. ' : '') +
        'Cycle length often varies by a few days. Cycles that change a lot (more than 7–9 days between shortest and longest), are often shorter than 21 or longer than 35 days, or stop for 3 months should be checked by a doctor. Causes include stress, weight change, thyroid conditions and PCOS — only a clinician can diagnose these.',
      articles: ['irregular-cycles', 'pcos-overview'],
    }),
  },
  {
    id: 'cycle_length',
    keywords: ['normal cycle', 'cycle length', 'how long is a cycle', 'how many days', 'short cycle', 'long cycle', '28 day'],
    answer: (ctx) => ({
      title: 'What is a normal cycle?',
      body:
        'A cycle is counted from the first day of one period to the day before the next. Typical cycles are 21–35 days, and periods usually last 2–7 days. 28 days is only an average.' +
        (ctx.consented && ctx.baseline_length ? ` Your usual cycle length in Nneka is ${ctx.baseline_length} days.` : ''),
      links: [{ label: 'Cycle insights', href: '/cycle/insights' }],
    }),
  },
  {
    id: 'discharge',
    keywords: ['discharge', 'smell', 'itch', 'itching', 'thrush', 'infection', 'std', 'sti'],
    answer: () => ({
      title: 'Discharge and infections',
      body: 'Discharge changes through the cycle — clear and stretchy around ovulation, thicker at other times. Discharge that changes colour, smells unusual, or comes with itching, burning or pelvic pain can be a sign of an infection that is usually easy to treat. Infections do not usually cause a late period; they need their own assessment.',
      bullets: ['See a doctor, pharmacist or sexual health clinic.', 'Fever with pelvic pain needs same-day medical advice.'],
      articles: ['sexual-health-basics'],
    }),
  },
  {
    id: 'nutrition',
    keywords: ['eat', 'food', 'diet', 'nutrition', 'iron', 'what should i eat', 'craving'],
    answer: (ctx) => ({
      title: 'Eating well through your cycle',
      body:
        'Balanced meals with protein, fibre and vegetables support steady energy. During your period, iron-rich foods (beans, ugu/efo, liver, sardines, eggs, crayfish) with vitamin C (oranges, pawpaw, tomatoes) help replace iron. Before your period, less salt can ease bloating.' +
        (ctx.consented && ctx.phase && PHASE_NAME[ctx.phase] ? ` You are in your ${PHASE_NAME[ctx.phase]} — see meal ideas for this phase.` : ''),
      links: [{ label: 'Nutrition coach', href: '/cycle/coach' }],
      articles: ['affordable-cycle-nutrition'],
    }),
  },
  {
    id: 'exercise',
    keywords: ['exercise', 'workout', 'gym', 'run', 'fitness', 'yoga', 'sport'],
    answer: () => ({
      title: 'Exercise and your cycle',
      body: 'Movement is safe throughout the cycle and can ease cramps and PMS. Many people feel more energetic in the follicular phase and prefer gentler activity during their period. Listen to your body and rest when you need to.',
      links: [{ label: 'Fitness guide', href: '/cycle/coach' }],
      articles: ['exercise-across-the-cycle'],
    }),
  },
  {
    id: 'hygiene',
    keywords: ['pad', 'tampon', 'menstrual cup', 'hygiene', 'how often change', 'wash', 'reusable'],
    answer: () => ({
      title: 'Menstrual hygiene',
      body: 'Change pads every 4–6 hours (more often if heavy), tampons at least every 4–8 hours, and empty cups as directed. Wash reusable pads with soap, rinse well and dry in sunlight. Wash the vulva with plain water — avoid douching and scented products.',
      bullets: ['Remove a tampon and get urgent help if you develop a sudden high fever, rash or vomiting.'],
      articles: ['menstrual-hygiene'],
    }),
  },
  {
    id: 'mood',
    keywords: ['sad', 'depressed', 'anxious', 'anxiety', 'stress', 'mood', 'crying', 'angry', 'feel low'],
    answer: (ctx) => ({
      title: 'Mood and your cycle',
      body:
        (ctx.consented && ctx.phase === 'luteal' ? 'You are in your estimated luteal phase, when some people notice mood changes. ' : '') +
        'Hormone changes can affect mood, especially before a period. Sleep, regular meals, movement and talking to someone you trust can help. If low mood lasts, affects daily life, or you have thoughts of harming yourself, please reach out for support.',
      links: [{ label: 'Mood diary', href: '/cycle/mood' }],
      articles: ['mood-and-the-cycle'],
    }),
  },
  {
    id: 'sleep',
    keywords: ['sleep', 'insomnia', 'tired', 'fatigue', 'exhausted', 'energy'],
    answer: () => ({
      title: 'Sleep, energy and your cycle',
      body: 'Energy often dips during your period and in the days before it. Keep a regular bedtime, limit caffeine after midday, and include iron-rich foods. Persistent exhaustion, especially with heavy periods, can be a sign of low iron — a doctor can check.',
      articles: ['luteal-sleep-mood'],
    }),
  },
  {
    id: 'sex_during_period',
    keywords: ['sex on period', 'sex during period', 'intercourse during'],
    answer: () => ({
      title: 'Sex during your period',
      body: `Sex during a period is a personal choice and is generally safe. ${NO_SAFE_DAYS} Condoms also protect against sexually transmitted infections.`,
      articles: ['pregnancy-outside-fertile-window'],
    }),
  },
];

const STOP = new Set(['i', 'me', 'my', 'a', 'an', 'the', 'is', 'are', 'am', 'do', 'does', 'to', 'of', 'and', 'or', 'in', 'on', 'it', 'what', 'how', 'why', 'can', 'should', 'when', 'will', 'be', 'for', 'with', 'have', 'has', 'this', 'that', 'so', 'get']);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s']/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w));
}

export function matchIntents(question: string): { intent: Intent; score: number }[] {
  const q = ` ${question.toLowerCase().replace(/[^a-z0-9\s']/g, ' ').replace(/\s+/g, ' ')} `;
  const scored = INTENTS.map((intent) => {
    let score = 0;
    for (const k of intent.keywords) {
      if (k.includes(' ')) {
        if (q.includes(k)) score += 3;
      } else if (new RegExp(`\\b${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(q)) {
        score += 2;
      }
    }
    return { intent, score };
  }).filter((s) => s.score > 0);
  return scored.sort((a, b) => b.score - a.score);
}

export const SUGGESTIONS = [
  'When is my next period?',
  'Why is my period late?',
  'Are there safe days?',
  'How can I ease cramps?',
  'What should I eat on my period?',
  'When should I take a pregnancy test?',
];
