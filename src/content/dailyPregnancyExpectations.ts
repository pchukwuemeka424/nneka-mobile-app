/**
 * Day-by-day pregnancy expectancy snippets for the My Journey daily strip.
 * CLINICAL REVIEW REQUIRED before treating as approved medical advice.
 * General educational information only — always follow your midwife or doctor.
 */

import { getLocalWeekContent } from '@/content/pregnancyWeeks';

export type DailyExpectation = {
  day: number;
  weekNumber: number;
  dayOfWeek: number;
  trimester: 1 | 2 | 3;
  weekLabel: string;
  headline: string;
  expectToday: string;
  quickTip: string;
  clinicallyReviewed: false;
};

type DaySeed = {
  headline: string;
  expectToday: string;
  quickTip: string;
};

const TRIMESTER_DAILY_ROTATION: Record<1 | 2 | 3, DaySeed[]> = {
  1: [
    {
      headline: 'Early changes are underway',
      expectToday: 'Tiredness or mild nausea can come and go as your body adjusts.',
      quickTip: 'Sip clean water often and eat small meals if your stomach feels unsettled.',
    },
    {
      headline: 'Tiny foundations forming',
      expectToday: 'Your baby is growing fast even before a bump shows.',
      quickTip: 'Take your folic acid or prenatal vitamin if your clinic advised it.',
    },
    {
      headline: 'Rest matters today',
      expectToday: 'Energy often dips in the afternoon during the first trimester.',
      quickTip: 'Take a short rest when you can and avoid skipping meals.',
    },
    {
      headline: 'Sensitivity to smells',
      expectToday: 'Strong cooking smells or certain foods may feel overwhelming today.',
      quickTip: 'Keep plain snacks like crackers, fruit, or roasted groundnuts nearby.',
    },
    {
      headline: 'Plan your booking visit',
      expectToday: 'Early antenatal care helps confirm dates and check your blood levels.',
      quickTip: 'Note your last period date so you can share it at your clinic.',
    },
    {
      headline: 'Gentle hydration check',
      expectToday: 'Frequent trips to the toilet are normal as blood flow increases.',
      quickTip: 'Drink water steadily through the day rather than all at once at night.',
    },
    {
      headline: 'Check in with yourself',
      expectToday: 'Mood shifts and breast tenderness are common early signs.',
      quickTip: 'Log a quick check-in if anything feels new or uncomfortable.',
    },
  ],
  2: [
    {
      headline: 'Steadier energy window',
      expectToday: 'Many mothers feel lighter and more energetic in the second trimester.',
      quickTip: 'Use good-energy days to book your next antenatal visit or scan.',
    },
    {
      headline: 'Baby is growing stronger',
      expectToday: 'Your bump is expanding and mild stretching around your belly is common.',
      quickTip: 'Include leafy greens, beans, eggs, or fish in your meals today.',
    },
    {
      headline: 'Listen for gentle movement',
      expectToday: 'Around mid-pregnancy, first flutters or kicks may start to appear.',
      quickTip: 'Sit quietly after a meal if you want to notice baby moving.',
    },
    {
      headline: 'Protect against malaria',
      expectToday: 'Sleeping under a treated net and asking about Intermittent Preventive Treatment in pregnancy helps keep you safe.',
      quickTip: 'Check your next antenatal visit for malaria prevention doses.',
    },
    {
      headline: 'Support your back',
      expectToday: 'As your belly grows, your lower back works harder when standing.',
      quickTip: 'Wear comfortable flat shoes and rest with a pillow behind your back.',
    },
    {
      headline: 'Skin and comfort',
      expectToday: 'Mild itching or tight skin over your belly is common as it stretches.',
      quickTip: 'Keep skin moisturised and wear loose, breathable cotton clothing.',
    },
    {
      headline: 'Mid-pregnancy check',
      expectToday: 'Blood pressure and urine checks at clinic visits protect you and baby.',
      quickTip: 'Write down any questions for your midwife before your next visit.',
    },
  ],
  3: [
    {
      headline: 'Active baby movements',
      expectToday: 'Kicks, rolls, and stretches should feel familiar in a regular pattern.',
      quickTip: 'If baby moves much less than usual today, go to your clinic right away.',
    },
    {
      headline: 'Sleep on your side',
      expectToday: 'Lying flat on your back can feel heavy or breathless in late pregnancy.',
      quickTip: 'Rest on your left side with a pillow between your knees for comfort.',
    },
    {
      headline: 'Check your birth plan',
      expectToday: 'Knowing your hospital, transport, and escort removes stress later.',
      quickTip: 'Review your birth plan and confirm who will go with you.',
    },
    {
      headline: 'Swelling and blood pressure',
      expectToday: 'Mild ankle swelling at the end of the day is common in late pregnancy.',
      quickTip: 'Sudden face or hand swelling with a bad headache needs urgent care.',
    },
    {
      headline: 'Smaller, frequent meals',
      expectToday: 'Baby is taking up more space, so large meals can cause heartburn.',
      quickTip: 'Eat smaller portions and stay upright for a little while after eating.',
    },
    {
      headline: 'Hospital bag check',
      expectToday: 'Keeping your clinic card and essentials together saves time.',
      quickTip: 'Put your antenatal card and emergency numbers in one easy-to-grab place.',
    },
    {
      headline: 'Count down with calm',
      expectToday: 'Practice tightenings can happen as your body prepares for birth.',
      quickTip: 'Regular, painful contractions or your water breaking mean it is time to go.',
    },
  ],
};

const MILESTONE_DAYS: Record<number, DaySeed> = {
  28: {
    headline: 'Week 4 milestone',
    expectToday: 'A pregnancy test can now show positive as early hormones rise.',
    quickTip: 'Book your first antenatal visit as soon as you confirm pregnancy.',
  },
  56: {
    headline: 'Week 8 · Early organs forming',
    expectToday: 'Baby is tiny, yet major organs are already taking shape.',
    quickTip: 'Ask your clinic about a dating scan and booking blood tests.',
  },
  84: {
    headline: 'Week 12 · End of 1st trimester',
    expectToday: 'Nausea often begins to ease around this stage for many women.',
    quickTip: 'Confirm your antenatal schedule and preferred hospital.',
  },
  112: {
    headline: 'Week 16 · Into the 2nd trimester',
    expectToday: 'Your bump may start showing more clearly this week.',
    quickTip: 'Ask your midwife when your first Intermittent Preventive Treatment in pregnancy dose is due.',
  },
  140: {
    headline: 'Halfway there · Week 20',
    expectToday: 'You have reached the midpoint of pregnancy and baby can hear sounds.',
    quickTip: 'Ask about your mid-pregnancy ultrasound scan if you have not had one.',
  },
  168: {
    headline: 'Week 24 · Growing stronger',
    expectToday: 'Baby movements are becoming clearer and more regular.',
    quickTip: 'Keep up your iron and folic acid as advised by your clinic.',
  },
  196: {
    headline: 'Week 28 · Welcome to 3rd trimester',
    expectToday: 'Visits usually become more frequent now to watch blood pressure and growth.',
    quickTip: 'Start setting aside your hospital bag and transport plan.',
  },
  224: {
    headline: 'Week 32 · Preparing for birth',
    expectToday: 'Baby is gaining weight steadily and space inside feels snug.',
    quickTip: 'Confirm your preferred hospital and backup clinic in Birth plan.',
  },
  252: {
    headline: 'Week 36 · Almost full term',
    expectToday: 'Baby may sit lower in your pelvis, making breathing feel a bit easier.',
    quickTip: 'Keep your antenatal card, phone, and emergency contacts ready.',
  },
  266: {
    headline: 'Week 38 · Ready any day',
    expectToday: 'Baby is considered early term and labour can start naturally soon.',
    quickTip: 'Know the signs of labour and keep your escort on standby.',
  },
  280: {
    headline: 'Estimated due date',
    expectToday: 'Only a small number of babies arrive on the exact due date — that is normal.',
    quickTip: 'Stay in touch with your clinic if labour has not started yet.',
  },
};

export function getDailyExpectation(rawDay: number): DailyExpectation {
  // rawDay is 0-based gestational age in days, matching computePregnancySnapshot.
  const day = Math.max(0, Math.min(294, Math.round(rawDay)));
  const weekNumber = Math.max(1, Math.min(42, Math.floor(day / 7)));
  const dayOfWeek = (day % 7) + 1;
  const trimester: 1 | 2 | 3 = weekNumber < 14 ? 1 : weekNumber < 28 ? 2 : 3;

  const exact = MILESTONE_DAYS[day];
  if (exact) {
    return {
      day,
      weekNumber,
      dayOfWeek,
      trimester,
      weekLabel: `Week ${weekNumber} · Day ${dayOfWeek}`,
      headline: exact.headline,
      expectToday: exact.expectToday,
      quickTip: exact.quickTip,
      clinicallyReviewed: false,
    };
  }

  const rotation = TRIMESTER_DAILY_ROTATION[trimester];
  const seed = rotation[day % rotation.length];
  const weekContent = getLocalWeekContent(weekNumber);

  // On day 1 of each week, surface the week's baby development snippet so every week feels fresh.
  const expectToday =
    dayOfWeek === 1 ? weekContent.babyDevelopment : seed.expectToday;

  return {
    day,
    weekNumber,
    dayOfWeek,
    trimester,
    weekLabel: `Week ${weekNumber} · Day ${dayOfWeek}`,
    headline: dayOfWeek === 1 ? `Start of Week ${weekNumber}` : seed.headline,
    expectToday,
    quickTip: seed.quickTip,
    clinicallyReviewed: false,
  };
}
