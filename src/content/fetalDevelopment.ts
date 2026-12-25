/**
 * Week-by-week fetal size and development highlights (weeks 4–42).
 * CLINICAL REVIEW REQUIRED before treating as approved medical content.
 * Sizes are commonly published population averages: crown-rump length
 * up to week 19, crown-heel length from week 20. Individual babies vary
 * widely; only an ultrasound and a clinician can assess growth.
 */

export type FetalMeasure = 'crown-rump' | 'crown-heel';

export type FetalWeek = {
  week: number;
  lengthCm: number;
  weightG: number;
  measure: FetalMeasure;
  sizeLike: string;
  facts: string[];
  clinicallyReviewed: false;
};

type Row = [week: number, lengthCm: number, weightG: number, sizeLike: string, facts: string[]];

const ROWS: Row[] = [
  [4, 0.1, 0, 'a beniseed (sesame seed)', [
    'The tiny embryo has just implanted in the womb lining.',
    'The early placenta and amniotic sac are starting to form.',
  ]],
  [5, 0.2, 0, 'a millet grain', [
    'The neural tube, which becomes the brain and spine, is forming.',
    'A simple heart tube is developing.',
  ]],
  [6, 0.6, 0, 'a grain of rice', [
    'Early cardiac activity may be seen on some scans around now.',
    'Small buds that will become arms and legs appear.',
  ]],
  [7, 1.3, 1, 'a groundnut', [
    'The brain is growing quickly.',
    'Hands and feet begin as tiny paddle shapes.',
  ]],
  [8, 1.6, 1, 'an oloyin bean', [
    'Fingers and toes are starting to separate.',
    'All major organs have begun to form.',
  ]],
  [9, 2.3, 2, 'a small cherry tomato', [
    'The embryo now looks more human, with a large head.',
    'Tiny movements begin, though you will not feel them yet.',
  ]],
  [10, 3.1, 4, 'a kola nut', [
    'The embryo is now called a fetus.',
    'Fingernails and tooth buds are beginning to form.',
  ]],
  [11, 4.1, 7, 'a date (dabino)', [
    'The head is still about half of the body length.',
    'Baby can open and close tiny fists.',
  ]],
  [12, 5.4, 14, 'a lime', [
    'Reflexes are developing; baby may move in response to touch.',
    'The kidneys are starting to make urine.',
  ]],
  [13, 7.4, 23, 'a small lemon', [
    'Vocal cords are forming.',
    'Fingerprints are beginning to develop.',
  ]],
  [14, 8.7, 43, 'a guava', [
    'Baby can squint, frown and make facial movements.',
    'Fine hair (lanugo) starts to grow on the body.',
  ]],
  [15, 10.1, 70, 'an orange', [
    'Bones are hardening and may show on a scan.',
    'Baby practises breathing movements with amniotic fluid.',
  ]],
  [16, 11.6, 100, 'an avocado (pear)', [
    'The eyes can move slowly behind closed lids.',
    'Muscles are getting stronger and movements more coordinated.',
  ]],
  [17, 13, 140, 'an onion', [
    'A layer of fat begins to form under the skin.',
    'The umbilical cord is growing thicker and stronger.',
  ]],
  [18, 14.2, 190, 'a sweet potato', [
    'Ears are in their final position; baby may begin to hear sounds.',
    'Some mothers start to feel first flutters around now.',
  ]],
  [19, 15.3, 240, 'a big mango', [
    'A protective coating (vernix) covers the skin.',
    'Senses like hearing and taste are developing.',
  ]],
  [20, 25.6, 300, 'a ripe plantain', [
    'You are about halfway through your pregnancy.',
    'Many clinics offer a detailed anatomy scan around this time.',
  ]],
  [21, 26.7, 360, 'a carrot', [
    'Movements are becoming stronger and more regular.',
    'Baby is swallowing amniotic fluid as practice for feeding.',
  ]],
  [22, 27.8, 430, 'a small pawpaw', [
    'Eyebrows and eyelids are well formed.',
    'Baby may respond to your voice and to loud sounds.',
  ]],
  [23, 28.9, 500, 'a large mango', [
    'Blood vessels in the lungs are developing.',
    'Skin is still thin and slightly see-through.',
  ]],
  [24, 30, 600, 'a cob of maize', [
    'The lungs are developing the cells that will make surfactant.',
    'Baby has regular sleep and wake cycles.',
  ]],
  [25, 34.6, 660, 'a small cabbage', [
    'Baby is filling out as fat builds up.',
    'Hair may be growing on the head.',
  ]],
  [26, 35.6, 760, 'a medium pawpaw', [
    'The eyes begin to open.',
    'Baby may react to light shone on your belly.',
  ]],
  [27, 36.6, 875, 'a head of cabbage', [
    'The brain is very active and growing fast.',
    'You are reaching the end of the second trimester.',
  ]],
  [28, 37.6, 1000, 'a coconut', [
    'Baby can blink and has eyelashes.',
    'Daily awareness of baby\u2019s movement pattern becomes important from now.',
  ]],
  [29, 38.6, 1150, 'a small yam tuber', [
    'Muscles and lungs keep maturing.',
    'Kicks and stretches may feel stronger.',
  ]],
  [30, 39.9, 1300, 'a big cabbage', [
    'Baby\u2019s bone marrow is now making red blood cells.',
    'Lanugo hair begins to thin.',
  ]],
  [31, 41.1, 1500, 'a pineapple', [
    'Baby can turn the head from side to side.',
    'Weight gain speeds up from now until birth.',
  ]],
  [32, 42.4, 1700, 'a large pawpaw', [
    'Toenails and fingernails are fully formed.',
    'Baby practises breathing, sucking and swallowing.',
  ]],
  [33, 43.7, 1900, 'a big pineapple', [
    'The bones are hardening, except the skull, which stays soft for birth.',
    'Baby\u2019s immune system is developing.',
  ]],
  [34, 45, 2150, 'a medium yam tuber', [
    'The central nervous system is maturing.',
    'Many babies begin to settle head-down around now.',
  ]],
  [35, 46.2, 2400, 'a big soursop', [
    'The kidneys are fully developed.',
    'Space is getting tight, so movements may feel like rolls rather than kicks.',
  ]],
  [36, 47.4, 2600, 'a big yam tuber', [
    'Baby is gaining weight steadily.',
    'Movements should continue right up to labour; report any clear reduction.',
  ]],
  [37, 48.6, 2900, 'a hand of plantain', [
    'Baby is considered early term from this week.',
    'Organs are ready to work outside the womb.',
  ]],
  [38, 49.8, 3100, 'an ugu (fluted pumpkin) fruit', [
    'Baby has a firm grasp.',
    'Most of the lanugo hair has gone.',
  ]],
  [39, 50.7, 3300, 'a small watermelon', [
    'Baby is building fat to help control body temperature after birth.',
    'Signs of labour can start any time; know your hospital route.',
  ]],
  [40, 51.2, 3400, 'a watermelon', [
    'This is your estimated due date week; only a few babies arrive exactly on it.',
    'Keep attending antenatal visits and monitoring movements.',
  ]],
  [41, 51.7, 3600, 'a big watermelon', [
    'Your care team may discuss extra monitoring after your due date.',
    'Keep watching baby\u2019s movements and report any change promptly.',
  ]],
  [42, 51.5, 3700, 'a big watermelon', [
    'Your clinician will guide next steps if labour has not started.',
    'Do not wait at home if movements reduce; seek care the same day.',
  ]],
];

export const FETAL_WEEKS: FetalWeek[] = ROWS.map(([week, lengthCm, weightG, sizeLike, facts]) => ({
  week,
  lengthCm,
  weightG,
  measure: week < 20 ? 'crown-rump' : 'crown-heel',
  sizeLike,
  facts,
  clinicallyReviewed: false,
}));

export const FETAL_MIN_WEEK = 4;
export const FETAL_MAX_WEEK = 42;

export function getFetalWeek(week: number): FetalWeek {
  const w = Math.max(FETAL_MIN_WEEK, Math.min(FETAL_MAX_WEEK, Math.floor(week)));
  return FETAL_WEEKS[w - FETAL_MIN_WEEK];
}

export function formatFetalWeight(weightG: number): string {
  if (weightG < 1) return 'under 1 g';
  if (weightG < 1000) return `${weightG} g`;
  return `${(weightG / 1000).toFixed(weightG < 10000 ? 1 : 0)} kg`;
}

export function formatFetalLength(lengthCm: number): string {
  if (lengthCm < 1) return `${Math.round(lengthCm * 10)} mm`;
  return `${lengthCm.toFixed(1)} cm`;
}
