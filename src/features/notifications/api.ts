import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';

export type NotificationRow = {
  id: string;
  user_id: string;
  title: string;
  body: string;
  href: string | null;
  kind: string | null;
  dedupe_key: string | null;
  data: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
};

export async function listNotifications(userId: string): Promise<NotificationRow[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('notifications')
    .select('id, user_id, title, body, href, kind, dedupe_key, data, read_at, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []) as NotificationRow[];
}

export async function upsertNotification(
  userId: string,
  item: {
    title: string;
    body: string;
    href?: string;
    kind?: string;
    dedupeKey?: string;
    read?: boolean;
    createdAt?: string;
  }
): Promise<void> {
  if (!isSupabaseConfigured || !userId) return;
  const payload = {
    user_id: userId,
    title: item.title,
    body: item.body,
    href: item.href ?? null,
    kind: item.kind ?? null,
    dedupe_key: item.dedupeKey ?? null,
    data: {
      ...(item.href ? { href: item.href } : {}),
      ...(item.kind ? { kind: item.kind } : {}),
    },
    ...(item.read ? { read_at: new Date().toISOString() } : {}),
    ...(item.createdAt ? { created_at: item.createdAt } : {}),
  };

  if (item.dedupeKey) {
    await supabase
      .from('notifications')
      .upsert(payload, { onConflict: 'user_id,dedupe_key', ignoreDuplicates: true });
  } else {
    await supabase.from('notifications').insert(payload);
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  if (!isSupabaseConfigured) return;
  await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', id)
    .is('read_at', null);
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  if (!isSupabaseConfigured) return;
  await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', userId)
    .is('read_at', null);
}

export async function deleteNotification(id: string): Promise<void> {
  if (!isSupabaseConfigured) return;
  await supabase.from('notifications').delete().eq('id', id);
}

export async function clearAllNotifications(userId: string): Promise<void> {
  if (!isSupabaseConfigured) return;
  await supabase.from('notifications').delete().eq('user_id', userId);
}
