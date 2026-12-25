import { useCallback, useEffect, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format, isToday, parseISO } from 'date-fns';
import type { Href } from 'expo-router';
import { create } from 'zustand';

import type { IconSpec } from '@/components/ui';
import { listAppointments } from '@/features/appointments/api';
import { useMyConversations } from '@/features/chat/useChatMessages';
import {
  setupIssues,
  useBookingBuckets,
  useProviderDashboard,
} from '@/features/doctors/useProviderDashboard';
import { useProviderEarnings } from '@/features/payouts/useProviderEarnings';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { useRealtimeTable } from '@/lib/supabase/realtime';
import { useAuthStore } from '@/stores/authStore';

import {
  clearAllNotifications,
  deleteNotification,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationRow,
} from './api';
import { type StoredNotification, useNotificationInboxStore } from './inboxStore';

export type NotificationTone = 'danger' | 'amber' | 'rose' | 'teal' | 'info';

export type AppNotification = {
  id: string;
  title: string;
  body: string;
  timestamp: string;
  href: Href;
  tone: NotificationTone;
  icon: IconSpec;
  unread: boolean;
  actionLabel?: string;
};

type ReadState = {
  loadedFor: string | null;
  readIds: Record<string, true>;
  dismissedIds: Record<string, true>;
  hydrate: (userId: string) => Promise<void>;
  markRead: (userId: string, id: string) => void;
  markAllRead: (userId: string, ids: string[]) => void;
  dismiss: (userId: string, id: string) => void;
  dismissAll: (userId: string, ids: string[]) => void;
};

const storageKey = (userId: string) => `nneka:notifications:read:v1:${userId}`;
const dismissedStorageKey = (userId: string) => `nneka:notifications:dismissed:v1:${userId}`;

const useNotificationReadStore = create<ReadState>((set, get) => ({
  loadedFor: null,
  readIds: {},
  dismissedIds: {},
  hydrate: async (userId) => {
    if (get().loadedFor === userId) return;
    try {
      const [rawRead, rawDismissed] = await Promise.all([
        AsyncStorage.getItem(storageKey(userId)),
        AsyncStorage.getItem(dismissedStorageKey(userId)),
      ]);
      const parsedRead: string[] = rawRead ? JSON.parse(rawRead) : [];
      const parsedDismissed: string[] = rawDismissed ? JSON.parse(rawDismissed) : [];
      const readMap: Record<string, true> = {};
      for (const id of parsedRead) readMap[id] = true;
      const dismissedMap: Record<string, true> = {};
      for (const id of parsedDismissed) dismissedMap[id] = true;
      set({ loadedFor: userId, readIds: readMap, dismissedIds: dismissedMap });
    } catch {
      set({ loadedFor: userId, readIds: {}, dismissedIds: {} });
    }
  },
  markRead: (userId, id) => {
    const next = { ...get().readIds, [id]: true as const };
    set({ readIds: next });
    void AsyncStorage.setItem(storageKey(userId), JSON.stringify(Object.keys(next))).catch(
      () => undefined
    );
  },
  markAllRead: (userId, ids) => {
    if (ids.length === 0) return;
    const next = { ...get().readIds };
    for (const id of ids) next[id] = true;
    set({ readIds: next });
    void AsyncStorage.setItem(storageKey(userId), JSON.stringify(Object.keys(next))).catch(
      () => undefined
    );
  },
  dismiss: (userId, id) => {
    const next = { ...get().dismissedIds, [id]: true as const };
    set({ dismissedIds: next });
    void AsyncStorage.setItem(dismissedStorageKey(userId), JSON.stringify(Object.keys(next))).catch(
      () => undefined
    );
  },
  dismissAll: (userId, ids) => {
    if (ids.length === 0) return;
    const next = { ...get().dismissedIds };
    for (const id of ids) next[id] = true;
    set({ dismissedIds: next });
    void AsyncStorage.setItem(dismissedStorageKey(userId), JSON.stringify(Object.keys(next))).catch(
      () => undefined
    );
  },
}));

function fmtWhen(iso: string) {
  const d = parseISO(iso);
  if (Number.isNaN(d.getTime())) return '';
  return format(d, "EEE d MMM 'at' h:mm a");
}

function inboxMeta(kind: string | undefined): { tone: NotificationTone; icon: IconSpec } {
  switch (kind) {
    case 'booking':
    case 'booking-paid':
    case 'booking-decision':
    case 'appointment':
    case 'doctor-appointment':
    case 'anc':
      return { tone: 'amber', icon: { ios: 'calendar', android: 'calendar_today' } };
    case 'cycle':
      return { tone: 'rose', icon: { ios: 'drop.fill', android: 'water_drop' } };
    case 'baby-care':
    case 'omugwo':
    case 'postpartum-mood':
      return { tone: 'teal', icon: { ios: 'heart.fill', android: 'favorite' } };
    case 'pregnancy-weekly':
    case 'pregnancy-daily':
    case 'kick-count':
    case 'labour-prep':
    case 'birth-prep':
    case 'check-in':
      return { tone: 'info', icon: { ios: 'bell.fill', android: 'notifications' } };
    default:
      return { tone: 'rose', icon: { ios: 'bell.fill', android: 'notifications' } };
  }
}

function mapStoredToAppNotification(
  item: StoredNotification,
  fallbackHref: Href
): AppNotification {
  const meta = inboxMeta(item.kind);
  return {
    id: item.id,
    title: item.title,
    body: item.body,
    timestamp: item.receivedAt,
    href: (item.href && item.href.startsWith('/') ? item.href : fallbackHref) as Href,
    tone: meta.tone,
    icon: meta.icon,
    unread: !item.read,
    actionLabel: 'Open',
  };
}

function mapDbToAppNotification(
  row: NotificationRow,
  fallbackHref: Href
): AppNotification {
  const meta = inboxMeta(row.kind ?? undefined);
  return {
    id: `db:${row.id}`,
    title: row.title,
    body: row.body,
    timestamp: row.created_at,
    href: (row.href && row.href.startsWith('/') ? row.href : fallbackHref) as Href,
    tone: meta.tone,
    icon: meta.icon,
    unread: !row.read_at,
    actionLabel: 'Open',
  };
}

function useDbNotifications(userId: string | undefined) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['notifications', userId],
    queryFn: () => listNotifications(userId!),
    enabled: !!userId && isSupabaseConfigured,
    refetchInterval: 60_000,
  });

  useRealtimeTable(['notifications'], () => {
    if (userId) void queryClient.invalidateQueries({ queryKey: ['notifications', userId] });
  });

  return query;
}

export function useMotherNotifications() {
  const userId = useAuthStore((s) => s.user?.id);
  const queryClient = useQueryClient();
  const readIds = useNotificationReadStore((s) => s.readIds);
  const dismissedIds = useNotificationReadStore((s) => s.dismissedIds);
  const hydrate = useNotificationReadStore((s) => s.hydrate);
  const markReadStore = useNotificationReadStore((s) => s.markRead);
  const markAllReadStore = useNotificationReadStore((s) => s.markAllRead);
  const dismissStore = useNotificationReadStore((s) => s.dismiss);
  const dismissAllStore = useNotificationReadStore((s) => s.dismissAll);

  const inboxItems = useNotificationInboxStore((s) => s.items);
  const hydrateInbox = useNotificationInboxStore((s) => s.hydrate);
  const promoteDueReminders = useNotificationInboxStore((s) => s.promoteDueReminders);
  const markInboxRead = useNotificationInboxStore((s) => s.markRead);
  const markAllInboxRead = useNotificationInboxStore((s) => s.markAllRead);
  const removeInboxItem = useNotificationInboxStore((s) => s.removeNotification);
  const clearInbox = useNotificationInboxStore((s) => s.clearAll);

  useEffect(() => {
    if (!userId) return;
    void hydrate(userId);
    void hydrateInbox(userId);
    void promoteDueReminders(userId);
  }, [userId, hydrate, hydrateInbox, promoteDueReminders]);

  const appointmentsQuery = useQuery({
    queryKey: ['mother', 'notifications-appointments', userId],
    queryFn: () => listAppointments(userId!),
    enabled: !!userId && isSupabaseConfigured,
    refetchInterval: 60_000,
  });

  const dbQuery = useDbNotifications(userId);
  const conversationsQuery = useMyConversations();

  const items = useMemo<AppNotification[]>(() => {
    const list: AppNotification[] = [];
    const now = Date.now();
    const twoDaysMs = 48 * 60 * 60 * 1000;

    for (const a of appointmentsQuery.data ?? []) {
      const doctorName = a.title?.trim() || 'Your doctor';
      const when = fmtWhen(a.scheduled_at);
      const ts = a.updated_at || a.scheduled_at;

      if (a.status === 'awaiting_payment') {
        const id = `appt-pay:${a.id}:${a.status}`;
        list.push({
          id,
          title: 'Complete payment to confirm visit',
          body: `${doctorName} accepted your visit for ${when}. Tap to pay and confirm.`,
          timestamp: ts,
          href: '/(tabs)/care',
          tone: 'amber',
          icon: { ios: 'creditcard', android: 'payment' },
          unread: !readIds[id],
          actionLabel: 'Pay now',
        });
      } else if (a.status === 'requested') {
        const id = `appt-req:${a.id}:${a.status}`;
        list.push({
          id,
          title: 'Booking request sent',
          body: `Waiting for ${doctorName} to respond to your request for ${when}.`,
          timestamp: ts,
          href: '/(tabs)/care',
          tone: 'info',
          icon: { ios: 'clock', android: 'schedule' },
          unread: !readIds[id],
        });
      } else if (a.status === 'rejected') {
        const id = `appt-rej:${a.id}:${a.status}`;
        list.push({
          id,
          title: 'Appointment declined',
          body: a.rejection_reason?.trim()
            ? `${doctorName} couldn't accept ${when}: ${a.rejection_reason.trim()}`
            : `${doctorName} couldn't accept your request for ${when}.`,
          timestamp: ts,
          href: '/(tabs)/care',
          tone: 'danger',
          icon: { ios: 'xmark.circle', android: 'cancel' },
          unread: !readIds[id],
        });
      } else if (a.status === 'cancelled' && a.cancelled_by === 'provider') {
        const id = `appt-cancel:${a.id}:${a.status}`;
        list.push({
          id,
          title: 'Appointment cancelled by doctor',
          body: `${doctorName} cancelled your visit for ${when}.${
            a.payment_status === 'paid' ? ' Your refund is being processed.' : ''
          }`,
          timestamp: ts,
          href: '/(tabs)/care',
          tone: 'danger',
          icon: { ios: 'calendar.badge.exclamationmark', android: 'event_busy' },
          unread: !readIds[id],
        });
      } else if (a.status === 'scheduled') {
        const startMs = new Date(a.scheduled_at).getTime();
        if (startMs >= now && startMs - now <= twoDaysMs) {
          const id = `appt-soon:${a.id}:${a.scheduled_at}`;
          list.push({
            id,
            title: isToday(parseISO(a.scheduled_at)) ? 'Visit today' : 'Upcoming visit',
            body: `${doctorName} · ${when}`,
            timestamp: a.scheduled_at,
            href: '/(tabs)/care',
            tone: 'teal',
            icon: { ios: 'calendar', android: 'calendar_today' },
            unread: !readIds[id],
          });
        }
      }
    }

    for (const c of conversationsQuery.data ?? []) {
      if (c.unread_count > 0) {
        const id = `chat:${c.id}:${c.last_message_at ?? c.unread_count}`;
        list.push({
          id,
          title: c.other_name ? `New message from ${c.other_name}` : 'New message',
          body:
            c.last_message?.trim() ||
            `You have ${c.unread_count} unread message${c.unread_count === 1 ? '' : 's'}.`,
          timestamp: c.last_message_at ?? new Date().toISOString(),
          href: `/chat/${c.id}` as Href,
          tone: 'rose',
          icon: { ios: 'bubble.left.fill', android: 'chat_bubble' },
          unread: !readIds[id],
          actionLabel: 'Reply',
        });
      }
    }

    const dbDedupeKeys = new Set<string>();
    for (const row of dbQuery.data ?? []) {
      if (row.dedupe_key) dbDedupeKeys.add(row.dedupe_key);
      list.push(mapDbToAppNotification(row, '/(tabs)'));
    }

    for (const stored of inboxItems) {
      if (dbDedupeKeys.has(stored.id)) continue;
      list.push(mapStoredToAppNotification(stored, '/(tabs)'));
    }

    return list
      .filter((item) => !dismissedIds[item.id])
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [appointmentsQuery.data, conversationsQuery.data, dbQuery.data, inboxItems, readIds, dismissedIds]);

  const unreadCount = useMemo(() => items.filter((i) => i.unread).length, [items]);

  const markRead = useCallback(
    (id: string) => {
      if (!userId) return;
      if (id.startsWith('db:')) {
        const dbId = id.slice(3);
        void markNotificationRead(dbId).then(() =>
          queryClient.invalidateQueries({ queryKey: ['notifications', userId] })
        );
      }
      markReadStore(userId, id);
      markInboxRead(userId, id);
    },
    [userId, queryClient, markReadStore, markInboxRead]
  );

  const markAllRead = useCallback(() => {
    if (!userId) return;
    void markAllNotificationsRead(userId).then(() =>
      queryClient.invalidateQueries({ queryKey: ['notifications', userId] })
    );
    markAllReadStore(
      userId,
      items.filter((i) => i.unread).map((i) => i.id)
    );
    markAllInboxRead(userId);
  }, [userId, queryClient, items, markAllReadStore, markAllInboxRead]);

  const deleteItem = useCallback(
    (id: string) => {
      if (!userId) return;
      if (id.startsWith('db:')) {
        const dbId = id.slice(3);
        queryClient.setQueryData<NotificationRow[]>(['notifications', userId], (prev) =>
          (prev ?? []).filter((r) => r.id !== dbId)
        );
        void deleteNotification(dbId).then(() =>
          queryClient.invalidateQueries({ queryKey: ['notifications', userId] })
        );
      } else {
        dismissStore(userId, id);
      }
      removeInboxItem(userId, id);
    },
    [userId, queryClient, dismissStore, removeInboxItem]
  );

  const clearAll = useCallback(() => {
    if (!userId) return;
    queryClient.setQueryData<NotificationRow[]>(['notifications', userId], []);
    void clearAllNotifications(userId).then(() =>
      queryClient.invalidateQueries({ queryKey: ['notifications', userId] })
    );
    dismissAllStore(
      userId,
      items.filter((i) => !i.id.startsWith('db:')).map((i) => i.id)
    );
    clearInbox(userId);
  }, [userId, queryClient, items, dismissAllStore, clearInbox]);

  const refetch = useCallback(async () => {
    if (userId) await promoteDueReminders(userId);
    await Promise.all([
      dbQuery.refetch(),
      appointmentsQuery.refetch(),
      conversationsQuery.refetch(),
    ]);
  }, [userId, promoteDueReminders, dbQuery, appointmentsQuery, conversationsQuery]);

  return {
    items,
    unreadCount,
    isLoading: dbQuery.isLoading || appointmentsQuery.isLoading || conversationsQuery.isLoading,
    isRefetching:
      dbQuery.isRefetching || appointmentsQuery.isRefetching || conversationsQuery.isRefetching,
    refetch,
    markRead,
    markAllRead,
    deleteItem,
    clearAll,
  };
}

export function useProviderNotifications() {
  const userId = useAuthStore((s) => s.user?.id);
  const queryClient = useQueryClient();
  const readIds = useNotificationReadStore((s) => s.readIds);
  const dismissedIds = useNotificationReadStore((s) => s.dismissedIds);
  const hydrate = useNotificationReadStore((s) => s.hydrate);
  const markReadStore = useNotificationReadStore((s) => s.markRead);
  const markAllReadStore = useNotificationReadStore((s) => s.markAllRead);
  const dismissStore = useNotificationReadStore((s) => s.dismiss);
  const dismissAllStore = useNotificationReadStore((s) => s.dismissAll);

  const inboxItems = useNotificationInboxStore((s) => s.items);
  const hydrateInbox = useNotificationInboxStore((s) => s.hydrate);
  const promoteDueReminders = useNotificationInboxStore((s) => s.promoteDueReminders);
  const markInboxRead = useNotificationInboxStore((s) => s.markRead);
  const markAllInboxRead = useNotificationInboxStore((s) => s.markAllRead);
  const removeInboxItem = useNotificationInboxStore((s) => s.removeNotification);
  const clearInbox = useNotificationInboxStore((s) => s.clearAll);

  useEffect(() => {
    if (!userId) return;
    void hydrate(userId);
    void hydrateInbox(userId);
    void promoteDueReminders(userId);
  }, [userId, hydrate, hydrateInbox, promoteDueReminders]);

  const dbQuery = useDbNotifications(userId);
  const dashboard = useProviderDashboard();
  const conversations = useMyConversations();
  const earnings = useProviderEarnings();
  const { requests, upcoming, needsOutcome } = useBookingBuckets(dashboard.data?.bookings);

  const items = useMemo<AppNotification[]>(() => {
    const list: AppNotification[] = [];

    for (const b of requests) {
      const id = `prov-req:${b.id}`;
      const mode = b.visit_mode === 'video' ? 'video' : 'in-person';
      list.push({
        id,
        title: 'New appointment request',
        body: `${b.patient_name || 'A mother'} requested a ${mode} visit for ${fmtWhen(b.scheduled_at)}.`,
        timestamp: b.scheduled_at,
        href: '/provider/schedule',
        tone: 'amber',
        icon: { ios: 'calendar.badge.plus', android: 'event' },
        unread: !readIds[id],
        actionLabel: 'Review',
      });
    }

    for (const b of needsOutcome) {
      const id = `prov-outcome:${b.id}`;
      list.push({
        id,
        title: 'Confirm visit outcome',
        body: `Mark ${b.patient_name || 'patient'}'s visit (${fmtWhen(b.scheduled_at)}) as completed or no-show.`,
        timestamp: b.scheduled_at,
        href: '/provider/schedule',
        tone: 'rose',
        icon: { ios: 'checklist', android: 'checklist' },
        unread: !readIds[id],
        actionLabel: 'Confirm',
      });
    }

    const pendingRefunds = earnings.data?.refunds.filter((r) => r.status === 'requested') ?? [];
    for (const r of pendingRefunds) {
      const id = `prov-refund:${r.id}`;
      list.push({
        id,
        title: 'Refund request to review',
        body: r.reason?.trim() || 'A patient requested a refund for a cancelled visit.',
        timestamp: r.created_at,
        href: '/provider/earnings',
        tone: 'danger',
        icon: { ios: 'arrow.uturn.backward', android: 'undo' },
        unread: !readIds[id],
        actionLabel: 'Review',
      });
    }

    for (const c of conversations.data ?? []) {
      if (c.unread_count > 0) {
        const id = `prov-chat:${c.id}:${c.last_message_at ?? c.unread_count}`;
        list.push({
          id,
          title: c.other_name ? `Message from ${c.other_name}` : 'New patient message',
          body:
            c.last_message?.trim() ||
            `${c.unread_count} unread message${c.unread_count === 1 ? '' : 's'}.`,
          timestamp: c.last_message_at ?? new Date().toISOString(),
          href: `/chat/${c.id}` as Href,
          tone: 'teal',
          icon: { ios: 'bubble.left.fill', android: 'chat_bubble' },
          unread: !readIds[id],
          actionLabel: 'Open chat',
        });
      }
    }

    for (const b of upcoming) {
      if (isToday(parseISO(b.scheduled_at))) {
        const id = `prov-today:${b.id}`;
        list.push({
          id,
          title: 'Confirmed visit today',
          body: `${b.patient_name || 'Patient'} · ${fmtWhen(b.scheduled_at)}`,
          timestamp: b.scheduled_at,
          href: b.conversation_id ? (`/chat/${b.conversation_id}` as Href) : '/provider/schedule',
          tone: 'info',
          icon: { ios: 'calendar', android: 'calendar_today' },
          unread: !readIds[id],
        });
      }
    }

    const issues = setupIssues(dashboard.data);
    if (issues.length > 0) {
      const id = `prov-setup:${issues.join('|')}`;
      list.push({
        id,
        title: 'Finish your doctor setup',
        body: `Mothers can't book you until you ${issues.join(', ')}.`,
        timestamp: new Date().toISOString(),
        href: '/provider/availability',
        tone: 'amber',
        icon: { ios: 'exclamationmark.triangle', android: 'warning' },
        unread: !readIds[id],
        actionLabel: 'Fix setup',
      });
    }

    const dbDedupeKeys = new Set<string>();
    for (const row of dbQuery.data ?? []) {
      if (row.dedupe_key) dbDedupeKeys.add(row.dedupe_key);
      list.push(mapDbToAppNotification(row, '/provider'));
    }

    for (const stored of inboxItems) {
      if (dbDedupeKeys.has(stored.id)) continue;
      list.push(mapStoredToAppNotification(stored, '/provider'));
    }

    return list
      .filter((item) => !dismissedIds[item.id])
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [
    requests,
    needsOutcome,
    upcoming,
    earnings.data?.refunds,
    conversations.data,
    dashboard.data,
    dbQuery.data,
    inboxItems,
    readIds,
    dismissedIds,
  ]);

  const unreadCount = useMemo(() => items.filter((i) => i.unread).length, [items]);

  const markRead = useCallback(
    (id: string) => {
      if (!userId) return;
      if (id.startsWith('db:')) {
        const dbId = id.slice(3);
        void markNotificationRead(dbId).then(() =>
          queryClient.invalidateQueries({ queryKey: ['notifications', userId] })
        );
      }
      markReadStore(userId, id);
      markInboxRead(userId, id);
    },
    [userId, queryClient, markReadStore, markInboxRead]
  );

  const markAllRead = useCallback(() => {
    if (!userId) return;
    void markAllNotificationsRead(userId).then(() =>
      queryClient.invalidateQueries({ queryKey: ['notifications', userId] })
    );
    markAllReadStore(
      userId,
      items.filter((i) => i.unread).map((i) => i.id)
    );
    markAllInboxRead(userId);
  }, [userId, queryClient, items, markAllReadStore, markAllInboxRead]);

  const deleteItem = useCallback(
    (id: string) => {
      if (!userId) return;
      if (id.startsWith('db:')) {
        const dbId = id.slice(3);
        queryClient.setQueryData<NotificationRow[]>(['notifications', userId], (prev) =>
          (prev ?? []).filter((r) => r.id !== dbId)
        );
        void deleteNotification(dbId).then(() =>
          queryClient.invalidateQueries({ queryKey: ['notifications', userId] })
        );
      } else {
        dismissStore(userId, id);
      }
      removeInboxItem(userId, id);
    },
    [userId, queryClient, dismissStore, removeInboxItem]
  );

  const clearAll = useCallback(() => {
    if (!userId) return;
    queryClient.setQueryData<NotificationRow[]>(['notifications', userId], []);
    void clearAllNotifications(userId).then(() =>
      queryClient.invalidateQueries({ queryKey: ['notifications', userId] })
    );
    dismissAllStore(
      userId,
      items.filter((i) => !i.id.startsWith('db:')).map((i) => i.id)
    );
    clearInbox(userId);
  }, [userId, queryClient, items, dismissAllStore, clearInbox]);

  const refetch = useCallback(async () => {
    if (userId) await promoteDueReminders(userId);
    await Promise.all([
      dbQuery.refetch(),
      dashboard.refetch(),
      conversations.refetch(),
      earnings.refetch(),
    ]);
  }, [userId, promoteDueReminders, dbQuery, dashboard, conversations, earnings]);

  return {
    items,
    unreadCount,
    isLoading: dbQuery.isLoading || dashboard.isLoading || conversations.isLoading,
    isRefetching:
      dbQuery.isRefetching ||
      dashboard.isRefetching ||
      conversations.isRefetching ||
      earnings.isRefetching,
    refetch,
    markRead,
    markAllRead,
    deleteItem,
    clearAll,
  };
}
