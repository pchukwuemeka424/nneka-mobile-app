import AsyncStorage from '@react-native-async-storage/async-storage';
import type * as Notifications from 'expo-notifications';
import { create } from 'zustand';

import { upsertNotification } from './api';

export type StoredNotification = {
  id: string;
  title: string;
  body: string;
  href?: string;
  kind?: string;
  receivedAt: string;
  read: boolean;
};

export type ScheduledReminderRecord = {
  id: string;
  title: string;
  body: string;
  href?: string;
  kind: string;
  fireAt: string;
};

type InboxState = {
  loadedFor: string | null;
  items: StoredNotification[];
  hydrate: (userId: string) => Promise<void>;
  recordNotification: (
    userId: string,
    item: Omit<StoredNotification, 'read'> & { read?: boolean }
  ) => void;
  recordNotifications: (
    userId: string,
    items: (Omit<StoredNotification, 'read'> & { read?: boolean })[]
  ) => void;
  promoteDueReminders: (userId: string) => Promise<void>;
  markRead: (userId: string, id: string) => void;
  markAllRead: (userId: string) => void;
  removeNotification: (userId: string, id: string) => void;
  clearAll: (userId: string) => void;
};

const MAX_INBOX_ITEMS = 100;
const inboxKey = (userId: string) => `nneka:notifications:inbox:v1:${userId}`;
const scheduledKey = (userId: string) => `nneka:notifications:scheduled:v1:${userId}`;

function persistInbox(userId: string, items: StoredNotification[]) {
  void AsyncStorage.setItem(inboxKey(userId), JSON.stringify(items)).catch(() => undefined);
}

function mergeInboxItems(
  existing: StoredNotification[],
  incoming: (Omit<StoredNotification, 'read'> & { read?: boolean })[]
): StoredNotification[] {
  if (incoming.length === 0) return existing;
  const map = new Map<string, StoredNotification>();
  for (const item of existing) map.set(item.id, item);

  for (const raw of incoming) {
    if (!raw.title && !raw.body) continue;
    const prev = map.get(raw.id);
    if (prev) {
      map.set(raw.id, {
        ...prev,
        title: raw.title || prev.title,
        body: raw.body || prev.body,
        href: raw.href ?? prev.href,
        kind: raw.kind ?? prev.kind,
        read: prev.read || !!raw.read,
      });
    } else {
      map.set(raw.id, {
        id: raw.id,
        title: raw.title,
        body: raw.body,
        href: raw.href,
        kind: raw.kind,
        receivedAt: raw.receivedAt,
        read: !!raw.read,
      });
    }
  }

  return [...map.values()]
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
    .slice(0, MAX_INBOX_ITEMS);
}

/** Normalizes an expo-notifications payload into a StoredNotification. */
export function toStoredNotification(
  notification: Notifications.Notification,
  options?: { read?: boolean }
): (Omit<StoredNotification, 'read'> & { read?: boolean }) | null {
  const content = notification.request.content;
  const title = typeof content.title === 'string' ? content.title.trim() : '';
  const body = typeof content.body === 'string' ? content.body.trim() : '';
  if (!title && !body) return null;

  const data = (content.data ?? {}) as Record<string, unknown>;
  const href = typeof data.href === 'string' && data.href.startsWith('/') ? data.href : undefined;
  const kind = typeof data.kind === 'string' ? data.kind : undefined;
  const key = typeof data.key === 'string' && data.key ? data.key : null;
  const appointmentId =
    typeof data.appointmentId === 'string' && data.appointmentId ? data.appointmentId : null;
  const scheduledId =
    typeof data.scheduled_notification_id === 'string' && data.scheduled_notification_id
      ? data.scheduled_notification_id
      : null;

  // Server pushes already have an inbox row keyed `${kind}:${scheduled_notification_id}`.
  const id =
    scheduledId && kind
      ? `${kind}:${scheduledId}`
      : key
        ? `push:${key}`
        : appointmentId && kind
          ? `push:${kind}:${appointmentId}`
          : `push:${notification.request.identifier}`;

  const dateMs =
    typeof notification.date === 'number'
      ? notification.date > 1e12
        ? notification.date
        : notification.date * 1000
      : Date.now();

  return {
    id,
    title: title || 'Nneka notification',
    body,
    href,
    kind,
    receivedAt: new Date(dateMs).toISOString(),
    read: options?.read ?? false,
  };
}

/** Replaces the scheduled-reminder manifest entries for one kind so due reminders can be promoted later. */
export async function recordScheduledReminders(
  userId: string | null | undefined,
  kind: string,
  items: ScheduledReminderRecord[]
) {
  if (!userId) return;
  try {
    const raw = await AsyncStorage.getItem(scheduledKey(userId));
    const current: ScheduledReminderRecord[] = raw ? JSON.parse(raw) : [];
    const others = current.filter((item) => item.kind !== kind);
    const next = [...others, ...items];
    await AsyncStorage.setItem(scheduledKey(userId), JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

export const useNotificationInboxStore = create<InboxState>((set, get) => ({
  loadedFor: null,
  items: [],

  hydrate: async (userId) => {
    if (get().loadedFor === userId) return;
    try {
      const raw = await AsyncStorage.getItem(inboxKey(userId));
      const parsed: StoredNotification[] = raw ? JSON.parse(raw) : [];
      set({ loadedFor: userId, items: Array.isArray(parsed) ? parsed : [] });
    } catch {
      set({ loadedFor: userId, items: [] });
    }
  },

  recordNotification: (userId, item) => {
    get().recordNotifications(userId, [item]);
  },

  recordNotifications: (userId, incoming) => {
    if (!userId || incoming.length === 0) return;
    for (const item of incoming) {
      if (!item.title && !item.body) continue;
      void upsertNotification(userId, {
        title: item.title,
        body: item.body,
        href: item.href,
        kind: item.kind,
        dedupeKey: item.id,
        read: item.read,
        createdAt: item.receivedAt,
      }).catch(() => undefined);
    }
    if (get().loadedFor === userId) {
      const next = mergeInboxItems(get().items, incoming);
      set({ items: next });
      persistInbox(userId, next);
      return;
    }
    void (async () => {
      await get().hydrate(userId);
      const next = mergeInboxItems(get().items, incoming);
      set({ items: next });
      persistInbox(userId, next);
    })();
  },

  promoteDueReminders: async (userId) => {
    if (!userId) return;
    await get().hydrate(userId);
    try {
      const raw = await AsyncStorage.getItem(scheduledKey(userId));
      if (!raw) return;
      const scheduled: ScheduledReminderRecord[] = JSON.parse(raw);
      if (!Array.isArray(scheduled) || scheduled.length === 0) return;

      const now = Date.now();
      const due: ScheduledReminderRecord[] = [];
      const future: ScheduledReminderRecord[] = [];

      for (const item of scheduled) {
        const fireMs = new Date(item.fireAt).getTime();
        if (!Number.isNaN(fireMs) && fireMs <= now) {
          due.push(item);
        } else {
          future.push(item);
        }
      }

      if (due.length === 0) return;

      await AsyncStorage.setItem(scheduledKey(userId), JSON.stringify(future));
      get().recordNotifications(
        userId,
        due.map((d) => ({
          id: `rem:${d.id}`,
          title: d.title,
          body: d.body,
          href: d.href,
          kind: d.kind,
          receivedAt: d.fireAt,
          read: false,
        }))
      );
    } catch {
      // Ignore storage errors
    }
  },

  markRead: (userId, id) => {
    const current = get().items;
    let changed = false;
    const next = current.map((item) => {
      if (item.id === id && !item.read) {
        changed = true;
        return { ...item, read: true };
      }
      return item;
    });
    if (!changed) return;
    set({ items: next });
    persistInbox(userId, next);
  },

  markAllRead: (userId) => {
    const current = get().items;
    if (!current.some((i) => !i.read)) return;
    const next = current.map((item) => (item.read ? item : { ...item, read: true }));
    set({ items: next });
    persistInbox(userId, next);
  },

  removeNotification: (userId, id) => {
    const next = get().items.filter((item) => item.id !== id);
    if (next.length === get().items.length) return;
    set({ items: next });
    persistInbox(userId, next);
  },

  clearAll: (userId) => {
    if (get().items.length === 0) return;
    set({ items: [] });
    persistInbox(userId, []);
  },
}));
