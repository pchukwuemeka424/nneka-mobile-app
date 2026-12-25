/**
 * Lightweight local-language strings for SOS, Omugwo, danger signs, birth prep.
 * Foundations only — expand after clinical/community review.
 */

export type AppLanguage = 'en' | 'ig' | 'yo' | 'ha' | 'pcm';

export const LANGUAGE_LABELS: Record<AppLanguage, string> = {
  en: 'English',
  ig: 'Igbo',
  yo: 'Yorùbá',
  ha: 'Hausa',
  pcm: 'Pidgin',
};

export type MessageKey =
  | 'sos.title'
  | 'sos.needHelp'
  | 'sos.call112'
  | 'sos.sendAlert'
  | 'sos.whileYouWait'
  | 'danger.seekCare'
  | 'omugwo.title'
  | 'omugwo.educational'
  | 'birthPrep.title'
  | 'birthPrep.transport'
  | 'cycle.title'
  | 'cycle.estimated'
  | 'cycle.recorded'
  | 'cycle.logPeriod'
  | 'cycle.notContraception'
  | 'cycle.notDiagnosis'
  | 'cycle.periodLate'
  | 'cycle.takeTest'
  | 'cycle.bodyThisWeek'
  | 'cycle.askNneka'
  | 'cycle.askNotStored'
  | 'cycle.moodDiary'
  | 'cycle.reports'
  | 'cycle.reportsPrivate'
  | 'cycle.coach'
  | 'cycle.getHelpNow';

/** English is complete; other languages fall back to English until community-reviewed. */
const MESSAGES: { en: Record<MessageKey, string> } & Record<
  Exclude<AppLanguage, 'en'>,
  Partial<Record<MessageKey, string>>
> = {
  en: {
    'sos.title': 'Emergency SOS',
    'sos.needHelp': 'Need urgent help?',
    'sos.call112': 'Call emergency services',
    'sos.sendAlert': 'Send SOS alert',
    'sos.whileYouWait': 'While you wait',
    'danger.seekCare': 'Please get care now',
    'omugwo.title': 'Omugwo care plan',
    'omugwo.educational': 'Not a substitute for clinical care.',
    'birthPrep.title': 'Birth preparedness',
    'birthPrep.transport': 'Transport & escort plan',
    'cycle.title': 'Cycle Intelligence',
    'cycle.estimated': 'Estimated',
    'cycle.recorded': 'Recorded',
    'cycle.logPeriod': 'Log period',
    'cycle.notContraception': 'Estimates only — not contraception. Pregnancy is possible on any day.',
    'cycle.notDiagnosis': 'Not a medical diagnosis.',
    'cycle.periodLate': 'Your period has not started on the estimated date.',
    'cycle.takeTest': 'If you have had sex since your last period, consider a pregnancy test.',
    'cycle.bodyThisWeek': 'Your Body This Week',
    'cycle.askNneka': 'Ask Nneka',
    'cycle.askNotStored': 'Your questions are not saved.',
    'cycle.moodDiary': 'Mood diary',
    'cycle.reports': 'Health reports',
    'cycle.reportsPrivate': 'Your private intimacy log is never included in reports.',
    'cycle.coach': 'Nutrition & fitness',
    'cycle.getHelpNow': 'I need help now',
  },
  ig: {
    'sos.title': 'SOS Mberede',
    'sos.needHelp': 'Ị chọrọ enyemaka ngwa ngwa?',
    'sos.call112': 'Kpọọ ọrụ mberede',
    'sos.sendAlert': 'Zipu ọkwa SOS',
    'sos.whileYouWait': 'Ka ị na-eche',
    'danger.seekCare': 'Gaa nweta nlekọta ugbu a',
    'omugwo.title': 'Atụmatụ Omugwo',
    'omugwo.educational': 'Ọ bụghị nọchiri nlekọta dọkịta.',
    'birthPrep.title': 'Nkwadobe ọmụmụ',
    'birthPrep.transport': 'Atụmatụ ụgbọala na onye so gị',
  },
  yo: {
    'sos.title': 'SOS Pajawiri',
    'sos.needHelp': 'Ṣe o nílò ìrànlọ́wọ́ kíákíá?',
    'sos.call112': 'Pe àwọn iṣẹ́ pajawiri',
    'sos.sendAlert': 'Firanṣẹ́ SOS',
    'sos.whileYouWait': 'Nígbà tí o bá ń dúró',
    'danger.seekCare': 'Lọ gba ìtọ́jú nísinsìnyí',
    'omugwo.title': 'Ètò ìtọ́jú Omugwo',
    'omugwo.educational': 'Kì í rọ́pò ìtọ́jú dókítà.',
    'birthPrep.title': 'Ìmúrasílẹ̀ ìbímọ',
    'birthPrep.transport': 'Ètò ọkọ̀ àti alábàákẹ́gbẹ́',
  },
  ha: {
    'sos.title': 'SOS Gaggawa',
    'sos.needHelp': 'Kuna bukatar taimako nan take?',
    'sos.call112': 'Kira hidimar gaggawa',
    'sos.sendAlert': 'Aika faɗakarwar SOS',
    'sos.whileYouWait': 'Yayin da kuke jira',
    'danger.seekCare': 'Je ku nemi kulawa yanzu',
    'omugwo.title': 'Shirin kulawar Omugwo',
    'omugwo.educational': 'Ba maye gurbin likita ba.',
    'birthPrep.title': 'Shirin haihuwa',
    'birthPrep.transport': 'Shirin sufuri da mai rakiya',
  },
  pcm: {
    'sos.title': 'Emergency SOS',
    'sos.needHelp': 'You need urgent help?',
    'sos.call112': 'Call emergency number',
    'sos.sendAlert': 'Send SOS alert',
    'sos.whileYouWait': 'As you dey wait',
    'danger.seekCare': 'Go get care now',
    'omugwo.title': 'Omugwo care plan',
    'omugwo.educational': 'E no replace hospital care.',
    'birthPrep.title': 'Prepare for birth',
    'birthPrep.transport': 'Transport and who go follow you',
    'cycle.estimated': 'Na estimate',
    'cycle.recorded': 'You don record am',
    'cycle.logPeriod': 'Record your period',
    'cycle.notContraception': 'Na estimate only — e no be family planning. You fit get belle any day.',
    'cycle.notDiagnosis': 'E no be doctor diagnosis.',
    'cycle.periodLate': 'Your period never start for the day wey we estimate.',
    'cycle.takeTest': 'If you don sleep with man since your last period, do pregnancy test.',
    'cycle.bodyThisWeek': 'Your Body This Week',
    'cycle.askNneka': 'Ask Nneka',
    'cycle.askNotStored': 'We no dey keep your question.',
    'cycle.moodDiary': 'How you dey feel diary',
    'cycle.reports': 'Health report',
    'cycle.reportsPrivate': 'Your private sex record no go ever enter report.',
    'cycle.coach': 'Food and exercise',
    'cycle.getHelpNow': 'I need help now',
  },
};

export function t(lang: AppLanguage | string | null | undefined, key: MessageKey): string {
  const code = (lang && lang in MESSAGES ? lang : 'en') as AppLanguage;
  return (MESSAGES[code] as Partial<Record<MessageKey, string>>)[key] ?? MESSAGES.en[key];
}
