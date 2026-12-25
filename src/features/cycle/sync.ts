import { addDaysKey, todayInTimeZone } from '@/lib/cycle/dates';
import { predictionChanged, type CyclePrediction } from '@/lib/cycle/engine';
import { assessPregnancyAwareness } from '@/lib/cycle/pregnancyAwareness';
import { BODY_THIS_WEEK, dailyTipFor } from '@/content/cycle/bodyThisWeek';
import { DAILY_TIP_CATEGORY } from '@/content/cycle/notificationTemplates';
import { phaseForDate } from '@/lib/cycle/engine';
import {
  REMINDER_CATEGORY_LABELS,
  planCycleReminders,
  type ReminderCategory,
  type ReminderPrefs,
} from '@/lib/cycle/reminders';
import { serverPushActiveForDevice } from '@/lib/notifications/push';
import { cancelCycleReminders, scheduleCycleReminders } from '@/lib/notifications/scheduler';
import { getNotificationPreferences } from '@/features/messaging/api';
import type { MenstrualProfile, NotificationPreferences } from '@/types/database';

import {
  getCurrentPrediction,
  getMenstrualProfile,
  listDayLogs,
  listPeriodLogs,
  listSexualActivity,
  listSymptomHistory,
  recordPrediction,
  upsertMenstrualProfile,
} from './api';
import { buildSnapshot, type BaselineHistoryEntry, type CycleSnapshot } from './snapshot';

let lastReminderSignature: string | null = null;

/** Forget the last scheduled set so the next sync reschedules (e.g. after sign out cleared the device). */
export function resetCycleReminderSignature() {
  lastReminderSignature = null;
}

export function reminderPrefsFrom(
  prefs: NotificationPreferences | null,
  timezone: string
): ReminderPrefs {
  return {
    enabled: prefs?.cycle_reminders ?? true,
    mode: prefs?.cycle_mode ?? 'daily_summary',
    categories: prefs?.cycle_categories ?? (Object.keys(REMINDER_CATEGORY_LABELS) as ReminderCategory[]),
    quietHoursStart: prefs?.quiet_hours_start ?? null,
    quietHoursEnd: prefs?.quiet_hours_end ?? null,
    pausedUntil: prefs?.paused_until ?? null,
    sendTime: prefs?.preferred_send_time?.slice(0, 5) ?? '08:00',
    showSensitivePreviews: prefs?.show_sensitive_previews ?? false,
    timezone: prefs?.timezone ?? timezone,
  };
}

async function persistBaselineShift(
  userId: string,
  profile: MenstrualProfile | null,
  prediction: CyclePrediction
) {
  const shift = prediction.baselineShift;
  if (!shift) return;
  const history = Array.isArray(profile?.baseline_history)
    ? (profile!.baseline_history as unknown as BaselineHistoryEntry[])
    : [];
  const entry: BaselineHistoryEntry = {
    from: shift.from,
    to: shift.to,
    reason: shift.reason,
    basedOnCycleStart: shift.basedOnCycleStart,
    at: new Date().toISOString(),
  };
  await upsertMenstrualProfile(userId, {
    baseline_cycle_length: shift.to,
    baseline_source: 'history',
    baseline_history: [...history, entry] as unknown as MenstrualProfile['baseline_history'],
  });
}

export async function syncReminders(snapshot: CycleSnapshot, force = false) {
  const serverPush = await serverPushActiveForDevice();
  if (serverPush) {
    if (lastReminderSignature !== 'server') {
      await cancelCycleReminders();
      lastReminderSignature = 'server';
    }
    return;
  }
  const prefs = reminderPrefsFrom(snapshot.prefs, snapshot.timezone);
  const reminders = planCycleReminders({
    prediction: snapshot.prediction,
    today: snapshot.today,
    prefs,
    periodInProgressSince: snapshot.periodInProgress ? snapshot.latestPeriod?.start_date : null,
    recurringPmsLabels: snapshot.pms.recurring.map((r) => r.label),
    loggedDates: new Set(snapshot.recentDayLogs.map((l) => l.log_date)),
    latestPeriodEnd:
      snapshot.latestPeriod?.start_date === snapshot.prediction?.basedOnCycleStart
        ? snapshot.latestPeriod?.end_date ?? null
        : null,
    dailyTip: (date) => {
      const p = snapshot.prediction;
      if (!p) return null;
      const info = phaseForDate(p, date, snapshot.latestPeriod?.end_date ?? null);
      if (!info?.phase || info.isLate) return null;
      return { category: DAILY_TIP_CATEGORY[info.phase], body: dailyTipFor(BODY_THIS_WEEK[info.phase], info.cycleDay) };
    },
  });
  const signature = JSON.stringify(reminders.map((r) => [r.key, r.fireAt.getTime(), r.title]));
  if (!force && signature === lastReminderSignature) return;
  lastReminderSignature = signature;
  await scheduleCycleReminders(reminders);
}

/**
 * Load all cycle state, persist a new prediction snapshot when it changed,
 * apply any gradual baseline shift, and refresh reminders.
 */
export async function loadCycleState(userId: string): Promise<CycleSnapshot> {
  let [profile, periods, prefs, stored] = await Promise.all([
    getMenstrualProfile(userId),
    listPeriodLogs(userId),
    getNotificationPreferences(userId),
    getCurrentPrediction(userId),
  ]);
  const today = todayInTimeZone(profile?.timezone ?? prefs?.timezone ?? null);

  const [symptomHistory, recentDayLogs, intimacy] = await Promise.all([
    listSymptomHistory(userId, addDaysKey(today, -200)),
    listDayLogs(userId, addDaysKey(today, -90), today),
    profile?.sexual_log_enabled ? listSexualActivity(60).catch(() => []) : Promise.resolve([]),
  ]);

  let snapshot = buildSnapshot({ profile, periods, symptomHistory, recentDayLogs, prefs });

  if (snapshot.prediction) {
    const awareness = assessPregnancyAwareness({
      entries: intimacy,
      lastPeriodStart: snapshot.latestPeriod?.start_date ?? null,
      prediction: snapshot.prediction,
      today,
    });
    const possiblePregnancy =
      awareness.unprotectedSinceLastPeriod || profile?.pregnancy_intention === 'trying';
    if (possiblePregnancy) {
      snapshot = buildSnapshot({ profile, periods, symptomHistory, recentDayLogs, prefs, possiblePregnancy });
    }

    try {
      if (snapshot.prediction!.baselineShift) {
        await persistBaselineShift(userId, profile, snapshot.prediction!);
        profile = await getMenstrualProfile(userId);
        snapshot = { ...snapshot, profile };
      }
      if (predictionChanged(stored, snapshot.prediction!)) {
        stored = await recordPrediction(snapshot.prediction!);
      }
    } catch (e) {
      console.warn('Cycle prediction sync failed', e instanceof Error ? e.message : 'unknown');
    }
  }

  try {
    await syncReminders(snapshot);
  } catch {
    // Reminder scheduling must never block the screen.
  }
  return snapshot;
}
