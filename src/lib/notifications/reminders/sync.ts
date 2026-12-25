/**
 * Central on-device reminder sync. Loads the user's data, plans every reminder
 * kind, fits them into the device budget and reschedules only kinds that changed.
 * A kind whose data could not be loaded (e.g. offline) is left untouched.
 */

import { format } from 'date-fns';
import { Platform } from 'react-native';

import { listAppointments } from '@/features/appointments/api';
import { listClinicVisits, listImmunizations } from '@/features/babyCare/api';
import { getBirthPrepPlan, parseBirthPrepChecklists } from '@/features/birthPrep/api';
import { listCheckIns } from '@/features/checkins/api';
import { listKickSessions } from '@/features/journey/kicks';
import { getNotificationPreferences } from '@/features/messaging/api';
import { getOmugwoProgress, listPostpartumMoodLogs } from '@/features/omugwo/api';
import { fetchActivePregnancy, fetchLatestDeliveredPregnancy } from '@/features/pregnancy/api';
import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';

import { serverPushActiveForDevice } from '../push';
import {
  countScheduledByKind,
  ensureNotificationPermissions,
  hasNotificationPermission,
  scheduleKind,
} from '../scheduler';
import { applyBudget, DEVICE_NOTIFICATION_LIMIT } from './budget';
import {
  birthPrepIncomplete,
  planAncVisits,
  planAppointments,
  planBabyCare,
  planBabyWeekly,
  planBirthPrep,
  planCheckIn,
  planKickCount,
  planLabourPrep,
  planOmugwo,
  planPostpartumMood,
  planPregnancyDaily,
  planPregnancyTimeline,
  planPregnancyWeekly,
  planWarmMessages,
} from './planners';
import { staggerByDay } from './stagger';
import { KIND_CHANNELS, KIND_PRIORITY, type PlannedNotification, type ReminderKind } from './types';

type Plan = Partial<Record<ReminderKind, PlannedNotification[]>>;
type Prefs = Awaited<ReturnType<typeof getNotificationPreferences>>;

/** Daily cycle log nudge time (see `DAILY_LOG_NUDGE`); reserved when cycle reminders are scheduled. */
const CYCLE_NUDGE_TIME = '19:00';

export type SyncOptions = {
  /** Ask for notification permission if it has not been granted yet. */
  prompt?: boolean;
  /** Reschedule even when nothing appears to have changed. */
  force?: boolean;
};

const signatures = new Map<ReminderKind, string>();
let chain: Promise<void> = Promise.resolve();

async function safe<T>(promise: Promise<T>): Promise<T | undefined> {
  try {
    return await promise;
  } catch {
    return undefined;
  }
}

async function planAll(userId: string, now: Date): Promise<{ plan: Plan; prefs: Prefs | null }> {
  const prefs = await safe(getNotificationPreferences(userId));
  if (prefs === undefined) return { plan: {}, prefs: null };
  const on = (value: boolean | undefined) => value !== false;

  const [active, delivered, appointments, lastCheckIns, lastKicks] = await Promise.all([
    safe(fetchActivePregnancy(userId)),
    safe(fetchLatestDeliveredPregnancy(userId)),
    on(prefs?.appointment_reminders) ? safe(listAppointments(userId)) : Promise.resolve([]),
    safe(listCheckIns(userId, 1)),
    on(prefs?.kick_reminders) ? safe(listKickSessions(userId, 1)) : Promise.resolve([]),
  ]);

  const plan: Plan = {};

  if (appointments !== undefined) {
    plan.appointment = planAppointments({ appointments, now });
  }

  if (active !== undefined) {
    const edd = active?.estimated_due_date ?? null;
    const daily = !!edd && on(prefs?.daily_pregnancy_updates);
    plan['pregnancy-daily'] = edd && daily ? planPregnancyDaily({ estimatedDueDate: edd, now }) : [];
    // The daily update carries the "Welcome to week N" message on week-start days.
    plan['pregnancy-weekly'] =
      edd && !daily && on(prefs?.weekly_updates)
        ? planPregnancyWeekly({ estimatedDueDate: edd, now })
        : [];
    plan['warm-message'] =
      edd && on(prefs?.warm_messages) ? planWarmMessages({ estimatedDueDate: edd, now }) : [];
    plan['pregnancy-timeline'] =
      edd && on(prefs?.pregnancy_timeline_reminders)
        ? planPregnancyTimeline({ estimatedDueDate: edd, now })
        : [];
    plan['labour-prep'] =
      edd && on(prefs?.labour_prep_reminders) ? planLabourPrep({ estimatedDueDate: edd, now }) : [];
    if (!edd || !on(prefs?.kick_reminders)) {
      plan['kick-count'] = [];
    } else if (lastKicks !== undefined) {
      plan['kick-count'] = planKickCount({
        estimatedDueDate: edd,
        lastKickSessionAt: lastKicks[0]?.started_at ?? null,
        now,
      });
    }
    plan.anc = edd && on(prefs?.anc_reminders) ? planAncVisits({ estimatedDueDate: edd, now }) : [];

    if (!active || !edd || !on(prefs?.checkin_reminders)) {
      plan['check-in'] = [];
    } else if (lastCheckIns !== undefined) {
      plan['check-in'] = planCheckIn({ lastCheckInAt: lastCheckIns[0]?.logged_at ?? null, now });
    }

    if (!active || !edd || !on(prefs?.birth_prep_reminders)) {
      plan['birth-prep'] = [];
    } else {
      const birthPlan = await safe(getBirthPrepPlan(active.id));
      if (birthPlan !== undefined) {
        const { bag, docs } = parseBirthPrepChecklists(birthPlan);
        plan['birth-prep'] = planBirthPrep({
          estimatedDueDate: edd,
          incomplete: birthPrepIncomplete({
            hasPlan: !!birthPlan,
            bag,
            docs,
            moneyReady: birthPlan?.money_ready ?? false,
          }),
          now,
        });
      }
    }
  }

  if (delivered !== undefined) {
    const babyId = delivered?.birth_date ? delivered.id : null;
    const birthDate = delivered?.birth_date ?? null;

    if (!babyId || !on(prefs?.baby_care_reminders)) {
      plan['baby-care'] = [];
    } else {
      const [immunizations, visits] = await Promise.all([
        safe(listImmunizations(babyId)),
        safe(listClinicVisits(babyId)),
      ]);
      if (immunizations !== undefined && visits !== undefined) {
        plan['baby-care'] = planBabyCare({ immunizations, visits, now });
      }
    }

    plan['baby-weekly'] =
      birthDate && on(prefs?.baby_weekly_updates)
        ? planBabyWeekly({ birthDate, now })
        : [];

    if (!babyId || !on(prefs?.omugwo_reminders)) {
      plan.omugwo = [];
    } else {
      const progress = await safe(getOmugwoProgress(babyId));
      if (progress !== undefined) {
        plan.omugwo = progress
          ? planOmugwo({ startDate: progress.start_date, completedDays: progress.completed_days, now })
          : [];
      }
    }

    if (!birthDate || !on(prefs?.postpartum_mood_reminders)) {
      plan['postpartum-mood'] = [];
    } else {
      const logs = await safe(listPostpartumMoodLogs(userId, 1));
      if (logs !== undefined) {
        plan['postpartum-mood'] = planPostpartumMood({
          birthDate,
          lastLogAt: logs[0]?.created_at ?? null,
          now,
        });
      }
    }
  }

  return { plan, prefs };
}

function signatureOf(items: PlannedNotification[]): string {
  return JSON.stringify(items.map((n) => [n.key, n.fireAt.getTime(), n.title, n.body]));
}

async function run(userId: string, options: SyncOptions) {
  const now = new Date();
  const { plan, prefs } = await planAll(userId, now);
  const hasAny = Object.values(plan).some((items) => items && items.length > 0);
  if (hasAny) {
    const granted = options.prompt
      ? await ensureNotificationPermissions()
      : await hasNotificationPermission();
    if (!granted) return;
  }

  const cycleCount = await countScheduledByKind('cycle');
  const staggered = staggerByDay(plan, {
    now,
    reservedTimes:
      cycleCount > 0 ? [prefs?.preferred_send_time?.slice(0, 5) ?? '08:00', CYCLE_NUDGE_TIME] : [],
    quietHoursStart: prefs?.quiet_hours_start?.slice(0, 5) ?? null,
    quietHoursEnd: prefs?.quiet_hours_end?.slice(0, 5) ?? null,
  });
  const serverPushActive = await serverPushActiveForDevice();
  const kinds = Object.keys(staggered) as ReminderKind[];

  if (serverPushActive && kinds.length > 0) {
    const items = kinds.flatMap((kind) =>
      (staggered[kind] ?? []).map((n) => ({
        key: n.key,
        kind: n.kind,
        channel_id: KIND_CHANNELS[n.kind].id,
        content_key: n.kind.replace(/-/g, '_'),
        category: n.kind,
        priority: KIND_PRIORITY[n.kind],
        local_date: format(n.fireAt, 'yyyy-MM-dd'),
        send_at: n.fireAt.toISOString(),
        title: n.title,
        body: n.body,
        href: n.href,
      }))
    );
    const { error } = await supabase.rpc('sync_scheduled_notifications', {
      p_kinds: kinds,
      p_items: items,
    });
    if (!error) {
      // Server push is handling these reminders — cancel local duplicates.
      for (const kind of kinds) {
        if (!options.force && signatures.get(kind) === 'server') continue;
        await scheduleKind(kind, []);
        signatures.set(kind, 'server');
      }
      return;
    }
  }

  const budgeted = applyBudget(staggered, DEVICE_NOTIFICATION_LIMIT - cycleCount);

  for (const kind of Object.keys(budgeted) as ReminderKind[]) {
    const items = budgeted[kind] ?? [];
    const signature = signatureOf(items);
    if (!options.force && signatures.get(kind) === signature) continue;
    await scheduleKind(kind, items);
    signatures.set(kind, signature);
  }
}

/** Plan and schedule every on-device reminder kind. Calls are serialised. */
export function syncAllReminders(userId: string, options: SyncOptions = {}): Promise<void> {
  if (Platform.OS === 'web' || !isSupabaseConfigured) return Promise.resolve();
  chain = chain.then(() => run(userId, options)).catch(() => undefined);
  return chain;
}

/** Forget cached signatures so the next sync reschedules everything (e.g. after sign out). */
export function resetReminderSignatures() {
  signatures.clear();
}
