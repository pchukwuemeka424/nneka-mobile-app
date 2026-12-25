/**
 * Four-phase menstrual education.
 * CLINICAL REVIEW REQUIRED — `clinicallyReviewed` stays false until signed off.
 * Phase timing is always an estimate from the user's recorded cycle information.
 */

import type { CyclePhase } from '@/lib/cycle/engine';

export type CycleArticle = {
  slug: string;
  phase: CyclePhase | null;
  category: string;
  title: string;
  summary: string;
  body: string;
  warningSigns?: string;
  references?: { label: string; url: string }[];
  /** https link to a reviewed video (set from the database). */
  videoUrl?: string;
  videoDurationSeconds?: number;
  /** Locale of the copy being shown; bundled content is English. */
  locale?: string;
  clinicallyReviewed: boolean;
};

export type PhaseMeta = {
  phase: CyclePhase;
  name: string;
  tagline: string;
  hormones: string;
  color: string;
};

export const PHASE_META: Record<CyclePhase, PhaseMeta> = {
  menstrual: {
    phase: 'menstrual',
    name: 'Menstrual phase',
    tagline: 'Your period — the start of a new cycle.',
    hormones: 'Oestrogen and progesterone are at their lowest.',
    color: '#A8324A',
  },
  follicular: {
    phase: 'follicular',
    name: 'Follicular phase',
    tagline: 'Your body prepares an egg; energy often rises.',
    hormones: 'FSH helps follicles grow; oestrogen rises steadily.',
    color: '#C27C8E',
  },
  ovulatory: {
    phase: 'ovulatory',
    name: 'Ovulation (estimated)',
    tagline: 'An egg may be released around now.',
    hormones: 'An LH surge triggers ovulation; oestrogen peaks.',
    color: '#8C5A9E',
  },
  luteal: {
    phase: 'luteal',
    name: 'Luteal phase',
    tagline: 'Progesterone rises; Premenstrual Syndrome symptoms may appear.',
    hormones: 'Progesterone rises then falls if pregnancy does not happen.',
    color: '#5E174E',
  },
};

const SOURCES = {
  srh: { label: 'World Health Organization: Sexual and reproductive health', url: 'https://www.who.int/health-topics/sexual-and-reproductive-health' },
  fmoh: { label: 'Nigeria Federal Ministry of Health', url: 'https://www.health.gov.ng/' },
};

export const PHASE_ARTICLES: CycleArticle[] = [
  // ---- Menstrual ----
  {
    slug: 'menstrual-what-is-happening',
    phase: 'menstrual',
    category: 'body',
    title: 'What happens during your period',
    summary: 'The lining of the womb sheds because pregnancy did not happen last cycle.',
    body:
      'Your period is the first day of a new cycle. Falling progesterone and oestrogen cause the lining of the womb (endometrium) to shed as blood and tissue. Bleeding usually lasts 2–7 days and is often heavier in the first 2 days. Losing a few tablespoons of blood over the whole period is typical.',
    references: [SOURCES.srh, SOURCES.fmoh],
    clinicallyReviewed: false,
  },
  {
    slug: 'menstrual-cramps',
    phase: 'menstrual',
    category: 'symptoms',
    title: 'Managing period cramps',
    summary: 'Warmth, movement and simple painkillers help most people.',
    body:
      'Cramps happen when the womb muscle tightens to shed its lining. Try a warm water bottle on your lower tummy or back, a warm bath, gentle walking or stretching, and rest. Ibuprofen or paracetamol can help if they are safe for you — a pharmacist can advise. Pain that stops you going to school or work, or gets worse over time, is worth discussing with a doctor.',
    warningSigns:
      'Get medical advice if pain is severe, not eased by painkillers, comes with fever, or is on one side and pregnancy is possible.',
    references: [SOURCES.srh, SOURCES.fmoh],
    clinicallyReviewed: false,
  },
  {
    slug: 'menstrual-hygiene',
    phase: 'menstrual',
    category: 'hygiene',
    title: 'Menstrual hygiene',
    summary: 'Change products regularly and wash with plain water.',
    body:
      'Change pads every 4–6 hours (more often if heavy), tampons at least every 4–8 hours, and empty menstrual cups as directed. Reusable cloth pads should be washed with soap, rinsed well and dried in sunlight. Wash the vulva with plain water — douching and scented products can upset the natural balance. Wash your hands before and after changing products.',
    warningSigns:
      'Remove a tampon and seek help urgently if you get a sudden high fever, rash, vomiting or feel very unwell (rare toxic shock syndrome).',
    clinicallyReviewed: false,
  },
  {
    slug: 'menstrual-nutrition',
    phase: 'menstrual',
    category: 'nutrition',
    title: 'Eating well during your period',
    summary: 'Replace iron and keep hydrated.',
    body:
      'You lose iron when you bleed. Iron-rich, affordable foods include beans, ugu and efo (leafy greens), liver, fish such as titus or sardines, eggs and crayfish. Vitamin C helps your body absorb iron — add oranges, pawpaw, tomatoes or garden egg. Drink water regularly; warm drinks like ginger tea may feel soothing. Limit very salty foods if you feel bloated.',
    clinicallyReviewed: false,
  },
  {
    slug: 'menstrual-exercise-rest',
    phase: 'menstrual',
    category: 'exercise',
    title: 'Movement and rest',
    summary: 'Gentle activity can ease cramps; rest when you need it.',
    body:
      'Walking, stretching, and gentle yoga can ease cramps and lift mood. It is fine to rest more on heavy days. Listen to your body — you do not need to stop exercising, but lighter sessions may feel better.',
    clinicallyReviewed: false,
  },
  {
    slug: 'menstrual-warning-signs',
    phase: 'menstrual',
    category: 'warning_signs',
    title: 'When period bleeding needs a doctor',
    summary: 'Know the signs of heavy or abnormal bleeding.',
    body:
      'See a doctor if you soak a pad or tampon every 1–2 hours, pass clots larger than about 2.5cm, bleed for more than 7 days, need to change products at night repeatedly, or feel tired and breathless (possible anaemia).',
    warningSigns:
      'Get emergency help if you are bleeding very heavily and feel dizzy, faint or have a racing heartbeat.',
    references: [SOURCES.srh, SOURCES.fmoh],
    clinicallyReviewed: false,
  },
  // ---- Follicular ----
  {
    slug: 'follicular-what-is-happening',
    phase: 'follicular',
    category: 'body',
    title: 'Follicle development',
    summary: 'Your ovaries prepare follicles; one usually matures into an egg.',
    body:
      'After your period, follicle-stimulating hormone (FSH) encourages several follicles in the ovaries to grow. Usually one becomes dominant and matures an egg. The lining of the womb starts to rebuild. This phase varies the most in length between people and between cycles.',
    clinicallyReviewed: false,
  },
  {
    slug: 'follicular-oestrogen-energy',
    phase: 'follicular',
    category: 'wellbeing',
    title: 'Oestrogen, energy and mood',
    summary: 'Many people feel more energetic and positive as oestrogen rises.',
    body:
      'Rising oestrogen can bring better energy, focus and mood. This is not true for everyone — your own pattern matters more than general rules. Logging mood and energy helps you learn your rhythm.',
    clinicallyReviewed: false,
  },
  {
    slug: 'follicular-nutrition',
    phase: 'follicular',
    category: 'nutrition',
    title: 'Nutrition in the follicular phase',
    summary: 'Balanced meals with protein, fibre and colourful vegetables.',
    body:
      'Build meals around protein (beans, moi moi, eggs, fish, chicken), whole grains (ofada rice, oats, millet) and vegetables (okra, ugu, garden egg, carrots). Fresh fruit like oranges, pineapple and watermelon add vitamins and fluid at low cost.',
    clinicallyReviewed: false,
  },
  {
    slug: 'follicular-exercise',
    phase: 'follicular',
    category: 'exercise',
    title: 'Exercise in the follicular phase',
    summary: 'A good time to try more active sessions if you feel like it.',
    body:
      'If your energy is higher, you might enjoy brisk walking, dancing, skipping, or strength exercises with bodyweight. Aim for around 150 minutes of moderate activity a week across your whole cycle.',
    clinicallyReviewed: false,
  },
  {
    slug: 'follicular-skin',
    phase: 'follicular',
    category: 'wellbeing',
    title: 'Skin changes',
    summary: 'Skin is often clearer as oestrogen rises.',
    body:
      'Some people notice clearer skin in this phase. Keep a simple routine: gentle cleanser, moisturiser and sunscreen. Breakouts that are severe or painful can be treated — speak to a pharmacist or doctor.',
    clinicallyReviewed: false,
  },
  // ---- Ovulatory ----
  {
    slug: 'ovulation-what-is-happening',
    phase: 'ovulatory',
    category: 'body',
    title: 'Understanding ovulation',
    summary: 'An LH surge releases an egg, usually about 12–16 days before your next period.',
    body:
      'A rise in luteinising hormone (LH) triggers the release of an egg. The egg can live for about 12–24 hours, and sperm can survive up to 5 days, which is why the fertile window includes the days before ovulation. Nneka estimates ovulation from your calendar — it cannot confirm that ovulation happened or exactly when.',
    clinicallyReviewed: false,
  },
  {
    slug: 'ovulation-cervical-mucus',
    phase: 'ovulatory',
    category: 'body',
    title: 'Cervical mucus changes',
    summary: 'Clear, stretchy, slippery mucus often appears near ovulation.',
    body:
      'Around ovulation, discharge often becomes clear, wet and stretchy, like raw egg white. After ovulation it usually becomes thicker or drier. Discharge that smells bad, is green or grey, or comes with itching or pain is not a fertility sign — get it checked.',
    clinicallyReviewed: false,
  },
  {
    slug: 'fertility-awareness',
    phase: 'ovulatory',
    category: 'fertility',
    title: 'Fertility awareness — what it can and cannot do',
    summary: 'Useful for understanding your body; not reliable contraception on its own.',
    body:
      'Fertility awareness means learning the signs of your fertile time. Calendar estimates alone are not reliable for avoiding pregnancy — cycles vary, and pregnancy is possible outside the estimated window. Nneka never marks any day as "safe". If you want to avoid pregnancy, talk to a clinic about contraception that suits you.',
    clinicallyReviewed: false,
  },
  {
    slug: 'pregnancy-planning',
    phase: 'ovulatory',
    category: 'fertility',
    title: 'Planning a pregnancy',
    summary: 'Folic acid, regular sex and a healthy lifestyle help.',
    body:
      'If you are trying to conceive, having sex every 2–3 days throughout the cycle is often recommended, rather than timing to one day. Start folic acid (400 micrograms daily) before trying and until 12 weeks of pregnancy. Stop smoking and alcohol, and talk to a doctor about any long-term conditions or medicines. See a doctor if you have not conceived after 12 months (6 months if you are 35 or older), or sooner if your periods are irregular.',
    clinicallyReviewed: false,
  },
  {
    slug: 'contraception-basics',
    phase: 'ovulatory',
    category: 'contraception',
    title: 'Contraception options',
    summary: 'Many reliable options exist — a clinic can help you choose.',
    body:
      'Long-acting methods (implant, Intrauterine Device (coil), injection) are very effective because you do not need to remember them daily. Pills, patches and rings work well when used correctly. Condoms also protect against sexually transmitted infections. Family planning clinics, pharmacies and doctors can advise on what is available and right for you.',
    clinicallyReviewed: false,
  },
  {
    slug: 'ovulation-discomfort',
    phase: 'ovulatory',
    category: 'symptoms',
    title: 'Ovulation discomfort',
    summary: 'A mild one-sided twinge mid-cycle can be normal.',
    body:
      'Some people feel a mild ache on one side of the lower tummy around ovulation, lasting minutes to a day or two. Warmth and simple painkillers can help.',
    warningSigns:
      'Severe one-sided pain, pain with fever, or one-sided pain when your period is late needs urgent medical assessment.',
    clinicallyReviewed: false,
  },
  // ---- Luteal ----
  {
    slug: 'luteal-progesterone',
    phase: 'luteal',
    category: 'body',
    title: 'Progesterone and the luteal phase',
    summary: 'Progesterone prepares the womb lining; levels fall before your period.',
    body:
      'After ovulation, the empty follicle (corpus luteum) produces progesterone, which thickens the womb lining. If pregnancy does not happen, progesterone and oestrogen fall, and your period starts. This phase is usually about 12–14 days.',
    clinicallyReviewed: false,
  },
  {
    slug: 'luteal-pms',
    phase: 'luteal',
    category: 'symptoms',
    title: 'Premenstrual Syndrome — what to expect',
    summary: 'Bloating, breast tenderness, mood changes and cravings are common.',
    body:
      'Premenstrual symptoms usually start in the days before a period and ease once bleeding begins. Common ones include bloating, breast tenderness, headaches, tiredness, food cravings, irritability, low mood and trouble sleeping. Regular exercise, sleep, less salt, caffeine and alcohol, and tracking your symptoms can help.',
    warningSigns:
      'If mood symptoms are severe — such as hopelessness, intense anger or anxiety that affects relationships or work — speak to a doctor. Thoughts of self-harm need urgent help.',
    references: [SOURCES.srh, SOURCES.fmoh],
    clinicallyReviewed: false,
  },
  {
    slug: 'luteal-sleep-mood',
    phase: 'luteal',
    category: 'wellbeing',
    title: 'Sleep and mood before your period',
    summary: 'Higher body temperature and hormone shifts can affect sleep.',
    body:
      'Progesterone can make you feel sleepy in the day yet restless at night. Keep a cool room, a steady bedtime, and limit caffeine after midday. Gentle evening routines like a warm shower or stretching can help you wind down.',
    clinicallyReviewed: false,
  },
  {
    slug: 'luteal-nutrition',
    phase: 'luteal',
    category: 'nutrition',
    title: 'Food cravings and nutrition',
    summary: 'Regular meals and complex carbohydrates steady energy.',
    body:
      'Cravings are common. Regular meals with slow-release carbohydrates (beans, oats, sweet potato, unripe plantain), protein and healthy fats (groundnuts, avocado, fish) can reduce energy dips. Magnesium-rich foods like beans, leafy greens, groundnuts and pumpkin seeds may help some people. Keep salt lower to ease bloating.',
    clinicallyReviewed: false,
  },
  {
    slug: 'luteal-prepare',
    phase: 'luteal',
    category: 'self_care',
    title: 'Preparing for your next period',
    summary: 'Pack products and plan lighter days if you usually feel unwell.',
    body:
      'Keep pads, tampons or a cup in your bag, and a spare pair of underwear. If you usually have strong cramps, have a warm water bottle and painkillers ready. Remember: your period date is an estimate — it may come a few days earlier or later.',
    clinicallyReviewed: false,
  },
];

export const GENERAL_ARTICLES: CycleArticle[] = [
  {
    slug: 'irregular-cycles',
    phase: null,
    category: 'cycle_health',
    title: 'Irregular cycles',
    summary: 'Some variation is normal; big changes deserve a check.',
    body:
      'A typical cycle is 21–35 days, and it is normal for it to vary by a few days. Cycles may be irregular in the first years after periods start, after pregnancy, while breastfeeding, and approaching menopause. Stress, weight change, some medicines, Polycystic Ovary Syndrome and thyroid problems can also cause irregular periods. Nneka cannot diagnose the cause — a doctor can.',
    warningSigns:
      'See a doctor if your cycle is often shorter than 21 or longer than 35 days, varies by more than about 7–9 days, or you bleed between periods.',
    references: [SOURCES.srh, SOURCES.fmoh],
    clinicallyReviewed: false,
  },
  {
    slug: 'absent-periods',
    phase: null,
    category: 'cycle_health',
    title: 'When periods stop',
    summary: 'No period for 3 months should be checked by a doctor.',
    body:
      'Missing a period can happen because of pregnancy, stress, weight change, exercise, hormonal contraception, breastfeeding, Polycystic Ovary Syndrome, thyroid problems or approaching menopause. If you might be pregnant, take a test. If you have not had a period for 3 months or more, see a doctor — even if pregnancy is unlikely.',
    references: [SOURCES.srh, SOURCES.fmoh],
    clinicallyReviewed: false,
  },
];

export function articlesForPhase(phase: CyclePhase): CycleArticle[] {
  return PHASE_ARTICLES.filter((a) => a.phase === phase);
}
