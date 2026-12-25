import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { getBabyCareProgress } from '@/features/babyCare/api';
import { fetchLatestDeliveredPregnancy } from '@/features/pregnancy/api';
import { ageInMonths } from '@/lib/babyCare/age';
import { useRealtimeTable } from '@/lib/supabase/realtime';
import { useAuthStore } from '@/stores/authStore';
import type { BabyCareProgress, Pregnancy } from '@/types/database';

let babyCache: { userId: string; baby: Pregnancy | null; progress: BabyCareProgress | null } | null = null;

/** Loads the most recent baby (delivered pregnancy) and its Baby Care progress on focus. */
export function useBaby(loadExtra?: (baby: Pregnancy) => Promise<void>) {
  const userId = useAuthStore((s) => s.user?.id);
  const cached = babyCache && babyCache.userId === userId ? babyCache : null;
  const [baby, setBaby] = useState<Pregnancy | null>(cached?.baby ?? null);
  const [progress, setProgress] = useState<BabyCareProgress | null>(cached?.progress ?? null);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!userId) return;
    setError(null);
    try {
      const delivered = await fetchLatestDeliveredPregnancy(userId);
      const validBaby = delivered?.birth_date ? delivered : null;
      setBaby(validBaby);
      if (validBaby) {
        const [row] = await Promise.all([
          getBabyCareProgress(validBaby.id),
          loadExtra ? loadExtra(validBaby) : Promise.resolve(),
        ]);
        setProgress(row);
        babyCache = { userId, baby: validBaby, progress: row };
      } else {
        setProgress(null);
        babyCache = { userId, baby: null, progress: null };
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load Baby Care.');
    } finally {
      setLoading(false);
    }
  }, [userId, loadExtra]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload])
  );

  useRealtimeTable(
    [
      'pregnancies',
      'baby_care_progress',
      'baby_immunizations',
      'baby_clinic_visits',
      'baby_growth_logs',
      'baby_feed_logs',
      'baby_illness_logs',
    ],
    () => void reload()
  );

  const months = baby?.birth_date ? ageInMonths(baby.birth_date) : null;

  return { userId, baby, progress, setProgress, ageMonths: months, loading, error, setError, reload };
}
