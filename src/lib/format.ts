import { format, isValid, parseISO } from 'date-fns';

function toDate(value: string | Date): Date | null {
  const date = typeof value === 'string' ? parseISO(value) : value;
  return isValid(date) ? date : null;
}

/** e.g. "Mon 3 Mar 2026" */
export function formatFriendlyDate(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const date = toDate(value);
  return date ? format(date, 'EEE d MMM yyyy') : String(value);
}

/** e.g. "Mon 3 Mar, 10:30 AM" */
export function formatFriendlyDateTime(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const date = toDate(value);
  return date ? format(date, 'EEE d MMM, h:mm a') : String(value);
}

/** Kobo → "₦15,000" (drops kobo when whole). */
export function formatNaira(kobo: number | null | undefined): string {
  if (kobo == null) return '—';
  const naira = kobo / 100;
  return `₦${naira.toLocaleString('en-NG', {
    minimumFractionDigits: Number.isInteger(naira) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}
