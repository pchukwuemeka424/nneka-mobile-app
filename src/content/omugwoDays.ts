/**
 * Educational Omugwo (postpartum care) day content.
 * CLINICAL REVIEW REQUIRED — cultural guidance paired with safety notes only.
 * Not medical advice; does not prescribe traditional remedies.
 */

export type OmugwoDayContent = {
  day: number;
  title: string;
  motherRecovery: string;
  newbornCare: string;
  traditionalNote: string;
  safetyNote: string;
  caregiverTip: string;
  pncReminder?: string;
  clinicallyReviewed: false;
};

function day(
  dayNumber: number,
  fields: Omit<OmugwoDayContent, 'day' | 'clinicallyReviewed'>
): OmugwoDayContent {
  return { day: dayNumber, clinicallyReviewed: false, ...fields };
}

const HIGHLIGHTS: Record<number, Omit<OmugwoDayContent, 'day' | 'clinicallyReviewed'>> = {
  1: {
    title: 'Welcome home — rest first',
    motherRecovery: 'Prioritise rest, hydration, and help with meals. Bleeding (lochia) is common after birth.',
    newbornCare: 'Keep baby warm, support breastfeeding or your chosen feeding plan, and watch wet/dirty nappies.',
    traditionalNote: 'Omugwo often begins with family support so the mother can rest and recover.',
    safetyNote: 'Heavy soaking bleeding, fainting, severe headache, fever, or baby not feeding need urgent care — use SOS.',
    caregiverTip: 'Take over chores and protect quiet rest time for mother and baby.',
    pncReminder: 'Ask your clinic when the first postnatal check is due.',
  },
  3: {
    title: 'Settling into a gentle rhythm',
    motherRecovery: 'Pain around stitches or C-section wounds can occur — keep the area clean and dry as advised by your clinician.',
    newbornCare: 'Cord stump care: keep clean and dry per clinic advice. Count feeds.',
    traditionalNote: 'Warm baths and nourishing soups are common Omugwo practices — choose what feels comforting and safe for you.',
    safetyNote: 'Worsening wound redness, foul smell, or fever needs clinical review.',
    caregiverTip: 'Prepare soft, iron-rich meals and ensure mother drinks clean water often.',
  },
  7: {
    title: 'End of the first week',
    motherRecovery: 'Mood swings can happen. Talk with your caregiver if you feel overwhelmed.',
    newbornCare: 'Jaundice (yellow eyes/skin) in the first week needs prompt clinical assessment.',
    traditionalNote: 'Family presence is a strength of Omugwo — use it for practical help, not pressure.',
    safetyNote: 'If baby is floppy, has difficulty breathing, or will not wake to feed, seek care now.',
    caregiverTip: 'Watch for mother withdrawing or crying most of the day — encourage her to speak with a clinician.',
    pncReminder: 'Many clinics schedule an early postnatal visit around this time — confirm yours.',
  },
  14: {
    title: 'Two weeks of healing',
    motherRecovery: 'Energy may still be low. Short walks indoors are fine if your clinician agrees.',
    newbornCare: 'Growth and feeding checks matter — keep your appointment card handy.',
    traditionalNote: 'Continue rest traditions that support recovery; skip any practice that causes pain or distress.',
    safetyNote: 'Breast redness with fever, calf pain/swelling, or chest pain need urgent care.',
    caregiverTip: 'Offer to attend the clinic visit and write down questions beforehand.',
  },
  21: {
    title: 'Three weeks — rebuild gently',
    motherRecovery: 'Pelvic floor and abdominal recovery take time. Avoid heavy lifting.',
    newbornCare: 'Responsive feeding and skin-to-skin when possible support bonding.',
    traditionalNote: 'Omugwo is about care, not perfection — adjust customs to your family and faith.',
    safetyNote: 'Persistent low mood, scary thoughts, or inability to care for baby need professional support.',
    caregiverTip: 'Share night feeds or diaper duty so mother can sleep in blocks.',
  },
  28: {
    title: 'Around day 40 — transition',
    motherRecovery: 'Many families mark ~40 days as a transition out of confinement. Listen to your body.',
    newbornCare: 'Immunisation schedules start soon — confirm dates with your clinic.',
    traditionalNote: 'Celebrate support received; plan who continues helping after Omugwo ends.',
    safetyNote: 'Ongoing heavy bleeding beyond what your clinician expects still needs review.',
    caregiverTip: 'Help set a simple weekly plan for meals, laundry, and clinic visits after day 40.',
    pncReminder: 'Ask about the 6-week postnatal check for mother and baby.',
  },
  40: {
    title: 'Closing Omugwo with care',
    motherRecovery: 'You can ease back into routines gradually. Family planning counselling is available at clinics.',
    newbornCare: 'Keep tracking feeds, stools, and alertness. Bring concerns early.',
    traditionalNote: 'Honour the care you received. Share what helped with your next caregiver circle.',
    safetyNote: 'Danger signs for mother or baby never “wait until next week” — call 112 or use SOS.',
    caregiverTip: 'Check in weekly even after Omugwo — isolation can increase after visitors leave.',
    pncReminder: 'Confirm your 6-week postnatal appointment if not already booked.',
  },
};

export const OMUGWO_TOTAL_DAYS = 40;

export function getOmugwoDayContent(dayNumber: number): OmugwoDayContent {
  const clamped = Math.min(Math.max(1, dayNumber), OMUGWO_TOTAL_DAYS);
  const highlight = HIGHLIGHTS[clamped];
  if (highlight) return day(clamped, highlight);

  const nearest =
    Object.keys(HIGHLIGHTS)
      .map(Number)
      .sort((a, b) => Math.abs(a - clamped) - Math.abs(b - clamped))[0] ?? 1;

  const base = HIGHLIGHTS[nearest];
  return day(clamped, {
    title: `Omugwo day ${clamped}`,
    motherRecovery: base.motherRecovery,
    newbornCare: base.newbornCare,
    traditionalNote: base.traditionalNote,
    safetyNote: base.safetyNote,
    caregiverTip: base.caregiverTip,
    pncReminder: base.pncReminder,
  });
}

export function omugwoDayFromBirth(birthDateIso: string, today = new Date()): number {
  const birth = new Date(birthDateIso);
  const start = new Date(birth.getFullYear(), birth.getMonth(), birth.getDate());
  const now = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const diff = Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  return Math.min(Math.max(diff, 1), OMUGWO_TOTAL_DAYS);
}
