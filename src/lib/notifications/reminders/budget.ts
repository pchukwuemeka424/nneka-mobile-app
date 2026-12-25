import { KIND_PRIORITY, type PlannedNotification, type ReminderKind } from './types';

/** iOS keeps at most 64 pending local notifications; stay under it with headroom. */
export const DEVICE_NOTIFICATION_LIMIT = 60;

/**
 * Keep the most important, soonest notifications within `limit`, grouped back by kind.
 * Kinds that are present in the input always appear in the output (possibly empty),
 * so the caller still clears notifications for a kind that lost its whole budget.
 */
export function applyBudget(
  planned: Partial<Record<ReminderKind, PlannedNotification[]>>,
  limit: number
): Partial<Record<ReminderKind, PlannedNotification[]>> {
  const all = (Object.values(planned).flat() as PlannedNotification[]).sort(
    (a, b) =>
      KIND_PRIORITY[a.kind] - KIND_PRIORITY[b.kind] || a.fireAt.getTime() - b.fireAt.getTime()
  );
  const kept = new Set(all.slice(0, Math.max(0, limit)).map((n) => n.key));

  const out: Partial<Record<ReminderKind, PlannedNotification[]>> = {};
  for (const kind of Object.keys(planned) as ReminderKind[]) {
    out[kind] = (planned[kind] ?? []).filter((n) => kept.has(n.key));
  }
  return out;
}
