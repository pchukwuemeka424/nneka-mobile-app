export type ReminderKind =
  | 'appointment'
  | 'baby-care'
  | 'baby-weekly'
  | 'pregnancy-weekly'
  | 'pregnancy-daily'
  | 'pregnancy-timeline'
  | 'warm-message'
  | 'kick-count'
  | 'labour-prep'
  | 'anc'
  | 'birth-prep'
  | 'check-in'
  | 'omugwo'
  | 'postpartum-mood';

/**
 * One notification to deliver. Field names mirror `scheduled_notifications`
 * (dedupe key, send time, title, body, href, category) so a planner can later
 * feed the server push pipeline instead of the device scheduler.
 */
export type PlannedNotification = {
  key: string;
  kind: ReminderKind;
  fireAt: Date;
  title: string;
  body: string;
  href: string;
  /** Time-critical: never moved or dropped by the daily stagger pass. */
  urgent?: boolean;
};

export const REMINDER_KINDS: readonly ReminderKind[] = [
  'appointment',
  'baby-care',
  'anc',
  'labour-prep',
  'kick-count',
  'birth-prep',
  'omugwo',
  'postpartum-mood',
  'check-in',
  'pregnancy-daily',
  'pregnancy-weekly',
  'pregnancy-timeline',
  'baby-weekly',
  'warm-message',
];

/** Lower number wins when the device notification budget is tight. */
export const KIND_PRIORITY: Record<ReminderKind, number> = {
  appointment: 0,
  'baby-care': 0,
  anc: 1,
  'labour-prep': 1,
  'kick-count': 1,
  'birth-prep': 2,
  omugwo: 2,
  'postpartum-mood': 2,
  'baby-weekly': 2,
  'pregnancy-timeline': 2,
  'check-in': 3,
  'pregnancy-daily': 3,
  'pregnancy-weekly': 3,
  'warm-message': 4,
};

export const KIND_CHANNELS: Record<ReminderKind, { id: string; name: string }> = {
  appointment: { id: 'appointments', name: 'Antenatal appointments' },
  'baby-care': { id: 'baby-care', name: 'Baby care reminders' },
  'baby-weekly': { id: 'baby-weekly', name: 'Baby week-by-week updates' },
  'pregnancy-weekly': { id: 'pregnancy', name: 'Pregnancy updates' },
  'pregnancy-daily': { id: 'pregnancy-daily', name: 'Daily pregnancy guide' },
  'pregnancy-timeline': { id: 'pregnancy-timeline', name: 'Pregnancy timeline milestones' },
  'warm-message': { id: 'warm-message', name: 'Warm encouragement' },
  'kick-count': { id: 'kick-count', name: 'Kick count reminders' },
  'labour-prep': { id: 'labour-prep', name: 'Labour and contraction tips' },
  anc: { id: 'anc', name: 'Antenatal visit prep' },
  'birth-prep': { id: 'birth-prep', name: 'Birth preparation' },
  'check-in': { id: 'check-in', name: 'Daily check-in' },
  omugwo: { id: 'omugwo', name: 'Omugwo daily plan' },
  'postpartum-mood': { id: 'postpartum-mood', name: 'Postpartum wellbeing' },
};
