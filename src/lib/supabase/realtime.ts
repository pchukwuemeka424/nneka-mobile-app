import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import { useAuthStore } from '@/stores/authStore';

/** Must stay in sync with supabase/migrations/20261224220000_realtime_all_tables.sql. */
export const REALTIME_TABLES = [
  'profiles',
  'pregnancies',
  'appointments',
  'check_ins',
  'care_connections',
  'providers',
  'provider_availability',
  'hospitals',
  'emergency_contacts',
  'emergency_profiles',
  'sos_events',
  'notifications',
  'notification_preferences',
  'conversations',
  'chat_messages',
  'booking_refunds',
  'provider_wallets',
  'provider_earnings',
  'provider_bank_accounts',
  'provider_withdrawals',
  'kick_sessions',
  'contractions',
  'baby_care_progress',
  'baby_immunizations',
  'baby_clinic_visits',
  'baby_growth_logs',
  'baby_feed_logs',
  'baby_illness_logs',
  'birth_preparedness_plans',
  'omugwo_progress',
  'caregiver_invites',
  'postpartum_mood_logs',
  'cycle_settings',
  'period_logs',
  'menstrual_profiles',
  'menstrual_cycles',
  'cycle_day_logs',
  'cycle_symptoms',
  'cycle_predictions',
  'sexual_activity_logs',
  'cycle_health_reports',
  'cycle_report_shares',
] as const;

export type RealtimeTable = (typeof REALTIME_TABLES)[number];

type Listener = (tables: Set<RealtimeTable>) => void;

const listeners = new Set<Listener>();

const FLUSH_DELAY_MS = 300;

/**
 * Mounted once in RootLayout. Subscribes to every app table (RLS limits rows to what the
 * user can see), then refetches active TanStack queries and notifies local-state screens.
 */
export function useAppRealtimeSync() {
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!userId || !isSupabaseConfigured) return;

    const pending = new Set<RealtimeTable>();
    let timer: ReturnType<typeof setTimeout> | null = null;

    const flush = () => {
      timer = null;
      const changed = new Set(pending);
      pending.clear();
      if (changed.has('profiles')) void useAuthStore.getState().refreshProfile();
      void queryClient.invalidateQueries();
      listeners.forEach((fn) => fn(changed));
    };

    const stamp = Date.now();
    const channels = REALTIME_TABLES.map((table) =>
      supabase
        .channel(`live:${table}:${userId}:${stamp}`)
        .on('postgres_changes', { event: '*', schema: 'public', table }, () => {
          pending.add(table);
          if (!timer) timer = setTimeout(flush, FLUSH_DELAY_MS);
        })
        .subscribe()
    );

    return () => {
      if (timer) clearTimeout(timer);
      channels.forEach((channel) => void supabase.removeChannel(channel));
    };
  }, [userId, queryClient]);
}

/** Re-runs `onChange` whenever any of `tables` changes in Supabase while the screen is mounted. */
export function useRealtimeTable(tables: readonly RealtimeTable[], onChange: () => void) {
  const cbRef = useRef(onChange);
  cbRef.current = onChange;
  const key = tables.join(',');

  useEffect(() => {
    const watched = key.split(',') as RealtimeTable[];
    const listener: Listener = (changed) => {
      if (watched.some((t) => changed.has(t))) cbRef.current();
    };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, [key]);
}
