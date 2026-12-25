import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { PlannedReminder } from '@/lib/cycle/reminders';
import { recordScheduledReminders } from '@/features/notifications/inboxStore';
import { useAuthStore } from '@/stores/authStore';

import { KIND_CHANNELS, type PlannedNotification, type ReminderKind } from './reminders/types';
import { NOTIFICATION_SOUND } from './sound';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** Cycle reminders share the device's 64-notification limit with every other kind. */
export const CYCLE_DEVICE_CAP = 24;

export async function ensureNotificationPermissions(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

export async function hasNotificationPermission(): Promise<boolean> {
  return (await Notifications.getPermissionsAsync()).granted;
}

export async function cancelNotificationsByKind(kind: string) {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((item) => {
        const data = item.content.data;
        if (data?.kind === kind) return true;
        // Appointment reminders were scheduled without a kind before reminders were centralised.
        return kind === 'appointment' && data?.kind == null && data?.href === '/care';
      })
      .map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier))
  );
}

export async function countScheduledByKind(kind: string): Promise<number> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  return scheduled.filter((item) => item.content.data?.kind === kind).length;
}

/** Cancels every reminder Nneka scheduled on this device (used on sign out). */
export async function cancelAllNnekaReminders() {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

/** Replace all pending notifications of one kind. Callers check permission first. */
export async function scheduleKind(kind: ReminderKind, items: PlannedNotification[]) {
  await cancelNotificationsByKind(kind);
  if (items.length === 0) return;

  const channel = KIND_CHANNELS[kind];
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(channel.id, {
      name: channel.name,
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: NOTIFICATION_SOUND,
    });
  }

  for (const item of items) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: item.title,
        body: item.body,
        sound: NOTIFICATION_SOUND,
        data: { href: item.href, kind, key: item.key },
        ...(Platform.OS === 'android' ? { channelId: channel.id } : {}),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: item.fireAt,
      },
    });
  }
  await recordScheduledReminders(
    useAuthStore.getState().user?.id,
    kind,
    items.map((item) => ({
      id: item.key,
      title: item.title,
      body: item.body,
      href: item.href,
      kind,
      fireAt: item.fireAt.toISOString(),
    }))
  );
}

/**
 * On-device cycle reminders from the reminder planner. Always cancels the
 * previous set first, so date corrections never leave obsolete reminders.
 */
export async function scheduleCycleReminders(reminders: PlannedReminder[]) {
  await cancelNotificationsByKind('cycle');
  if (reminders.length === 0) return;

  const granted = await ensureNotificationPermissions();
  if (!granted) return;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('cycle', {
      name: 'Cycle reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: NOTIFICATION_SOUND,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
    });
  }

  const soonest = [...reminders]
    .sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime())
    .slice(0, CYCLE_DEVICE_CAP);
  for (const reminder of soonest) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: reminder.title,
        body: reminder.body,
        sound: NOTIFICATION_SOUND,
        data: { href: reminder.href, kind: 'cycle', category: reminder.category, key: reminder.key },
        ...(Platform.OS === 'android' ? { channelId: 'cycle' } : {}),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: reminder.fireAt,
      },
    });
  }

  await recordScheduledReminders(
    useAuthStore.getState().user?.id,
    'cycle',
    soonest.map((reminder) => ({
      id: reminder.key,
      title: reminder.title,
      body: reminder.body,
      href: reminder.href,
      kind: 'cycle',
      fireAt: reminder.fireAt.toISOString(),
    }))
  );
}

export async function cancelCycleReminders() {
  await cancelNotificationsByKind('cycle');
}
