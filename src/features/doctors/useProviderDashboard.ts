import { useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { listSharedCycleReports, type SharedCycleReport } from '@/features/cycle/api';
import { syncDoctorBookingsToDeviceCalendar } from '@/lib/calendar/doctorCalendar';
import {
  notifyBookingPaidLocally,
  notifyNewBookingLocally,
  syncDoctorAppointmentReminders,
} from '@/lib/notifications/bookings';
import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import type { Provider, ProviderBookingRow } from '@/types/database';

import { getMyProvider, listAvailability, listProviderBookings } from './api';

export type ConnectedMother = {
  id: string;
  status: string;
  mother_user_id: string;
  created_at: string;
};

export type ProviderDashboardData = {
  provider: Provider | null;
  hasHours: boolean;
  bookings: ProviderBookingRow[];
  connections: ConnectedMother[];
  reports: SharedCycleReport[];
};

export const providerDashboardKey = (userId: string | undefined) => ['provider', 'dashboard', userId] as const;

async function loadProviderDashboard(userId: string): Promise<ProviderDashboardData> {
  const provider = await getMyProvider(userId);
  if (!provider) return { provider: null, hasHours: false, bookings: [], connections: [], reports: [] };

  const [hours, bookings, connections, reports] = await Promise.all([
    listAvailability(provider.id),
    listProviderBookings(),
    supabase
      .from('care_connections')
      .select('id, status, mother_user_id, created_at')
      .eq('provider_id', provider.id)
      .eq('status', 'active')
      .order('created_at', { ascending: false }),
    listSharedCycleReports().catch(() => []),
  ]);
  if (connections.error) throw connections.error;

  return {
    provider,
    hasHours: hours.length > 0,
    bookings,
    connections: connections.data ?? [],
    reports,
  };
}

const activeChannels = new Map<
  string,
  { count: number; channel: ReturnType<typeof supabase.channel> }
>();

export function useProviderDashboard() {
  const userId = useAuthStore((s) => s.user?.id);
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: providerDashboardKey(userId),
    queryFn: () => loadProviderDashboard(userId!),
    enabled: !!userId && isSupabaseConfigured,
  });

  const providerId = query.data?.provider?.id;

  useEffect(() => {
    if (!providerId || !userId || !isSupabaseConfigured) return;
    const key = `${providerId}:${userId}`;
    let entry = activeChannels.get(key);
    if (!entry) {
      const channel = supabase
        .channel(`provider-appointments:${providerId}:${Date.now()}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'appointments',
            filter: `provider_id=eq.${providerId}`,
          },
          (payload) => {
            void queryClient.invalidateQueries({ queryKey: providerDashboardKey(userId) });
            const row = payload.new as {
              id?: string;
              status?: string;
              payment_status?: string;
              scheduled_at?: string;
              visit_mode?: string | null;
            };
            const prev = payload.old as { payment_status?: string };
            if (payload.eventType === 'INSERT' && row.status === 'requested' && row.id && row.scheduled_at) {
              void notifyNewBookingLocally({
                id: row.id,
                scheduled_at: row.scheduled_at,
                visit_mode: row.visit_mode ?? null,
              }).catch(() => undefined);
            } else if (
              payload.eventType === 'UPDATE' &&
              prev.payment_status !== 'paid' &&
              row.payment_status === 'paid' &&
              row.status === 'scheduled' &&
              row.id &&
              row.scheduled_at
            ) {
              void notifyBookingPaidLocally({
                id: row.id,
                scheduled_at: row.scheduled_at,
                visit_mode: row.visit_mode ?? null,
              }).catch(() => undefined);
            }
          }
        )
        .subscribe();
      entry = { count: 0, channel };
      activeChannels.set(key, entry);
    }
    entry.count += 1;

    return () => {
      const cur = activeChannels.get(key);
      if (!cur) return;
      cur.count -= 1;
      if (cur.count <= 0) {
        activeChannels.delete(key);
        void supabase.removeChannel(cur.channel);
      }
    };
  }, [providerId, userId, queryClient]);

  const bookings = query.data?.bookings;

  useEffect(() => {
    if (!bookings) return;
    void syncDoctorBookingsToDeviceCalendar(bookings).catch(() => undefined);
    void syncDoctorAppointmentReminders(bookings).catch(() => undefined);
  }, [bookings]);

  return query;
}

/** Buckets bookings the way the doctor works through them. */
export function useBookingBuckets(bookings: ProviderBookingRow[] | undefined) {
  return useMemo(() => {
    const list = bookings ?? [];
    const now = Date.now();
    const byTime = (a: ProviderBookingRow, b: ProviderBookingRow) =>
      new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime();
    const isPast = (b: ProviderBookingRow) => new Date(b.scheduled_at).getTime() <= now;

    const requests = list.filter((b) => b.status === 'requested').sort(byTime);
    const awaitingPayment = list.filter((b) => b.status === 'awaiting_payment').sort(byTime);
    const upcoming = list.filter((b) => b.status === 'scheduled' && !isPast(b)).sort(byTime);
    const needsOutcome = list.filter((b) => b.status === 'scheduled' && isPast(b)).sort(byTime);
    const history = list
      .filter((b) => ['completed', 'missed', 'cancelled', 'rejected'].includes(b.status))
      .sort((a, b) => byTime(b, a));

    return { requests, awaitingPayment, upcoming, needsOutcome, history };
  }, [bookings]);
}

export function setupIssues(data: ProviderDashboardData | undefined): string[] {
  const provider = data?.provider;
  if (!provider) return [];
  return [
    !provider.price_kobo ? 'set your price per appointment' : null,
    !data.hasHours ? 'add your weekly availability' : null,
    !provider.is_bookable ? 'turn on bookings' : null,
  ].filter(Boolean) as string[];
}
