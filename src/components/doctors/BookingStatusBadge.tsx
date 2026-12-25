import { Badge } from '@/components/ui';
import type { ToneName } from '@/constants/theme';
import type { AppointmentStatus } from '@/types/database';

const STATUS: Record<AppointmentStatus, { label: string; tone: ToneName }> = {
  requested: { label: 'Waiting for doctor', tone: 'amber' },
  awaiting_payment: { label: 'Accepted · awaiting payment', tone: 'plum' },
  scheduled: { label: 'Confirmed', tone: 'green' },
  completed: { label: 'Completed', tone: 'neutral' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  rejected: { label: 'Declined', tone: 'danger' },
  missed: { label: 'Missed', tone: 'amber' },
};

export function bookingStatusLabel(status: AppointmentStatus): string {
  return STATUS[status].label;
}

export function BookingStatusBadge({ status }: { status: AppointmentStatus }) {
  const meta = STATUS[status];
  return <Badge label={meta.label} tone={meta.tone} />;
}
