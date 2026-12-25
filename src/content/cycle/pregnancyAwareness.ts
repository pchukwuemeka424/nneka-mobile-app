/**
 * Pregnancy awareness + sexual health education.
 * CLINICAL REVIEW REQUIRED. Never diagnoses pregnancy.
 */

import type { CycleArticle } from './phases';

export const PREGNANCY_AWARENESS_ARTICLES: CycleArticle[] = [
  {
    slug: 'when-to-take-a-pregnancy-test',
    phase: null,
    category: 'pregnancy_awareness',
    title: 'When to take a pregnancy test',
    summary: 'From the first day of a missed period, or 3 weeks after unprotected sex.',
    body:
      'Most home tests are reliable from the first day your period is due. If you are not sure when that is, test at least 21 days after the last time you had unprotected sex. Use your first wee of the morning. If the test is negative but your period still has not come, test again a few days later. Only a test — not symptoms or a missed-period prediction — can show whether you are pregnant.',
    references: [
      { label: 'World Health Organization: Maternal health', url: 'https://www.who.int/health-topics/maternal-health' },
      { label: 'Nigeria Federal Ministry of Health', url: 'https://www.health.gov.ng/' },
    ],
    clinicallyReviewed: false,
  },
  {
    slug: 'pms-or-pregnancy',
    phase: null,
    category: 'pregnancy_awareness',
    title: 'Premenstrual Syndrome or early pregnancy?',
    summary: 'The symptoms overlap — a test is the only way to tell.',
    body:
      'Breast tenderness, tiredness, bloating, cramps and mood changes can happen with both Premenstrual Syndrome and early pregnancy. A missed period, nausea and needing to wee more often are more suggestive of pregnancy, but none of these confirm it. If pregnancy is possible, take a test.',
    clinicallyReviewed: false,
  },
  {
    slug: 'pregnancy-outside-fertile-window',
    phase: null,
    category: 'pregnancy_awareness',
    title: 'Can I get pregnant outside my fertile window?',
    summary: 'Yes — calendar estimates can be wrong.',
    body:
      'Ovulation does not always happen on the same day, and sperm can survive up to 5 days. That means pregnancy is possible on days the calendar estimates as lower risk. Nneka never shows "safe days". If you want to avoid pregnancy, use contraception.',
    clinicallyReviewed: false,
  },
  {
    slug: 'emergency-contraception',
    phase: null,
    category: 'contraception',
    title: 'Emergency contraception',
    summary: 'Options exist for up to 5 days after unprotected sex.',
    body:
      'If you had unprotected sex or your contraception failed, emergency contraception can reduce the chance of pregnancy. The copper Intrauterine Device (coil) is the most effective and can be fitted up to 5 days after sex (or up to 5 days after the earliest likely ovulation). Emergency pills should be taken as soon as possible — some work up to 3 days and others up to 5 days after sex. A pharmacist, family planning clinic or doctor can help.',
    references: [
      { label: 'World Health Organization: Emergency contraception', url: 'https://www.who.int/news-room/fact-sheets/detail/emergency-contraception' },
      { label: 'Nigeria Federal Ministry of Health', url: 'https://www.health.gov.ng/' },
    ],
    clinicallyReviewed: false,
  },
  {
    slug: 'ectopic-pregnancy-warning-signs',
    phase: null,
    category: 'warning_signs',
    title: 'Ectopic pregnancy warning signs',
    summary: 'Know the emergency signs if you could be pregnant.',
    body:
      'An ectopic pregnancy is when a pregnancy grows outside the womb, usually in a fallopian tube. It can be life-threatening. Warning signs include tummy pain low down on one side, vaginal bleeding or brown watery discharge, shoulder-tip pain, discomfort when weeing or pooing, and feeling dizzy or fainting.',
    warningSigns:
      'If you might be pregnant and have severe one-sided pain, shoulder-tip pain, or feel faint — get emergency help immediately (call 112 in Nigeria or your local emergency number).',
    references: [
      { label: 'World Health Organization: Maternal health', url: 'https://www.who.int/health-topics/maternal-health' },
      { label: 'Nigeria Federal Ministry of Health', url: 'https://www.health.gov.ng/' },
    ],
    clinicallyReviewed: false,
  },
  {
    slug: 'sexual-health-basics',
    phase: null,
    category: 'sexual_health',
    title: 'Sexual health basics',
    summary: 'Condoms protect against infections; regular checks help.',
    body:
      'Condoms are the only contraception that also protects against most sexually transmitted infections. Many sexually transmitted infections have no symptoms, so testing is a good idea with a new partner. Sexual health clinics provide confidential testing and treatment.',
    clinicallyReviewed: false,
  },
];
