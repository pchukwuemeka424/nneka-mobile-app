/** Age helpers from birth date for Baby Care Journey (birth → 24 months). */

export const BABY_CARE_MAX_MONTHS = 24;
export const BABY_CARE_WEEKLY_UNTIL = 8;

export function daysSinceBirth(birthDateIso: string, today = new Date()): number {
  const birth = new Date(`${birthDateIso}T12:00:00`);
  const now = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const start = new Date(birth.getFullYear(), birth.getMonth(), birth.getDate());
  return Math.max(0, Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
}

/** 1-based completed week index capped for weekly content (1–8). */
export function babyCareWeekFromBirth(birthDateIso: string, today = new Date()): number {
  const days = daysSinceBirth(birthDateIso, today);
  const week = Math.floor(days / 7) + 1;
  return Math.min(Math.max(week, 1), BABY_CARE_WEEKLY_UNTIL);
}

/** 1-based month of life, capped at 24. Month 1 = days 0–29. */
export function babyCareMonthFromBirth(birthDateIso: string, today = new Date()): number {
  const days = daysSinceBirth(birthDateIso, today);
  const month = Math.floor(days / 30.4375) + 1;
  return Math.min(Math.max(month, 1), BABY_CARE_MAX_MONTHS);
}

export function useWeeklyGuidance(birthDateIso: string, today = new Date()): boolean {
  return babyCareMonthFromBirth(birthDateIso, today) <= 2;
}

/** Baby Care covers birth to the 5th birthday. */
export const BABY_CARE_MAX_YEARS = 5;

/** Completed months of life, not capped (0 for the first month). */
export function ageInMonths(birthDateIso: string, today = new Date()): number {
  return Math.floor(daysSinceBirth(birthDateIso, today) / 30.4375);
}

export function ageLabel(birthDateIso: string, today = new Date()): string {
  const days = daysSinceBirth(birthDateIso, today);
  if (days < 14) return `Day ${days + 1}`;
  if (useWeeklyGuidance(birthDateIso, today)) {
    return `Week ${babyCareWeekFromBirth(birthDateIso, today)}`;
  }
  const months = ageInMonths(birthDateIso, today);
  if (months >= BABY_CARE_MAX_MONTHS) return yearsAndMonths(months);
  return `Month ${babyCareMonthFromBirth(birthDateIso, today)}`;
}

/** Friendly age, e.g. "5 days old", "6 weeks old", "4 months old", "2 years 3 months old". */
export function friendlyAge(birthDateIso: string, today = new Date()): string {
  const days = daysSinceBirth(birthDateIso, today);
  if (days === 0) return 'Born today';
  if (days < 14) return `${days} ${days === 1 ? 'day' : 'days'} old`;
  const months = ageInMonths(birthDateIso, today);
  if (months < 2) return `${Math.floor(days / 7)} weeks old`;
  if (months < 24) return `${months} months old`;
  return `${yearsAndMonths(months)} old`;
}

function yearsAndMonths(totalMonths: number): string {
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  const y = `${years} ${years === 1 ? 'year' : 'years'}`;
  return months ? `${y} ${months} ${months === 1 ? 'month' : 'months'}` : y;
}

export function pickNextUpcoming<T extends { due_date: string; status: string }>(
  items: T[],
  todayIso = new Date().toISOString().slice(0, 10)
): T | null {
  const upcoming = items
    .filter((item) => item.status === 'upcoming')
    .sort((a, b) => a.due_date.localeCompare(b.due_date));
  const dueOrFuture = upcoming.find((item) => item.due_date >= todayIso);
  return dueOrFuture ?? upcoming[0] ?? null;
}
