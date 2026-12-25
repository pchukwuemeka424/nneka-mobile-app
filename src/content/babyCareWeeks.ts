/**
 * Educational baby-care week content (weeks 1–8 after birth).
 * CLINICAL REVIEW REQUIRED — not a substitute for clinic advice.
 */

export type BabyCareWeekContent = {
  week: number;
  title: string;
  whatToExpect: string;
  thingsToDo: string[];
  feedingNote: string;
  motherNote: string;
  dangerSigns: string;
  clinicallyReviewed: false;
};

function week(
  weekNumber: number,
  fields: Omit<BabyCareWeekContent, 'week' | 'clinicallyReviewed'>
): BabyCareWeekContent {
  return { week: weekNumber, clinicallyReviewed: false, ...fields };
}

const HIGHLIGHTS: Record<number, Omit<BabyCareWeekContent, 'week' | 'clinicallyReviewed'>> = {
  1: {
    title: 'Week 1 — settling at home',
    whatToExpect: 'Baby sleeps in short stretches, feeds often, and may lose a little weight before regaining.',
    thingsToDo: [
      'Support frequent feeding (day and night)',
      'Keep cord stump clean and dry per clinic advice',
      'Note wet/dirty nappies and alertness',
      'Rest when baby rests; accept caregiver help (Omugwo)',
    ],
    feedingNote: 'Newborns often feed 8–12 times in 24 hours. Seek help early for latch or supply worries.',
    motherNote: 'Bleeding (lochia) is common. Heavy soaking, fever, or foul smell need urgent care.',
    dangerSigns: 'Baby: poor feeding, floppy, fever, yellow eyes/skin worsening, difficulty breathing. Mother: heavy bleeding, fits, severe headache.',
  },
  2: {
    title: 'Week 2 — finding a rhythm',
    whatToExpect: 'Feeding may feel more predictable; umbilical stump often falls off around now.',
    thingsToDo: [
      'Confirm first postnatal / newborn check timing with clinic',
      'Keep skin-to-skin when possible',
      'Watch for jaundice that is getting worse',
      'Write questions for your clinician',
    ],
    feedingNote: 'Track whether baby seems satisfied after feeds and has regular wet nappies.',
    motherNote: 'Wound or C-section site should be healing — redness, pus, or fever need review.',
    dangerSigns: 'Persistent vomiting, no wet nappies, high-pitched cry, or mother feeling unable to cope.',
  },
  3: {
    title: 'Week 3 — growth spurts possible',
    whatToExpect: 'Some babies cluster-feed or fuss more during growth spurts.',
    thingsToDo: [
      'Respond to feeding cues; avoid forcing a rigid schedule yet',
      'Protect sleep for mother in blocks with caregiver help',
      'Keep immunisation card ready for upcoming visits',
    ],
    feedingNote: 'Cluster feeding can be normal. If baby is not gaining or is lethargic, seek care.',
    motherNote: 'Mood swings can happen. Talk to someone if low mood lasts most days.',
    dangerSigns: 'Breast redness with fever, calf swelling, chest pain, or thoughts of self-harm.',
  },
  4: {
    title: 'Week 4 — one-month mark',
    whatToExpect: 'Baby may start longer awake windows; social smiles often appear in coming weeks.',
    thingsToDo: [
      'Book or confirm the 6-week clinic visit',
      'Review baby’s feeding and weight with a clinician when due',
      'Continue tummy time briefly when awake and supervised',
    ],
    feedingNote: 'Continue exclusive breastfeeding if that is your plan, or follow your clinician’s feeding guidance.',
    motherNote: 'Family planning counselling is available at many clinics when you are ready.',
    dangerSigns: 'Reduced urine output, fever, breathing difficulty, or seizures — go to care now.',
  },
  5: {
    title: 'Week 5 — preparing for 6-week visit',
    whatToExpect: 'Many clinics schedule mother and baby checks around 6 weeks.',
    thingsToDo: [
      'Pack immunisation card, Antenatal Care notes, and questions',
      'Note baby’s typical feed and sleep pattern',
      'Plan transport for the clinic day',
    ],
    feedingNote: 'Ask about feeding support at the visit if latch or supply is still hard.',
    motherNote: 'Discuss bleeding, wound healing, mood, and return to activity with your clinician.',
    dangerSigns: 'Any urgent danger sign for mother or baby — do not wait for the appointment.',
  },
  6: {
    title: 'Week 6 — clinic & early vaccines',
    whatToExpect: 'Six-week visit often includes mother check, baby growth, and first infant vaccine doses (confirm locally).',
    thingsToDo: [
      'Attend the scheduled clinic visit',
      'Ask which vaccines are due today vs next visit',
      'Confirm next immunisation date on the card',
    ],
    feedingNote: 'Ask about iron/folate for mother and vitamin guidance for baby if recommended.',
    motherNote: 'Pelvic floor and abdominal recovery take time — avoid heavy lifting if advised.',
    dangerSigns: 'High fever after vaccination lasting unusually long, or severe reaction — seek care.',
  },
  7: {
    title: 'Week 7 — building routines',
    whatToExpect: 'Day/night cues may slowly improve; every baby differs.',
    thingsToDo: [
      'Keep a simple feed/sleep log for a few days if helpful',
      'Talk, sing, and make eye contact during awake time',
      'Check upcoming 10-week immunisation date',
    ],
    feedingNote: 'Exclusive breastfeeding is recommended for about 6 months when possible — confirm with your clinician.',
    motherNote: 'Ask for help with chores so you can rest and bond.',
    dangerSigns: 'Poor weight gain concern, persistent cough, or diarrhoea with dehydration signs.',
  },
  8: {
    title: 'Week 8 — moving toward months',
    whatToExpect: 'Baby may track faces and sounds more; longer stretches of alertness are common.',
    thingsToDo: [
      'Confirm 10-week vaccine appointment',
      'Safe sleep: baby on back, clear sleep space',
      'Continue supervised tummy time',
    ],
    feedingNote: 'Growth spurts can temporarily increase feeds — watch wet nappies and alertness.',
    motherNote: 'If Omugwo is ending, plan who still helps weekly so you are not isolated.',
    dangerSigns: 'Blue lips, severe breathing difficulty, or unresponsiveness — emergency care / SOS.',
  },
};

export function getBabyCareWeekContent(weekNumber: number): BabyCareWeekContent {
  const clamped = Math.min(Math.max(1, weekNumber), 8);
  const highlight = HIGHLIGHTS[clamped];
  if (highlight) return week(clamped, highlight);
  return week(clamped, {
    title: `Week ${clamped}`,
    whatToExpect: 'Your baby continues growing. Patterns vary widely.',
    thingsToDo: ['Keep clinic appointments', 'Watch feeding and alertness', 'Ask questions early'],
    feedingNote: 'Follow feeding guidance from your clinician.',
    motherNote: 'Rest and support still matter.',
    dangerSigns: 'Fever, poor feeding, breathing difficulty, or seizures need urgent care.',
  });
}
