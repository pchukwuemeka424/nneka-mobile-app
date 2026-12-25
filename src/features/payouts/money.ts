import type { RefundStatus } from '@/types/database';

/** Must match private.provider_commission_bps() in the database. */
export const COMMISSION_BPS = 1000;
/** Must match private.refund_auto_notice() in the database. */
export const AUTO_REFUND_NOTICE_MS = 24 * 60 * 60 * 1000;
/** Must match the minimum in public.fw_begin_withdrawal(). */
export const MIN_WITHDRAWAL_KOBO = 100_000;

export function splitEarning(grossKobo: number) {
  const commissionKobo = Math.round((grossKobo * COMMISSION_BPS) / 10_000);
  return { grossKobo, commissionKobo, netKobo: grossKobo - commissionKobo };
}

export type CancelRefundOutcome = 'none' | 'auto' | 'review';

/** What happens to the money if this booking is cancelled now. */
export function refundOutcomeForCancel(
  booking: { payment_status: string; price_kobo: number | null; scheduled_at: string },
  cancelledBy: 'patient' | 'provider',
  now: Date = new Date()
): CancelRefundOutcome {
  if (booking.payment_status !== 'paid' || !booking.price_kobo) return 'none';
  if (cancelledBy === 'provider') return 'auto';
  const notice = new Date(booking.scheduled_at).getTime() - now.getTime();
  return notice >= AUTO_REFUND_NOTICE_MS ? 'auto' : 'review';
}

export const REFUND_STATUS_LABELS: Record<RefundStatus, string> = {
  requested: 'Refund requested',
  approved: 'Refund approved',
  rejected: 'Refund declined',
  processing: 'Refund processing',
  refunded: 'Refunded',
  failed: 'Refund failed',
};

export function nairaToKobo(naira: number): number {
  return Math.round(naira * 100);
}
