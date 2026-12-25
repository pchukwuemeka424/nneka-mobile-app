/**
 * Delayed-period education + optional questionnaire.
 * CLINICAL REVIEW REQUIRED. Never diagnoses pregnancy, Polycystic Ovary Syndrome, infection or hormonal disorders.
 */

export type DelayedQuestionId =
  | 'sexually_active'
  | 'stress'
  | 'new_medication'
  | 'weight_change'
  | 'pelvic_pain'
  | 'unusual_discharge'
  | 'abnormal_bleeding'
  | 'pregnancy_test';

export type DelayedAnswer = 'yes' | 'no' | 'unsure' | 'not_taken' | 'negative' | 'positive';

export type DelayedQuestion = {
  id: DelayedQuestionId;
  question: string;
  options: { value: DelayedAnswer; label: string }[];
  sensitive?: boolean;
};

const YES_NO_UNSURE: DelayedQuestion['options'] = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
  { value: 'unsure', label: 'Not sure' },
];

export const DELAYED_QUESTIONS: DelayedQuestion[] = [
  {
    id: 'sexually_active',
    question: 'Have you been sexually active since your last period?',
    options: YES_NO_UNSURE,
    sensitive: true,
  },
  { id: 'stress', question: 'Have you experienced significant stress recently?', options: YES_NO_UNSURE },
  { id: 'new_medication', question: 'Have you started any new medication or contraception?', options: YES_NO_UNSURE },
  { id: 'weight_change', question: 'Have you had unusual weight changes or changes in exercise?', options: YES_NO_UNSURE },
  { id: 'pelvic_pain', question: 'Are you having abdominal or pelvic pain?', options: YES_NO_UNSURE },
  { id: 'unusual_discharge', question: 'Have you noticed unusual vaginal discharge?', options: YES_NO_UNSURE },
  { id: 'abnormal_bleeding', question: 'Have you had spotting or unusual bleeding?', options: YES_NO_UNSURE },
  {
    id: 'pregnancy_test',
    question: 'Have you taken a pregnancy test?',
    options: [
      { value: 'not_taken', label: 'Not yet' },
      { value: 'negative', label: 'Yes — negative' },
      { value: 'positive', label: 'Yes — positive' },
    ],
  },
];

export const DELAY_FACTORS: { title: string; body: string }[] = [
  {
    title: 'Physical or emotional stress',
    body: 'Stress affects the hormones that control ovulation, which can delay a period.',
  },
  {
    title: 'Medication and hormonal contraception',
    body: 'Starting, stopping or missing hormonal contraception, and some other medicines, can change bleeding patterns.',
  },
  {
    title: 'Pregnancy',
    body: 'If you have had sex since your last period, pregnancy is possible even when using contraception. A test can tell you.',
  },
  {
    title: 'Polycystic Ovary Syndrome',
    body: 'Polycystic Ovary Syndrome is a common hormonal condition that can cause irregular or missed periods. Only a clinician can diagnose it.',
  },
  {
    title: 'Thyroid conditions',
    body: 'An over- or under-active thyroid can affect your cycle. A blood test can check this.',
  },
  {
    title: 'Weight changes and exercise',
    body: 'Significant weight loss or gain, or a big increase in exercise, can pause ovulation.',
  },
  {
    title: 'Illness and other hormonal changes',
    body: 'Recent illness, breastfeeding, and the years before menopause can all change your cycle.',
  },
];

export const INFECTION_NOTE =
  'Infections do not usually cause a late period. Vaginal or pelvic infections can cause abnormal bleeding, unusual discharge or pelvic pain — these need their own assessment by a clinician.';

export type GuidanceCode =
  | 'general_variation'
  | 'pregnancy_test_recommended'
  | 'pregnancy_test_wait'
  | 'pregnancy_test_retest'
  | 'positive_test_next_steps'
  | 'emergency_contraception_info'
  | 'stress_info'
  | 'medication_info'
  | 'weight_exercise_info'
  | 'pain_assessment'
  | 'ectopic_warning'
  | 'infection_assessment'
  | 'abnormal_bleeding_assessment'
  | 'absent_90_evaluation'
  | 'irregular_cycle_assessment';

export const GUIDANCE_TEXT: Record<GuidanceCode, { title: string; body: string; tone: 'info' | 'action' | 'warning' }> = {
  general_variation: {
    title: 'Cycle variation is common',
    body: 'Periods can be a few days early or late, especially with stress, travel or illness. Your prediction is an estimate, not a fixed date.',
    tone: 'info',
  },
  pregnancy_test_recommended: {
    title: 'Consider a pregnancy test',
    body: 'Home pregnancy tests are most reliable from the first day your period was expected. Use first-morning urine for the best result. A test is the only way to know — symptoms and missed-period predictions cannot confirm pregnancy.',
    tone: 'action',
  },
  pregnancy_test_wait: {
    title: 'When to test',
    body: 'If it has been less than 3 weeks since you had sex, a test may be negative too early. Test again 3 weeks after sex, or from the day your period is due.',
    tone: 'info',
  },
  pregnancy_test_retest: {
    title: 'Negative test but still no period',
    body: 'If your test was negative and your period has still not started, test again in a few days. If tests stay negative and your period does not come, speak to a doctor.',
    tone: 'info',
  },
  positive_test_next_steps: {
    title: 'Positive test — next steps',
    body: 'A positive test usually means you are pregnant. Book an appointment with a doctor or antenatal clinic to confirm and plan care. Start folic acid if you are not already taking it. Nneka can track your pregnancy when you are ready.',
    tone: 'action',
  },
  emergency_contraception_info: {
    title: 'Emergency contraception',
    body: 'If you had unprotected sex in the last 5 days and do not want to be pregnant, emergency contraception may help. The copper Intrauterine Device is the most effective option; emergency pills work best the sooner they are taken. A pharmacist or clinic can advise.',
    tone: 'info',
  },
  stress_info: {
    title: 'Stress can delay periods',
    body: 'Rest, regular meals, gentle movement and support from people you trust can help your body settle.',
    tone: 'info',
  },
  medication_info: {
    title: 'Medicines and contraception',
    body: 'Hormonal contraception and some other medicines can change or stop bleeding. Check the leaflet or ask your pharmacist or prescriber.',
    tone: 'info',
  },
  weight_exercise_info: {
    title: 'Weight and exercise',
    body: 'Big changes in weight, eating or training can pause ovulation. If this continues, talk to a doctor.',
    tone: 'info',
  },
  pain_assessment: {
    title: 'Pain needs checking',
    body: 'Tummy or pelvic pain with a late period should be assessed by a clinician, especially if it is severe or on one side.',
    tone: 'warning',
  },
  ectopic_warning: {
    title: 'Important: pain when pregnancy is possible',
    body: 'Severe one-sided tummy pain, shoulder-tip pain, dizziness or fainting when you might be pregnant can be signs of an ectopic pregnancy. This is an emergency — get help immediately.',
    tone: 'warning',
  },
  infection_assessment: {
    title: 'Unusual discharge',
    body: INFECTION_NOTE,
    tone: 'warning',
  },
  abnormal_bleeding_assessment: {
    title: 'Spotting or unusual bleeding',
    body: 'Spotting can happen for many reasons. Bleeding between periods, after sex, or with pain should be checked by a clinician. If you might be pregnant, take a test.',
    tone: 'warning',
  },
  absent_90_evaluation: {
    title: 'No period for 3 months',
    body: 'Please see a doctor if you have not had a period for 3 months or more — even if pregnancy is unlikely. They can check for causes such as hormonal or thyroid changes.',
    tone: 'action',
  },
  irregular_cycle_assessment: {
    title: 'Irregular cycles',
    body: 'If your cycles keep changing a lot, a doctor can check what might be causing it.',
    tone: 'info',
  },
};
