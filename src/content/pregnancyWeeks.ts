/**
 * Educational week-by-week content for offline fallback.
 * CLINICAL REVIEW REQUIRED before treating as approved medical advice.
 * Content is intentionally high-level and general; verify against local
 * Nigerian Federal Ministry of Health / World Health Organization antenatal guidance before publication.
 */

export type LocalWeekContent = {
  weekNumber: number;
  babyDevelopment: string;
  motherChanges: string;
  whatToExpect: string;
  guidance: string;
  nutrition: string;
  antenatalCare: string;
  warningSigns: string;
  preparation: string;
  clinicallyReviewed: false;
};

function week(
  weekNumber: number,
  fields: Omit<LocalWeekContent, 'weekNumber' | 'clinicallyReviewed'>
): LocalWeekContent {
  return { weekNumber, clinicallyReviewed: false, ...fields };
}

/** Representative weeks + generator fill for 1–42 */
const HIGHLIGHTS: Record<number, Omit<LocalWeekContent, 'weekNumber' | 'clinicallyReviewed'>> = {
  4: {
    babyDevelopment: 'Early embryonic structures are forming.',
    motherChanges: 'You may notice missed period, fatigue, or mild nausea.',
    whatToExpect: 'A positive pregnancy test is common around this time.',
    guidance: 'Start prenatal vitamins with folic acid if not already taking them — confirm dose with a clinician.',
    nutrition: 'Focus on hydration, balanced meals, and avoiding alcohol.',
    antenatalCare: 'Book your first antenatal contact once pregnancy is confirmed.',
    warningSigns: 'Severe one-sided pain, heavy bleeding, or fainting need urgent care.',
    preparation: 'Note your last menstrual period date for dating discussions.',
  },
  8: {
    babyDevelopment: 'Major organs continue forming; the embryo is still very small.',
    motherChanges: 'Breast tenderness, nausea, and frequent urination are common.',
    whatToExpect: 'Energy may dip; smell sensitivity can increase.',
    guidance: 'Rest when needed and eat small frequent meals if nauseated.',
    nutrition: 'Iron-rich foods and adequate protein support early pregnancy.',
    antenatalCare: 'Discuss dating ultrasound and booking blood tests with your clinic.',
    warningSigns: 'Heavy bleeding, severe pain, or fever require urgent assessment.',
    preparation: 'Share pregnancy news with your preferred hospital when ready.',
  },
  12: {
    babyDevelopment: 'The fetus is more formed; risk of early miscarriage is lower than earlier weeks for many pregnancies.',
    motherChanges: 'Nausea may ease for some; clothes may feel tighter.',
    whatToExpect: 'A visible bump may start for some women.',
    guidance: 'Continue gentle activity unless advised otherwise by your clinician.',
    nutrition: 'Include ugu / spinach, beans, eggs, fish, fruits, and clean water.',
    antenatalCare:
      'Complete booking labs if not done; ask about Tetanus Toxoid and when Intermittent Preventive Treatment in pregnancy starts in the second trimester.',
    warningSigns: 'Persistent vomiting with inability to keep fluids needs care.',
    preparation: 'Confirm your antenatal schedule and preferred delivery hospital.',
  },
  20: {
    babyDevelopment: 'Growth continues; movements may become clearer.',
    motherChanges: 'The uterus is rising; round ligament discomfort can occur.',
    whatToExpect: 'You may feel flutters or kicks depending on placental position.',
    guidance: 'Learn your baby’s usual movement pattern from mid-pregnancy onward.',
    nutrition: 'Continue iron-rich local foods (beans, greens) and clean water; rest in extreme heat.',
    antenatalCare:
      'Ask about Intermittent Preventive Treatment in pregnancy if eligible, blood pressure check, and any ultrasound your clinic recommends.',
    warningSigns: 'Reduced movements, severe headache, fever, or fluid leak need same-day care.',
    preparation: 'Start birth preparedness: escort, transport money, hospital contacts.',
  },
  28: {
    babyDevelopment: 'The baby continues gaining weight and practicing breathing movements.',
    motherChanges: 'Shortness of breath, heartburn, or swelling of feet can appear.',
    whatToExpect: 'Sleep may be harder; side-lying often feels more comfortable.',
    guidance: 'Track movements daily and report a clear reduction promptly.',
    nutrition: 'Small frequent meals can ease heartburn.',
    antenatalCare:
      'Visit frequency often increases. Ask about Intermittent Preventive Treatment in pregnancy doses still due and iron/folate.',
    warningSigns: 'Severe headache, vision changes, sudden swelling, fever, or reduced movements need urgent care.',
    preparation: 'Open Birth Prep in Nneka: escort, transport money, preferred maternity facility.',
  },
  36: {
    babyDevelopment: 'Most babies are getting ready for birth; position matters for delivery planning.',
    motherChanges: 'Pelvic pressure and Braxton Hicks tightenings are common.',
    whatToExpect: 'Clinic visits are more frequent.',
    guidance: 'Know labour onset signs and when to go to hospital.',
    nutrition: 'Stay hydrated and keep energy-rich snacks available.',
    antenatalCare:
      'Discuss delivery plan, danger signs, emergency contacts, and complete Tetanus Toxoid and Intermittent Preventive Treatment in pregnancy if still recommended.',
    warningSigns: 'Regular contractions, fluid leak, bleeding, fever, or reduced movements need care now.',
    preparation: 'Finalize support person, documents, transport, and Omugwo helper after birth.',
  },
  40: {
    babyDevelopment: 'Your baby may be ready to be born around this time — many births occur between 37 and 42 weeks.',
    motherChanges: 'Waiting can be emotionally and physically demanding.',
    whatToExpect: 'Your clinic may discuss monitoring or induction based on local protocol.',
    guidance: 'Attend all scheduled reviews; do not ignore reduced movements.',
    nutrition: 'Keep meals light and nutritious.',
    antenatalCare: 'Follow clinician guidance for post-dates monitoring.',
    warningSigns: 'Any labour danger sign, bleeding, or reduced movements is urgent.',
    preparation: 'Keep phone charged and emergency contacts ready.',
  },
};

function fallbackForWeek(weekNumber: number): Omit<LocalWeekContent, 'weekNumber' | 'clinicallyReviewed'> {
  const trimester =
    weekNumber < 14 ? 'first' : weekNumber < 28 ? 'second' : 'third';
  return {
    babyDevelopment: `Around week ${weekNumber}, your baby continues growing through the ${trimester} trimester.`,
    motherChanges: `Your body continues adapting in week ${weekNumber}. Changes vary widely between women.`,
    whatToExpect: 'Symptoms differ for everyone. Track what is new for you and discuss concerns with your clinician.',
    guidance:
      'Confirm all health decisions with a qualified healthcare provider.',
    nutrition:
      'Eat a varied diet with iron, protein, fruits, vegetables, and clean water. Avoid alcohol.',
    antenatalCare:
      'Keep antenatal appointments and follow the schedule recommended by your hospital or midwife.',
    warningSigns:
      'Heavy bleeding, fits, severe breathing difficulty, severe headache with vision changes, or reduced fetal movements need urgent care. This app does not replace emergency services.',
    preparation:
      'Keep your hospital contacts, transport plan, and emergency contacts up to date.',
  };
}

export const PREGNANCY_WEEKS: LocalWeekContent[] = Array.from({ length: 42 }, (_, i) => {
  const weekNumber = i + 1;
  return week(weekNumber, HIGHLIGHTS[weekNumber] ?? fallbackForWeek(weekNumber));
});

export function getLocalWeekContent(weekNumber: number): LocalWeekContent {
  const clamped = Math.min(42, Math.max(1, weekNumber));
  return PREGNANCY_WEEKS[clamped - 1];
}
