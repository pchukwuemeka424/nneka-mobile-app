import { format, setHours, setMinutes, startOfDay } from 'date-fns';

import { adjustForQuietHours } from '@/lib/cycle/reminders';

import { KIND_PRIORITY, type PlannedNotification, type ReminderKind } from './types';

type Plan = Partial<Record<ReminderKind, PlannedNotification[]>>;

export type StaggerOptions = {
  now: Date;
  /** Local "HH:mm" times owned by another scheduler (e.g. cycle reminders) on every day. */
  reservedTimes?: string[];
  quietHoursStart?: string | null;
  quietHoursEnd?: string | null;
  /** Minimum minutes between two notifications on the same day. */
  gapMinutes?: number;
  /** Non-urgent notifications allowed per day. */
  maxPerDay?: number;
  earliest?: string;
  latest?: string;
};

const toMinutes = (t: string) => {
  const [h = '0', m = '0'] = t.split(':');
  return Number(h) * 60 + Number(m);
};
const minutesOf = (d: Date) => d.getHours() * 60 + d.getMinutes();
const hhmm = (d: Date) => format(d, 'HH:mm');
const withMinutes = (day: Date, minutes: number) =>
  setMinutes(setHours(startOfDay(day), Math.floor(minutes / 60)), minutes % 60);

/**
 * Spread reminders across each day so they never arrive in a burst: non-urgent
 * notifications are moved out of quiet hours, kept at least `gapMinutes` apart
 * (forward first, then earlier), and capped per day by kind priority. Urgent
 * notifications keep their time and are never dropped.
 */
export function staggerByDay(plan: Plan, options: StaggerOptions): Plan {
  const gap = options.gapMinutes ?? 45;
  const maxPerDay = options.maxPerDay ?? 4;
  const earliest = toMinutes(options.earliest ?? '07:00');
  const latest = toMinutes(options.latest ?? '20:30');
  const reserved = (options.reservedTimes ?? []).map(toMinutes);
  const nowMs = options.now.getTime();

  const all = (Object.values(plan).flat() as PlannedNotification[]).map((n) => {
    if (n.urgent) return n;
    const adjusted = adjustForQuietHours(
      hhmm(n.fireAt),
      options.quietHoursStart ?? null,
      options.quietHoursEnd ?? null
    );
    return adjusted === hhmm(n.fireAt) ? n : { ...n, fireAt: withMinutes(n.fireAt, toMinutes(adjusted)) };
  });

  const byDay = new Map<string, PlannedNotification[]>();
  for (const n of all) {
    const key = format(n.fireAt, 'yyyy-MM-dd');
    byDay.set(key, [...(byDay.get(key) ?? []), n]);
  }

  const kept: PlannedNotification[] = [];
  for (const items of byDay.values()) {
    const occupied = [...reserved];
    const urgent = items.filter((n) => n.urgent);
    urgent.forEach((n) => occupied.push(minutesOf(n.fireAt)));
    kept.push(...urgent);

    const rest = items
      .filter((n) => !n.urgent)
      .sort(
        (a, b) =>
          KIND_PRIORITY[a.kind] - KIND_PRIORITY[b.kind] || a.fireAt.getTime() - b.fireAt.getTime()
      );
    let count = 0;
    for (const n of rest) {
      if (count >= maxPerDay) break;
      const slot = findSlot(minutesOf(n.fireAt), occupied, gap, earliest, latest);
      if (slot === null) continue;
      const fireAt = withMinutes(n.fireAt, slot);
      if (fireAt.getTime() <= nowMs) continue;
      occupied.push(slot);
      kept.push(slot === minutesOf(n.fireAt) ? n : { ...n, fireAt });
      count += 1;
    }
  }

  const keptByKey = new Map(kept.map((n) => [n.key, n]));
  const out: Plan = {};
  for (const kind of Object.keys(plan) as ReminderKind[]) {
    out[kind] = (plan[kind] ?? [])
      .map((n) => keptByKey.get(n.key))
      .filter((n): n is PlannedNotification => !!n)
      .sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime());
  }
  return out;
}

function findSlot(
  wanted: number,
  occupied: number[],
  gap: number,
  earliest: number,
  latest: number
): number | null {
  const clash = (t: number) => occupied.find((o) => Math.abs(o - t) < gap);

  let t = wanted;
  for (let c = clash(t); c !== undefined; c = clash(t)) t = c + gap;
  if (t <= Math.max(latest, wanted)) return t;

  t = wanted;
  for (let c = clash(t); c !== undefined; c = clash(t)) t = c - gap;
  return t >= Math.min(earliest, wanted) ? t : null;
}
