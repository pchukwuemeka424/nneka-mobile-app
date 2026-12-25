/**
 * Nigeria-focused Antenatal Care overlays for the Pregnancy hub & week detail.
 * Educational — align with Federal Ministry of Health / World Health Organization before clinical publication.
 */

export type NigeriaWeekFocus = {
  weekFrom: number;
  weekTo: number;
  trimesterLabel: string;
  ancFocus: string;
  medicinesAsk: string[];
  malariaFocus: string;
  nutritionLocal: string;
  askAtClinic: string[];
  thingsToDo: string[];
  dangerSigns: string;
  ancPackId: 'booking' | 'followup-2' | 'third-trimester' | 'pnc';
};

export const NIGERIA_PREGNANCY_FOCUSES: NigeriaWeekFocus[] = [
  {
    weekFrom: 1,
    weekTo: 13,
    trimesterLabel: 'First trimester',
    ancFocus:
      'Confirm pregnancy, book Antenatal Care early, start folic acid / iron as advised, and get a Tetanus Toxoid plan.',
    medicinesAsk: ['Folic acid / iron', 'Tetanus Toxoid schedule', 'Any prescribed anti-nausea advice'],
    malariaFocus:
      'Sleep under an insecticide-treated net every night. Fever in pregnancy needs same-day clinic review — do not self-medicate.',
    nutritionLocal:
      'Eat beans, eggs, fish, leafy greens (ugu, spinach), fruits, and drink clean water. Avoid alcohol and raw / poorly washed foods.',
    askAtClinic: [
      'What is my due date?',
      'Which tests do I need at booking?',
      'Where should I deliver?',
      'When is my next Antenatal Care visit?',
    ],
    thingsToDo: [
      'Book first Antenatal Care contact as soon as pregnancy is confirmed',
      'Save hospital / midwife phone numbers',
      'Add emergency contacts in Nneka Profile',
      'Start a simple symptom check-in habit',
    ],
    dangerSigns:
      'Heavy bleeding, severe one-sided pain, fainting, fever, or vomiting with no fluids — seek care now / use SOS.',
    ancPackId: 'booking',
  },
  {
    weekFrom: 14,
    weekTo: 27,
    trimesterLabel: 'Second trimester',
    ancFocus:
      'Keep Antenatal Care visits, ask about Intermittent Preventive Treatment in pregnancy from the second trimester if eligible, and track baby movements when they begin.',
    medicinesAsk: ['Intermittent Preventive Treatment in pregnancy dose timing if eligible', 'Continue iron / folate', 'Tetanus Toxoid catch-up if still due'],
    malariaFocus:
      'Ask your clinician about Intermittent Preventive Treatment in pregnancy (usually given at Antenatal Care visits in eligible pregnancies). Keep using a treated net.',
    nutritionLocal:
      'Prioritise iron-rich local foods (beans, liver if advised, dark greens) plus protein and clean water. Rest in the heat of the day when possible.',
    askAtClinic: [
      'When is my next Intermittent Preventive Treatment in pregnancy dose?',
      'Is my blood pressure normal?',
      'When should I feel regular movements?',
      'What danger signs must I never ignore?',
    ],
    thingsToDo: [
      'Attend every scheduled Antenatal Care visit',
      'Note baby’s usual movement pattern once movements are clear',
      'Plan transport money and escort for later pregnancy',
      'Connect your hospital with a Nneka connection code if available',
    ],
    dangerSigns:
      'Reduced movements, severe headache with vision changes, swelling of face/hands, fluid leak, fever, or vaginal bleeding — same-day care.',
    ancPackId: 'followup-2',
  },
  {
    weekFrom: 28,
    weekTo: 36,
    trimesterLabel: 'Third trimester',
    ancFocus:
      'Visits become more frequent. Finish remaining Tetanus Toxoid and Intermittent Preventive Treatment in pregnancy if due, confirm delivery facility, and practise birth preparedness (escort, bag, cash, documents).',
    medicinesAsk: ['Complete Intermittent Preventive Treatment in pregnancy if still due', 'Iron as prescribed', 'Any blood pressure medicines only if prescribed'],
    malariaFocus:
      'Malaria late in pregnancy is dangerous. Seek care early for fever. Continue net use.',
    nutritionLocal:
      'Small frequent meals if heartburn is bad; keep soft local staples and fruit handy. Stay hydrated.',
    askAtClinic: [
      'Is baby in a good position?',
      'What are labour warning signs for me?',
      'Who do I call at night?',
      'What should I bring for delivery?',
    ],
    thingsToDo: [
      'Confirm preferred maternity facility that can deliver / do C-section if needed',
      'Pack hospital bag outline and documents (Antenatal Care card, ID)',
      'Agree day and night transport plan with family',
      'Identify who will support Omugwo after birth',
    ],
    dangerSigns:
      'Regular contractions, waters breaking, bleeding, severe headache, fits, fever, or reduced movements — go to maternity care / SOS.',
    ancPackId: 'third-trimester',
  },
  {
    weekFrom: 37,
    weekTo: 42,
    trimesterLabel: 'Term / late pregnancy',
    ancFocus:
      'Know when to go to hospital, keep phone charged, and attend all reviews. Discuss post-dates monitoring with your clinician.',
    medicinesAsk: ['Only medicines prescribed for you', 'Confirm any outstanding vaccines / Tetanus Toxoid'],
    malariaFocus: 'Continue net use; fever still needs urgent review even at term.',
    nutritionLocal: 'Light, frequent meals and clean water. Keep snacks for labour journey.',
    askAtClinic: [
      'When should I come in if labour starts at night?',
      'What happens if I go past my due date?',
      'Is my blood pressure OK today?',
    ],
    thingsToDo: [
      'Keep escort and transport ready 24/7',
      'Hospital bag and Antenatal Care card by the door',
      'Emergency contacts + SOS tested in Profile',
      'After birth, open Baby Care + Omugwo in Nneka',
    ],
    dangerSigns:
      'Labour danger signs, bleeding, reduced movements, or feeling very unwell — do not wait at home.',
    ancPackId: 'third-trimester',
  },
];

export function getNigeriaFocusForWeek(weekNumber: number): NigeriaWeekFocus {
  const week = Math.min(42, Math.max(1, weekNumber));
  return (
    NIGERIA_PREGNANCY_FOCUSES.find((f) => week >= f.weekFrom && week <= f.weekTo) ??
    NIGERIA_PREGNANCY_FOCUSES[0]
  );
}

/** Journey shortcuts shown on the My Journey tab for the current week band. */
export function hubPrioritiesForWeek(weekNumber: number): { title: string; subtitle: string; href: string }[] {
  const focus = getNigeriaFocusForWeek(weekNumber);
  return [
    {
      title: 'Antenatal visit guide',
      subtitle: 'What happens at your visit and what to ask',
      href: `/anc/${focus.ancPackId}`,
    },
    {
      title: 'Birth plan',
      subtitle: 'Hospital, transport, bag and documents',
      href: '/birth-prep',
    },
    {
      title: 'Baby care and Omugwo',
      subtitle: 'Record the birth, vaccines and recovery',
      href: '/baby-care',
    },
    {
      title: 'Cycle tracker',
      subtitle: 'Track periods after pregnancy',
      href: '/cycle',
    },
  ];
}
