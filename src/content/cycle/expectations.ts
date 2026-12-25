/**
 * Copy for "Today for you" expectation cards.
 * CLINICAL REVIEW REQUIRED — educational only. Never diagnoses pregnancy or any condition,
 * and never describes a day as "safe" for unprotected sex.
 */

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const EXPECT_COPY = {
  positiveTest: (dateLabel: string) => ({
    title: 'Possible pregnancy',
    body: `You logged a positive pregnancy test on ${dateLabel}. Book a visit with a clinician or antenatal clinic to confirm and start care. Get urgent help for severe one-sided pain, heavy bleeding or fainting.`,
  }),
  negativeTestStillLate: (retestLabel: string) => ({
    title: 'Negative test, period still late',
    body: `Tests can be negative very early. If your period still hasn’t started, test again around ${retestLabel} using first-morning urine.`,
  }),
  absent90: {
    title: 'No period for 90 days or more',
    body: 'Going three months or more without a period is worth checking with a doctor, even if a pregnancy test is negative.',
  },
  lateAfterUnprotected: (daysLate: number) => ({
    title: `Period ${plural(daysLate, 'day')} late — consider a pregnancy test`,
    body: 'You logged unprotected or unsure-protection sex since your last period. A home pregnancy test is reliable from now on.',
  }),
  late: (daysLate: number, withinVariation: boolean) => ({
    title: `Period ${plural(daysLate, 'day')} late`,
    body: withinVariation
      ? 'This is still within the variation seen in your past cycles. Stress, illness, travel or changes in routine can delay a period.'
      : 'Stress, illness, travel, weight changes or new medication can delay a period. If you have had sex since your last period, a pregnancy test can tell you.',
  }),
  emergencyContraception: {
    title: 'Emergency contraception window',
    body: 'Unprotected or unsure-protection sex was logged in the last 5 days. If you want to avoid pregnancy, emergency contraception works best the sooner it is taken — speak to a pharmacist or clinician.',
  },
  testNow: {
    title: 'You can take a pregnancy test now',
    body: 'Based on sex logged since your last period, a home pregnancy test is now most informative.',
  },
  testFrom: (dateLabel: string) => ({
    title: `Pregnancy test most informative from ${dateLabel}`,
    body: 'Testing earlier can give a false negative. This date is marked on your calendar.',
  }),
  periodToday: {
    title: 'Your period may start today',
    body: 'Keep pads or tampons with you. Tap “Log” when it starts so your predictions stay accurate.',
  },
  periodSoon: (days: number, dateLabel: string) => ({
    title: `Period expected in ${plural(days, 'day')}`,
    body: `Estimated to start around ${dateLabel}. You may notice premenstrual signs such as bloating or tender breasts.`,
  }),
  periodInProgress: (day: number, endLabel: string) => ({
    title: `Period · day ${day}`,
    body: `Expected to end around ${endLabel}. Log your flow each day — it helps Nneka learn your usual period length.`,
  }),
  crampPattern: (dayList: string) => ({
    title: 'Cramps tend to peak for you',
    body: `In past periods your pain was strongest on ${dayList}. Heat, gentle movement and rest can help. See a doctor if pain stops you doing normal activities.`,
  }),
  ovulationSigns: {
    title: 'Signs of ovulation logged',
    body: 'A positive ovulation test or clear, stretchy (egg-white) discharge suggests ovulation is likely in the next day or two. This is when pregnancy is most likely.',
  },
  fertileNow: {
    title: 'High chance of getting pregnant',
    body: 'You are in your estimated fertile window. Calendar estimates can’t confirm ovulation and are not a reliable way to avoid pregnancy.',
  },
  fertileSoon: (days: number) => ({
    title: `Fertile window starts in ${plural(days, 'day')}`,
    body: 'Pregnancy chances rise over the next few days. Watch for clear, stretchy discharge — a common sign ovulation is near.',
  }),
  unusualDischarge: {
    title: 'You logged unusual discharge',
    body: 'Changes in colour, smell or itching can be a sign of infection. A pharmacist or clinic can check this — seek care sooner if you also have pain or fever.',
  },
  spottingOutsidePeriod: {
    title: 'Spotting between periods',
    body: 'Light spotting can happen around ovulation or with hormonal contraception. If it keeps happening, happens after sex, or you could be pregnant, talk to a clinician.',
  },
  moodDip: (phaseName: string) => ({
    title: `Your mood tends to dip in the ${phaseName.toLowerCase()}`,
    body: 'Your logs show lower mood at this point in your cycle. Plan some rest, keep moving gently and reach out to someone you trust.',
  }),
  energyDip: (phaseName: string) => ({
    title: `Energy is usually lower for you in the ${phaseName.toLowerCase()}`,
    body: 'Prioritise sleep, iron-rich foods and lighter workouts over the next few days.',
  }),
  lowSleep: (hours: string) => ({
    title: 'You’ve been sleeping less',
    body: `You averaged about ${hours} hours recently. Short sleep can make cramps, mood changes and cravings feel worse.`,
  }),
  lowWater: {
    title: 'Drink a little more water',
    body: 'Staying hydrated can ease bloating and headaches. Aim for a glass with each meal.',
  },
  irregular: {
    title: 'Your cycles vary quite a bit',
    body: 'Predictions are less certain when cycle lengths change a lot. If your cycles keep varying, a doctor can check what might be going on.',
  },
  learning: {
    title: 'Predictions improve as you log',
    body: 'Log each period start and a few daily symptoms. After two or three cycles your estimates become more personal.',
  },
  logToday: {
    title: 'How are you feeling today?',
    body: 'Log your flow, symptoms and mood. Nneka uses your logs to tell you what to expect next.',
  },
} as const;
