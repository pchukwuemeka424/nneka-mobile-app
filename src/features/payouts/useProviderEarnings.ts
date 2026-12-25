import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { startOfMonth, startOfWeek } from 'date-fns';

import { fetchProviderEarnings, type ProviderEarningsData } from '@/features/payouts/api';
import { useAuthStore } from '@/stores/authStore';

export const providerEarningsKey = (userId?: string) => ['provider', 'earnings', userId] as const;

export function useProviderEarnings() {
  const userId = useAuthStore((s) => s.user?.id);
  return useQuery({
    queryKey: providerEarningsKey(userId),
    queryFn: fetchProviderEarnings,
    enabled: !!userId,
  });
}

export function useEarningsSummary(data: ProviderEarningsData | undefined) {
  return useMemo(() => {
    const now = new Date();
    const weekStart = startOfWeek(now, { weekStartsOn: 1 }).getTime();
    const monthStart = startOfMonth(now).getTime();
    let week = 0;
    let month = 0;
    let commission = 0;
    for (const e of data?.earnings ?? []) {
      const at = new Date(e.created_at).getTime();
      if (at >= weekStart) week += e.net_kobo;
      if (at >= monthStart) month += e.net_kobo;
      commission += e.commission_kobo;
    }
    const pendingRefunds = (data?.refunds ?? []).filter((r) => r.status === 'requested');
    const inFlight = (data?.withdrawals ?? [])
      .filter((w) => w.status === 'pending' || w.status === 'processing')
      .reduce((sum, w) => sum + w.amount_kobo, 0);
    return {
      balanceKobo: data?.wallet?.balance_kobo ?? 0,
      lifetimeKobo: data?.wallet?.lifetime_earnings_kobo ?? 0,
      weekKobo: week,
      monthKobo: month,
      commissionKobo: commission,
      inFlightKobo: inFlight,
      pendingRefunds,
    };
  }, [data]);
}
