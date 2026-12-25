/**
 * Calendar-date helpers for cycle maths.
 * All cycle dates are `yyyy-MM-dd` keys. Arithmetic runs on UTC day numbers so
 * DST transitions and device time zones never shift a recorded date.
 */

const DATE_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export function isDateKey(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = DATE_KEY.exec(value);
  if (!match) return false;
  const [, y, m, d] = match;
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  return (
    date.getUTCFullYear() === Number(y) &&
    date.getUTCMonth() === Number(m) - 1 &&
    date.getUTCDate() === Number(d)
  );
}

export function dayNumber(key: string): number {
  const match = DATE_KEY.exec(key);
  if (!match) throw new Error(`Invalid date key: ${key}`);
  return Math.round(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / MS_PER_DAY);
}

export function fromDayNumber(day: number): string {
  const date = new Date(day * MS_PER_DAY);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysKey(key: string, days: number): string {
  return fromDayNumber(dayNumber(key) + days);
}

/** b - a in whole calendar days. */
export function diffDays(a: string, b: string): number {
  return dayNumber(b) - dayNumber(a);
}

export function compareKeys(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Today's calendar date in an IANA time zone (falls back to device local date). */
export function todayInTimeZone(timeZone: string | null | undefined, now: Date = new Date()): string {
  if (timeZone) {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(now);
      const get = (type: string) => parts.find((p) => p.type === type)?.value;
      const key = `${get('year')}-${get('month')}-${get('day')}`;
      if (isDateKey(key)) return key;
    } catch {
      // Unknown zone — fall through to device date.
    }
  }
  return localDateKey(now);
}

export function localDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Device time zone, e.g. "Africa/Lagos" or "Europe/London". */
export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Lagos';
  } catch {
    return 'Africa/Lagos';
  }
}

/** Noon local Date for display formatting of a date key. */
export function keyToDisplayDate(key: string): Date {
  return new Date(`${key}T12:00:00`);
}

/**
 * Convert a wall-clock time in an IANA zone to a UTC instant.
 * Used for notification scheduling so "08:00 Lagos" stays 08:00 Lagos.
 */
export function zonedTimeToUtc(dateKey: string, time: string, timeZone: string): Date {
  const [hh = '8', mm = '0'] = time.split(':');
  const guess = new Date(`${dateKey}T${hh.padStart(2, '0')}:${mm.padStart(2, '0')}:00Z`);
  const offset = timeZoneOffsetMinutes(timeZone, guess);
  const first = new Date(guess.getTime() - offset * 60_000);
  // Re-evaluate once in case the offset differs at the corrected instant (DST edges).
  const offset2 = timeZoneOffsetMinutes(timeZone, first);
  return offset2 === offset ? first : new Date(guess.getTime() - offset2 * 60_000);
}

export function timeZoneOffsetMinutes(timeZone: string, at: Date): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).formatToParts(at);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
    const asUtc = Date.UTC(
      get('year'),
      get('month') - 1,
      get('day'),
      get('hour') % 24,
      get('minute'),
      get('second')
    );
    return Math.round((asUtc - at.getTime()) / 60_000);
  } catch {
    return -at.getTimezoneOffset();
  }
}
