/**
 * Normalize Nigerian phone numbers to E.164 (+234…).
 * Accepts: 0803…, 803…, 234803…, +234803…
 */

export function normalizeNigeriaPhone(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (!digits) return '';

  if (digits.startsWith('234') && digits.length >= 13) {
    return `+${digits.slice(0, 13)}`;
  }
  if (digits.startsWith('0') && digits.length >= 11) {
    return `+234${digits.slice(1, 11)}`;
  }
  if (digits.length === 10 && /^[789]/.test(digits)) {
    return `+234${digits}`;
  }
  if (input.trim().startsWith('+') && digits.length >= 10) {
    return `+${digits}`;
  }
  return digits.length >= 10 ? `+${digits}` : input.trim();
}

export function isValidNigeriaPhone(input: string): boolean {
  const normalized = normalizeNigeriaPhone(input);
  return /^\+234[789]\d{9}$/.test(normalized);
}

/**
 * Auth identity for phone + password without SMS.
 * Supabase stores this as email; mothers only ever type their phone number.
 * Domain must pass Auth’s email validation (custom/app domains are often rejected).
 */
export function phoneAsAuthEmail(phone: string): string {
  const normalized = normalizeNigeriaPhone(phone);
  const digits = normalized.replace(/\D/g, '');
  return `nneka.${digits}@test.com`;
}

export function looksLikeEmail(input: string): boolean {
  return input.includes('@');
}

/** Friendlier copy for Auth / network failures. */
export function mapAuthError(error: unknown): string {
  const message =
    error instanceof Error ? error.message : typeof error === 'string' ? error : 'Could not continue.';
  const lower = message.toLowerCase();

  if (
    lower.includes('526') ||
    lower.includes('invalid ssl') ||
    lower.includes('failed to fetch') ||
    lower.includes('network request failed') ||
    lower.includes('json parse') ||
    lower.includes('<!doctype')
  ) {
    return 'Nneka’s server is temporarily unreachable. Please try again in a few minutes.';
  }
  if (lower.includes('user already registered') || lower.includes('already been registered')) {
    return 'An account with this phone number already exists. Try logging in.';
  }
  if (lower.includes('invalid login credentials')) {
    return 'Phone number or password is incorrect.';
  }
  return message;
}
